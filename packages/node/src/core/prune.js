// Pruned node: keeps the account and contract state of only the newest blocks.
//
// The node stores every version of the state trie (an archive node). On mainnet that is about 120 kB per block, mostly the
// pool contract's storage, so a year of blocks would take hundreds of GB on the computer of someone who only wants a wallet.
// Blocks, transactions, receipts, logs and the Explorer indexes all stay: the node still checks and serves the whole chain.
// Only questions about the state at an old block (balance at block 5,000, eth_call in the past, replaying an old
// transaction) need an archive node.
//
// Two ways:
// - pruneChain() at start, before the RPC and the network: copies the kept state into a new table and shrinks the file.
// - pruneChainOnline() while the node runs: the desktop app runs for weeks without a restart, and with pruning only at start
//   its data grew by about 1 GB a day. It marks the kept state in small slices, then deletes the rest in small slices.
//   New blocks write trie nodes that point to existing ones; every node written after the marking started is kept too
//   (Store.pruneGuard), so nothing a new block uses can go away. The freed pages are reused by new blocks, so the file
//   stops growing; the next start shrinks it (vacuumIfWorth).
import { statfsSync } from 'node:fs';
import { dirname } from 'node:path';
import { RLP } from '@ethereumjs/rlp';

/** keccak256(RLP('')): the root of an empty trie, which has no node in the database. */
const EMPTY_ROOT = '56e81f171bcc55a6ff8345e692c0f86e5b48e01b996cadc001622fb5e363b421';
/** keccak256 of empty code: an account without code. */
const EMPTY_CODE = 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470';
const CODE_PREFIX = '63';   // MerkleStateManager with prefixCodeHashes: code is stored under 'c' + code hash

/** How many newest blocks keep their state. A reorganisation is at most maxReorgDepth (256) blocks deep. */
export const PRUNE_KEEP = 1024;
/** The state grows again after pruning; the node prunes at start once this many blocks were added since the last time. */
export const PRUNE_EVERY = 20000;
/** While running, the node prunes once this many blocks were added since the last time: about a day, about 0.9 GB. */
export const PRUNE_ONLINE_EVERY = 5000;
/** At start the file is shrunk when at least this share of it, and at least VACUUM_MIN_BYTES, is free pages. */
export const VACUUM_SHARE = 0.25;
export const VACUUM_MIN_BYTES = 1e9;

const hex = (b) => Buffer.from(b).toString('hex');

/**
 * The hashes a trie node points to, and for an account leaf its storage root and code. Shared by both kinds of pruning.
 * @param {Array} node decoded RLP
 * @param {boolean} accounts the account trie (leaves are accounts)
 * @param {(c: Array) => void} inline a child shorter than 32 bytes, which sits inside its parent
 * @param {(keyHex: string, kind: 'node'|'storage'|'code') => void} ref
 */
function children(node, accounts, inline, ref) {
  const child = (c) => {
    if (Array.isArray(c)) inline(c);
    else if (c.length === 32) ref(hex(c), 'node');
  };
  if (node.length === 17) {
    for (let i = 0; i < 16; i++) child(node[i]);
  } else if (node.length === 2) {
    const leaf = node[0].length > 0 && (node[0][0] >> 4) >= 2;
    if (!leaf) child(node[1]);
    else if (accounts) {
      const [, , storageRoot, codeHash] = RLP.decode(node[1]);
      if (hex(storageRoot) !== EMPTY_ROOT) ref(hex(storageRoot), 'storage');
      if (hex(codeHash) !== EMPTY_CODE) ref(CODE_PREFIX + hex(codeHash), 'code');
    }
  }
}

const sizeOf = (db) => {
  const pages = Number(db.prepare('PRAGMA page_count').get().page_count);
  const free = Number(db.prepare('PRAGMA freelist_count').get().freelist_count);
  const page = Number(db.prepare('PRAGMA page_size').get().page_size);
  return { used: (pages - free) * page, free: free * page };
};
const diskFree = (path) => { try { const s = statfsSync(path); return Number(s.bavail) * Number(s.bsize); } catch { return 0; } };

/**
 * Shrinks the database file with VACUUM, building the new copy on disk next to the database. VACUUM first writes the
 * whole remaining database into a temporary one; the store runs with temp_store=MEMORY for speed, so that copy lived in
 * RAM. On 21 December 2026 the pool node on the VPS (3.5 GB left of a 37 GB file, a 3 GB memory limit in systemd) never
 * finished it. The copy now goes into the database's folder, whose free space the callers check first; the store's
 * setting comes back afterwards.
 */
export function vacuumOnDisk(db, path) {
  const dir = dirname(path).replaceAll("'", "''");
  try { db.exec(`PRAGMA temp_store_directory='${dir}'`); } catch { /* a build without the pragma uses the system's temp folder */ }
  db.exec('PRAGMA temp_store=FILE');
  try {
    // In WAL mode VACUUM writes the whole new file into the WAL; without the last checkpoint a multi-GB WAL would stay
    // next to the database and the next start would spend a minute or more reading it back.
    db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM; PRAGMA wal_checkpoint(TRUNCATE)');
  } finally {
    db.exec('PRAGMA temp_store=MEMORY');
    try { db.exec("PRAGMA temp_store_directory=''"); } catch { /* see above */ }
  }
}

/**
 * Copies every trie node reachable from the given state roots (accounts, their storage tries and code) into a new table,
 * drops the old one and shrinks the file. Everything in one transaction: a crash leaves the database as it was.
 * @returns {{ kept: number, before: number, after: number }} nodes kept and the file size in bytes
 */
export function pruneState(store, roots, { log = () => {}, path = null } = {}) {
  const db = store.db;
  const size = () => (path ? sizeOf(db).used : 0);
  const before = size();
  const read = db.prepare('SELECT v FROM kv WHERE k=?');
  const seen = new Set();
  let kept = 0;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DROP TABLE IF EXISTS kv_keep; CREATE TABLE kv_keep(k BLOB PRIMARY KEY, v BLOB NOT NULL) WITHOUT ROWID');
    const write = db.prepare('INSERT OR IGNORE INTO kv_keep VALUES(?,?)');
    const keep = (keyHex, required) => {
      if (seen.has(keyHex)) return null;
      seen.add(keyHex);
      const key = Buffer.from(keyHex, 'hex');
      const row = read.get(key);
      if (!row) {
        if (required) throw new Error(`state node ${keyHex} is missing; the database is not complete, pruning stopped`);
        return null;
      }
      write.run(key, row.v);
      kept += 1;
      if (kept % 200000 === 0) log(kept);
      return row.v;
    };
    // An iterative walk: a deep storage trie must not overflow the stack.
    const walkTrie = (rootHex, accounts) => {
      if (rootHex === EMPTY_ROOT) return;
      const stack = [];
      const push = (raw) => { if (raw) stack.push(RLP.decode(raw)); };
      push(keep(rootHex, true));
      while (stack.length) {
        children(stack.pop(), accounts, (c) => stack.push(c), (k, kind) => {
          if (kind === 'node') push(keep(k, true));
          else if (kind === 'storage') walkTrie(k, false);
          else keep(k, false);
        });
      }
    };
    for (const root of roots) walkTrie(hex(root), true);
    db.exec('DROP TABLE kv; ALTER TABLE kv_keep RENAME TO kv');
    db.exec('COMMIT');
    store.nodes?.clear();   // nodes kept in memory may be among the deleted ones
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  // The dropped pages are reused by new blocks anyway; shrinking the file needs free disk for a copy of what remains.
  if (path) {
    const free = diskFree(path);
    if (free > size() * 1.2) vacuumOnDisk(db, path);
  }
  return { kept, before, after: size() };
}

const text = (b) => (b ? new TextDecoder().decode(b) : '');

/**
 * Prunes the chain's state when it is due: keeps the state of the newest `keep` canonical blocks, once `every` blocks were
 * added since the last time. Returns null when nothing was done. Call it only before the chain serves anything.
 */
export function pruneChain(chain, { keep = PRUNE_KEEP, every = PRUNE_EVERY, path = null, log = () => {}, onStart = () => {} } = {}) {
  const { store } = chain;
  const head = Number(chain.head.number);
  const last = Number(text(store.metaGet('statePrunedAt')) || 0);
  if (head < keep || head - last < every) return null;
  const from = head - keep + 1;
  const roots = [];
  for (let n = from; n <= head; n++) roots.push(chain.getHeaderByNumber(BigInt(n)).stateRoot);
  onStart({ head, from });
  const r = pruneState(store, roots, { path, log });
  store.metaPut('statePrunedAt', new TextEncoder().encode(String(head)));
  store.metaPut('stateFrom', new TextEncoder().encode(String(from)));
  return { ...r, head, from };
}

/** The oldest block whose state a pruned node still has, or 0 for an archive node. */
export const stateFrom = (store) => Number(text(store.metaGet('stateFrom')) || 0);

/** Lets RPC answers, Stratum shares and network messages run between slices of pruning work. */
function slicer(ms = 15) {
  let start = performance.now();
  return async () => {
    if (performance.now() - start < ms) return;
    await new Promise((resolve) => { setImmediate(resolve); });
    start = performance.now();
  };
}

/**
 * Deletes every state node that is not reachable from `roots`, while the node keeps running.
 * The caller sets `store.pruneGuard` to a new Set before it picks the roots, at a moment when no block is being executed
 * (Chain._exclusive): every node written from then on is kept, whatever the marking finds.
 * @returns {Promise<{ kept: number, removed: number }>}
 */
export async function pruneStateOnline(store, roots, { log = () => {}, slice = slicer(), stopped = () => false } = {}) {
  const db = store.db;
  const guard = store.pruneGuard;
  if (!guard) throw new Error('store.pruneGuard must be set before the roots are chosen');
  const read = db.prepare('SELECT v FROM kv WHERE k=?');
  const seen = new Set();

  // 1. Marking, in slices. Reads straight from the database: the node cache stays for blocks and queries.
  const keep = (keyHex, required) => {
    if (seen.has(keyHex)) return null;
    seen.add(keyHex);
    const row = read.get(Buffer.from(keyHex, 'hex'));
    if (!row && required) throw new Error(`state node ${keyHex} is missing; the database is not complete, pruning stopped`);
    if (seen.size % 500000 === 0) log({ phase: 'mark', kept: seen.size });
    return row?.v ?? null;
  };
  const tries = roots.map((r) => [hex(r), true]);
  while (tries.length) {
    const [rootHex, accounts] = tries.pop();
    if (rootHex === EMPTY_ROOT) continue;
    const stack = [];
    const push = (raw) => { if (raw) stack.push(RLP.decode(raw)); };
    push(keep(rootHex, true));
    while (stack.length) {
      children(stack.pop(), accounts, (c) => stack.push(c), (k, kind) => {
        if (kind === 'node') push(keep(k, true));
        else if (kind === 'storage') { if (!seen.has(k)) tries.push([k, false]); }
        else keep(k, false);
      });
      await slice();
      if (stopped()) return null;
    }
  }

  // 2. Deleting, in slices, in key order. One slice is synchronous, so no block can write between its check and its delete.
  const page = db.prepare('SELECT k FROM kv WHERE k > ? ORDER BY k LIMIT 2000');
  const del = db.prepare('DELETE FROM kv WHERE k=?');
  let after = Buffer.alloc(0);
  let removed = 0;
  for (;;) {
    const rows = page.all(after);
    if (!rows.length) break;
    after = Buffer.from(rows[rows.length - 1].k);
    const drop = rows.filter((r) => { const h = hex(r.k); return !seen.has(h) && !guard.has(h); });
    if (drop.length) store.transaction(() => { for (const r of drop) del.run(r.k); });
    removed += drop.length;
    if (drop.length && removed % 500000 < drop.length) log({ phase: 'delete', removed });
    await slice();
    if (stopped()) break;
  }
  return { kept: seen.size, removed };
}

/**
 * Prunes the state while the node runs, when it is due: keeps the state of the newest `keep` canonical blocks, once `every`
 * blocks were added since the last pruning. Returns null when nothing was done or when it was stopped.
 */
export async function pruneChainOnline(chain, { keep = PRUNE_KEEP, every = PRUNE_ONLINE_EVERY, log = () => {}, onStart = () => {}, slice, stopped } = {}) {
  const { store } = chain;
  if (store.pruneGuard) return null;   // already running
  let head;
  let from;
  let roots;
  // Roots and the guard at one moment when no block is being executed: everything written later is kept.
  const due = await chain._exclusive(async () => {
    head = Number(chain.head.number);
    const last = Number(text(store.metaGet('statePrunedAt')) || 0);
    if (head < keep || head - last < every) return false;
    from = head - keep + 1;
    roots = [];
    for (let n = from; n <= head; n++) roots.push(chain.getHeaderByNumber(BigInt(n)).stateRoot);
    store.pruneGuard = new Set();
    return true;
  });
  if (!due) return null;
  try {
    onStart({ head, from });
    // Before anything is deleted: questions about older blocks get the clear "no longer kept" answer from now on.
    store.metaPut('stateFrom', new TextEncoder().encode(String(from)));
    const r = await pruneStateOnline(store, roots, { log, slice, stopped });
    if (!r) return null;
    store.metaPut('statePrunedAt', new TextEncoder().encode(String(head)));
    return { ...r, head, from };
  } finally {
    store.pruneGuard = null;
  }
}

/**
 * Shrinks the database file at start when much of it is free pages (after pruning while running), if the disk has room
 * for the copy. Returns the sizes, or null when it was not worth it.
 */
export function vacuumIfWorth(store, path, { share = VACUUM_SHARE, min = VACUUM_MIN_BYTES, onStart = () => {} } = {}) {
  const db = store.db;
  const { used, free } = sizeOf(db);
  if (free < min || free < (used + free) * share) return null;
  if (diskFree(path) < used * 1.2) return null;
  onStart({ used, free });
  vacuumOnDisk(db, path);
  return { before: used + free, after: sizeOf(db).used + sizeOf(db).free };
}

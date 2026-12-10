// Pruned node: keeps the account and contract state of only the newest blocks.
//
// The node stores every version of the state trie (an archive node). On mainnet that is about 120 kB per block, mostly the
// pool contract's storage, so a year of blocks would take hundreds of GB on the computer of someone who only wants a wallet.
// Blocks, transactions, receipts, logs and the Explorer indexes all stay: the node still checks and serves the whole chain.
// Only questions about the state at an old block (balance at block 5,000, eth_call in the past, replaying an old
// transaction) need an archive node.
//
// It runs only while the node is not running yet (before the RPC and the network start). New blocks write trie nodes
// that point to existing ones, so deleting while blocks come in could remove a node that a new block just started using.
import { statfsSync } from 'node:fs';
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

const hex = (b) => Buffer.from(b).toString('hex');

/**
 * Copies every trie node reachable from the given state roots (accounts, their storage tries and code) into a new table,
 * drops the old one and shrinks the file. Everything in one transaction: a crash leaves the database as it was.
 * @returns {{ kept: number, before: number, after: number }} nodes kept and the file size in bytes
 */
export function pruneState(store, roots, { log = () => {}, path = null } = {}) {
  const db = store.db;
  const size = () => {
    if (!path) return 0;
    const pages = Number(db.prepare('PRAGMA page_count').get().page_count);
    const free = Number(db.prepare('PRAGMA freelist_count').get().freelist_count);
    return (pages - free) * Number(db.prepare('PRAGMA page_size').get().page_size);
  };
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
      const raw = keep(rootHex, true);
      if (raw) stack.push(RLP.decode(raw));
      while (stack.length) {
        const node = stack.pop();
        const child = (c) => {
          if (Array.isArray(c)) stack.push(c);                       // a node shorter than 32 bytes sits inside its parent
          else if (c.length === 32) {
            const r = keep(hex(c), true);
            if (r) stack.push(RLP.decode(r));
          }
        };
        if (node.length === 17) {
          for (let i = 0; i < 16; i++) child(node[i]);
        } else if (node.length === 2) {
          const leaf = node[0].length > 0 && (node[0][0] >> 4) >= 2;
          if (!leaf) child(node[1]);
          else if (accounts) {
            const [, , storageRoot, codeHash] = RLP.decode(node[1]);
            walkTrie(hex(storageRoot), false);
            if (hex(codeHash) !== EMPTY_CODE) keep(CODE_PREFIX + hex(codeHash), false);
          }
        }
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
    const free = (() => { try { const s = statfsSync(path); return Number(s.bavail) * Number(s.bsize); } catch { return 0; } })();
    // In WAL mode VACUUM writes the whole new file into the WAL; without the last checkpoint a multi-GB WAL would stay
    // next to the database and the next start would spend a minute or more reading it back.
    if (free > size() * 1.2) db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM; PRAGMA wal_checkpoint(TRUNCATE)');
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

// Offline block transport. Neither a peer's state database nor a wallet enters the archive.
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, openSync, readSync, writeSync } from 'node:fs';
import { link, lstat, mkdir, mkdtemp, rm, rmdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { setImmediate as turn } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import { loadAlloc } from '../packages/node/src/node.js';
import { CONSENSUS, NETWORKS } from '../packages/node/src/params.js';
import { Chain } from '../packages/node/src/core/chain.js';
import { Block, Header } from '../packages/node/src/core/types.js';
import { defaultPowThreads, Pow } from '../packages/node/src/core/pow.js';
import { prefetchBlocks } from '../packages/node/src/p2p/prefetch.js';
import { MAX_FRAME } from '../packages/node/src/p2p/wire.js';
import { toHex } from '../packages/node/src/util/bytes.js';

const MAGIC = Buffer.from('QUBLOCK1');
const PREFIX = 128;
const MAX_HEADER = 8192;
const same = (a, b) => Buffer.from(a).equals(b);
function check(ok, message) { if (!ok) throw new Error(message); }
function select(name) {
  check(Object.hasOwn(NETWORKS, name), 'Select an explicit network');
  return NETWORKS[name];
}
function height(n) {
  check(Number.isSafeInteger(n) && n >= 0, 'Invalid block height');
  return n;
}
function u64(n) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(n));
  return b;
}
async function requireNew(path) {
  try { await lstat(path); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  throw new Error('Output already exists. Choose a new path.');
}
function readOnly(dir) {
  const db = new DatabaseSync(join(dir, 'chain.db'), { readOnly: true, allowExtension: false });
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');
  return db;
}
function canonical(db, at) {
  const row = db.prepare('SELECT hash FROM canonical WHERE number=?').get(at);
  check(row?.hash.length === 32, 'No canonical block at height ' + at);
  return row.hash;
}
function checkSize(h, b) {
  check(h > 0 && h <= MAX_HEADER && b > 0 && b <= CONSENSUS.maxBlockBytes, 'Invalid record size');
}
async function localGenesis(net) {
  const local = await Chain.open({ network: net, dataDir: ':memory:', alloc: loadAlloc() });
  try { return local.genesis.hash(); } finally { await local.close(); }
}
function writeAll(fd, data) {
  let offset = 0;
  while (offset < data.length) {
    const n = writeSync(fd, data, offset, data.length - offset);
    check(n > 0, 'Incomplete write');
    offset += n;
  }
}

// Keep the source in one read transaction so a reorganization cannot mix two histories.
export async function exportBlocks({ network, dataDir, file, after = 0, through, progress, signal }) {
  const net = select(network);
  height(after);
  await requireNew(file);
  const genesis = await localGenesis(net);
  const work = await mkdtemp(join(dirname(resolve(file)), '.qu-export-'));
  const part = join(work, 'archive');
  try {
    const db = readOnly(dataDir);
    let result;
    try {
      db.exec('BEGIN');
      check(same(canonical(db, 0), genesis), 'Source genesis does not match the selected network');
      const end = height(through ?? db.prepare('SELECT MAX(number) AS n FROM canonical').get().n);
      check(end > after, 'Select at least one block after the base');
      const baseHash = canonical(db, after), tip = canonical(db, end);
      const digest = createHash('sha256');
      const fd = openSync(part, 'wx', 0o600);
      const put = data => { writeAll(fd, data); digest.update(data); };
      try {
        put(Buffer.concat([MAGIC, u64(net.chainId), genesis, u64(after), baseHash, u64(end), tip]));
        const rows = db.prepare('SELECT c.number, c.hash, b.header, b.body FROM canonical c JOIN blocks b ON b.hash=c.hash ' +
          'WHERE c.number>? AND c.number<=? ORDER BY c.number');
        let previous = baseHash, n = after;
        for (const row of rows.iterate(after, end)) {
          signal?.throwIfAborted();
          checkSize(row.header.length, row.body.length);
          const h = Header.decode(row.header);
          check(row.number === ++n && h.number === BigInt(n) && same(h.parentHash, previous) && same(h.hash(), row.hash),
            'Inconsistent source at block ' + n);
          const lengths = Buffer.alloc(8);
          lengths.writeUInt32BE(row.header.length);
          lengths.writeUInt32BE(row.body.length, 4);
          put(lengths); put(row.header); put(row.body);
          previous = row.hash;
          if ((n - after) % 128 === 0) { progress?.(n, end); await turn(); }
        }
        check(n === end && same(previous, tip), 'Incomplete source chain');
        fsyncSync(fd);
      } finally { closeSync(fd); }
      result = { network, after, baseHash: toHex(baseHash), through: end, tipHash: toHex(tip), sha256: digest.digest('hex') };
    } finally { db.close(); }
    signal?.throwIfAborted();
    await link(part, file); // same volume, no replacement of an existing name
    return result;
  } finally { await rm(work, { recursive: true, force: true, maxRetries: 3 }); }
}

function reader(fd, size) {
  let at = 0;
  const digest = createHash('sha256');
  function read(length) {
    check(length <= size - at, 'Truncated archive');
    const bytes = Buffer.allocUnsafe(length);
    for (let offset = 0; offset < length;) {
      const n = readSync(fd, bytes, offset, length - offset, at);
      check(n > 0, 'Truncated archive');
      at += n;
      offset += n;
    }
    digest.update(bytes);
    return bytes;
  }
  function finish(expected) {
    check(at === size && fstatSync(fd).size === size, 'Unexpected archive length');
    check(digest.digest('hex') === expected, 'SHA-256 mismatch');
  }
  return { read, finish };
}

function metadata(bytes, net, tipHash, size) {
  check(same(bytes.subarray(0, 8), MAGIC), 'Unknown block archive version');
  check(bytes.readBigUInt64BE(8) === net.chainId, 'Wrong network');
  const after = height(Number(bytes.readBigUInt64BE(48)));
  const end = height(Number(bytes.readBigUInt64BE(88)));
  check(end > after && end - after <= Math.floor((size - PREFIX) / 10), 'Invalid archive range');
  check(toHex(bytes.subarray(96)) === tipHash, 'Archive ends on a different block');
  return { after, end, genesis: bytes.subarray(16, 48), baseHash: bytes.subarray(56, 88) };
}

function bodyBytes(bytes) {
  if (bytes[0] !== 0) return bytes;
  const { buffer, engine } = inflateRawSync(bytes.subarray(1), { maxOutputLength: CONSENSUS.maxBlockBytes, info: true });
  check(engine.bytesWritten === bytes.length - 1, 'Trailing compressed data');
  return buffer;
}

// The only SQLite input is an optional copy of the operator's own validated local prefix.
async function copyBase(dir, stage, meta, net, signal) {
  if (meta.after === 0) {
    check(!dir, 'A full archive needs no base directory');
    return;
  }
  check(dir, 'A delta requires your own matching local base directory');
  const db = readOnly(dir);
  try {
    const last = db.prepare('SELECT MAX(number) AS n FROM canonical').get().n;
    check(last === meta.after && same(canonical(db, last), meta.baseHash) && same(canonical(db, 0), meta.genesis),
      'Local base does not match the archive');
    signal?.throwIfAborted();
    await backup(db, join(stage, 'chain.db'), { progress: () => signal?.throwIfAborted() });
  } finally { db.close(); }
  signal?.throwIfAborted();
  // Recheck the copy in case the source advanced while SQLite was backing it up.
  const copy = readOnly(stage);
  try {
    const head = copy.prepare("SELECT v FROM meta WHERE k='head'").get()?.v;
    check(head && same(head, meta.baseHash) && same(canonical(copy, 0), meta.genesis) &&
      same(canonical(copy, meta.after), head) && copy.prepare('SELECT MAX(number) AS n FROM canonical').get().n === meta.after,
      'Local base changed during backup');
    for (const point of net.checkpoints ?? []) {
      if (point.number <= BigInt(meta.after)) {
        check(toHex(canonical(copy, Number(point.number))) === point.hash, 'Local base fails a network checkpoint');
      }
    }
  } finally { copy.close(); }
}

async function replay(chain, stream, meta, progress, signal) {
  check(same(chain.genesis.hash(), meta.genesis), 'Wrong genesis');
  check(chain.head.number === BigInt(meta.after) && same(chain.head.hash(), meta.baseHash), 'Wrong base block');
  let previous = meta.baseHash;
  let batch = [], buffered = 0;
  async function flush() {
    for (const block of prefetchBlocks(chain.pow, batch, true)) {
      signal?.throwIfAborted();
      const result = await chain.insertBlock(block);
      check(result.status === 'added', 'Block did not extend the canonical chain');
      const n = Number(chain.head.number);
      if ((n - meta.after) % 128 === 0 || n === meta.end) progress?.(n, meta.end);
      await turn();
    }
    batch = [];
    buffered = 0;
  }
  for (let n = meta.after + 1; n <= meta.end; n++) {
    signal?.throwIfAborted();
    const lengths = stream.read(8);
    const h = lengths.readUInt32BE(), b = lengths.readUInt32BE(4);
    checkSize(h, b);
    const raw = stream.read(h);
    const header = Header.decode(raw);
    check(header.number === BigInt(n) && same(header.parentHash, previous), 'Broken link at block ' + n);
    check(same(header.encode(), raw), 'Non-canonical header');
    const body = bodyBytes(stream.read(b));
    if (batch.length && buffered + body.length > MAX_FRAME) await flush();
    const block = Block.decodeBody(header, body, chain.commonAt);
    check(same(block.encodeBody(), body), 'Non-canonical body');
    batch.push(block);
    buffered += raw.length + body.length;
    previous = header.hash();
    if (batch.length >= 32) await flush();
  }
  if (batch.length) await flush();
}

export async function importBlocks({ network, file, output, baseDir, sha256, tipHash, workers = defaultPowThreads(), signal, progress }) {
  const net = select(network);
  check(typeof sha256 === 'string' && /^[a-f0-9]{64}$/i.test(sha256), 'Supply the expected SHA-256 digest');
  check(typeof tipHash === 'string' && /^0x[a-f0-9]{64}$/i.test(tipHash), 'Supply an independently verified final block hash');
  check(Number.isInteger(workers) && workers >= 0 && workers <= 16, 'Workers must be between 0 and 16');
  sha256 = sha256.toLowerCase();
  tipHash = tipHash.toLowerCase();
  await requireNew(output);
  const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
  let work;
  try {
    const stat = fstatSync(fd);
    check(stat.isFile() && Number.isSafeInteger(stat.size) && stat.size >= PREFIX, 'Expected a regular block archive');
    // Reject damaged downloads before decoding anything. Check again over the bytes actually replayed.
    const preflight = reader(fd, stat.size);
    for (let n = 0; n < stat.size; n += 1024 * 1024) {
      signal?.throwIfAborted();
      preflight.read(Math.min(1024 * 1024, stat.size - n));
      await turn();
    }
    preflight.finish(sha256);
    const stream = reader(fd, stat.size);
    const meta = metadata(stream.read(PREFIX), net, tipHash, stat.size);
    check(same(meta.genesis, await localGenesis(net)), 'Wrong genesis');
    work = await mkdtemp(join(dirname(resolve(output)), '.qu-replay-'));
    await copyBase(baseDir, work, meta, net, signal);
    const options = { network: net, dataDir: work, alloc: loadAlloc() };
    // Let chain initialization validate the database before starting worker threads.
    const chain = await Chain.open(options);
    let state, td;
    try {
      if (workers) {
        const dir = chain.pow.dir;
        await chain.pow.stop();
        chain.pow = new Pow(dir, { threads: workers });
        chain.pow.setHorizon(chain.head.number);
      }
      await replay(chain, stream, meta, progress, signal);
      stream.finish(sha256);
      check(toHex(chain.head.hash()) === tipHash, 'Final block hash mismatch');
      state = toHex(chain.head.stateRoot);
      td = chain.headTd;
    } finally { await chain.close(); }
    const reopened = await Chain.open(options);
    try {
      check(reopened.head.number === BigInt(meta.end) && toHex(reopened.head.hash()) === tipHash &&
        toHex(reopened.head.stateRoot) === state && reopened.headTd === td, 'Database verification failed after reopen');
      const checkpoint = reopened.store.db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get();
      check(!checkpoint.busy, 'Database checkpoint is busy');
    } finally { await reopened.close(); }
    signal?.throwIfAborted();
    await mkdir(output, { mode: 0o700 });
    try { await link(join(work, 'chain.db'), join(output, 'chain.db')); }
    catch (e) { await rmdir(output).catch(() => {}); throw e; }
    return { network, after: meta.after, through: meta.end, verified: meta.end - meta.after, tipHash, stateRoot: state };
  } finally {
    closeSync(fd);
    if (work) await rm(work, { recursive: true, force: true, maxRetries: 3 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort(new Error('Cancelled'));
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  try {
    const mode = process.argv[2];
    check(mode === 'export' || mode === 'import', 'Use export or import. See docs/BLOCK-ARCHIVES.md');
    const flags = mode === 'export' ? ['data-dir', 'after', 'through'] : ['output', 'base-dir', 'workers', 'sha256', 'tip-hash'];
    const { values: v } = parseArgs({ args: process.argv.slice(3), options: Object.fromEntries(
      ['network', 'file', ...flags].map(k => [k, { type: 'string' }])) });
    check(v.file && v.network && (mode === 'export' ? v['data-dir'] : v.output), 'Missing paths or network. See docs/BLOCK-ARCHIVES.md');
    const number = s => {
      if (s === undefined) return undefined;
      check(/^\d+$/.test(s), 'Expected a non-negative integer');
      return Number(s);
    };
    const common = { network: v.network, file: v.file, signal: ctrl.signal, progress: (n, end) => console.error('Block ' + n + ' / ' + end) };
    const result = mode === 'export'
      ? await exportBlocks({ ...common, dataDir: v['data-dir'], after: number(v.after), through: number(v.through) })
      : await importBlocks({ ...common, output: v.output, baseDir: v['base-dir'], workers: number(v.workers), sha256: v.sha256, tipHash: v['tip-hash'] });
    console.log(JSON.stringify(result, null, 2));
  } catch (e) {
    console.error('Archive operation failed. ' + e.message);
    process.exitCode = 1;
  }
}

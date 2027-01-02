import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Address } from '@ethereumjs/util';
import { exportBlocks, importBlocks } from '../../../scripts/chain-archive.mjs';
import { loadAlloc } from '../src/node.js';
import { toHex } from '../src/util/bytes.js';
import { mine, newChain, wallet, transfer } from './helpers/chain.js';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const network = 'dev';
async function fixture(t, n = 2) {
  const root = await mkdtemp(join(tmpdir(), 'qu-archive-'));
  t.after(() => rm(root, { force: true, recursive: true, maxRetries: 3 }));
  const dataDir = join(root, 'source'), file = join(root, 'blocks.qub'), output = join(root, 'node');
  const source = await newChain({ dataDir, alloc: loadAlloc() });
  const sender = wallet(), recipient = new Address(wallet().address);
  let hash, state, work;
  try {
    for (let i = 0; i < n; i++) {
      const data = i === 1 ? new Uint8Array(512).fill(1) : undefined;
      const txs = i ? [transfer(source, sender, recipient, 1n, BigInt(i - 1), { data, gas: 60000n })] : [];
      const { block } = await mine(source, { miner: sender.address, txs });
      assert.equal(block.txs.length, txs.length);
    }
    hash = toHex(source.head.hash());
    state = toHex(source.head.stateRoot);
    work = source.headTd;
  } finally { await source.close(); }
  const opts = { network, dataDir, file };
  const manifest = await exportBlocks(opts);
  const bytes = await readFile(file);
  assert.equal(manifest.tipHash, hash);
  assert.equal(manifest.sha256, digest(bytes));
  return { root, dataDir, output, opts, bytes, manifest, state, work,
    read: { network, file, output, tipHash: hash, sha256: manifest.sha256, workers: 0 } };
}

async function clean(root) {
  assert.deepEqual((await readdir(root)).filter(name => name.startsWith('.qu-')), []);
}

test('replay crosses a batch boundary, preserves the source and rebuilds state without node identity', async t => {
  const f = await fixture(t, 33);
  await writeFile(join(f.dataDir, 'node.key'), 'fixture-identity');
  const copy = join(f.root, 'again.qub');
  await exportBlocks({ ...f.opts, file: copy });
  assert.deepEqual(await readFile(copy), f.bytes);
  const second = 136 + f.bytes.readUInt32BE(128) + f.bytes.readUInt32BE(132);
  assert.equal(f.bytes[second + 8 + f.bytes.readUInt32BE(second)], 0, 'fixture includes a compressed body');
  const result = await importBlocks({ ...f.read, workers: 2 });
  assert.equal(result.verified, 33);
  assert.equal(result.stateRoot, f.state);
  assert.deepEqual(await readdir(f.output), ['chain.db']);
  const reopened = await newChain({ dataDir: f.output, alloc: loadAlloc() });
  try {
    assert.equal(reopened.headTd, f.work);
    assert.equal(reopened.store.txCount(), 32);
    assert.equal(toHex(reopened.head.hash()), f.manifest.tipHash);
    assert.equal(reopened.getBlockByNumber(33).txs.length, 1);
  } finally { await reopened.close(); }
  await clean(f.root);
});

test('a delta continues from a local verified prefix and leaves the original database untouched', async t => {
  const f = await fixture(t, 3);
  const baseDir = join(f.root, 'base');
  const first = join(f.root, 'first.qub'), delta = join(f.root, 'delta.qub');
  const a = await exportBlocks({ ...f.opts, file: first, through: 1 });
  await importBlocks({ ...f.read, file: first, sha256: a.sha256, tipHash: a.tipHash, output: baseDir });
  const before = await readFile(join(baseDir, 'chain.db'));
  await writeFile(join(baseDir, 'node.key'), 'fake-identity');
  const b = await exportBlocks({ ...f.opts, file: delta, after: 1 });
  assert.equal(b.baseHash, a.tipHash);
  const read = { ...f.read, file: delta, sha256: b.sha256 };
  await assert.rejects(importBlocks(read), /delta requires/);
  await assert.rejects(importBlocks({ ...read, baseDir: f.dataDir }), /base does not match/);
  const result = await importBlocks({ ...read, baseDir });
  assert.deepEqual(await readdir(f.output), ['chain.db']);
  assert.equal(result.verified, 2);
  assert.equal(result.stateRoot, f.state);
  assert.deepEqual(await readFile(join(baseDir, 'chain.db')), before);
  await clean(f.root);
});

test('rejects invalid pins, wrong networks, a wrong genesis, malformed framing and broken links', async t => {
  const f = await fixture(t);
  await assert.rejects(importBlocks({ ...f.read, sha256: '0'.repeat(64) }), /SHA-256/);
  await assert.rejects(importBlocks({ ...f.read, tipHash: '0x' + '1'.repeat(64) }), /different block/);
  await assert.rejects(importBlocks({ ...f.read, network: 'mainnet' }), /Wrong network/);
  await assert.rejects(importBlocks({ ...f.read, workers: 17 }), /Workers/);
  const malformed = async (edit, reason) => {
    const bytes = edit(Buffer.from(f.bytes));
    await writeFile(f.read.file, bytes);
    await assert.rejects(importBlocks({ ...f.read, sha256: digest(bytes) }), reason);
    assert.ok(!(await readdir(f.root)).includes('node'));
    await clean(f.root);
  };
  await malformed(b => { b[0] ^= 1; return b; }, /version/);
  await malformed(b => { b[16] ^= 1; return b; }, /genesis/);
  await malformed(b => { b[56] ^= 1; return b; }, /base block/);
  await malformed(b => { b.writeUInt32BE(2 * 1024 * 1024 + 1, 132); return b; }, /record size/);
  await malformed(b => { b.writeUInt32BE(0xffffffff, 128); return b; }, /record size/);
  await malformed(b => b.subarray(0, b.length - 1), /Truncated archive/);
  await malformed(b => { b[140] ^= 1; return b; }, /Broken link/);
});

test('normal transaction root validation rejects a missing body even when the file digest matches', async t => {
  const f = await fixture(t);
  const second = 136 + f.bytes.readUInt32BE(128) + f.bytes.readUInt32BE(132);
  const cut = second + 8 + f.bytes.readUInt32BE(second);
  const bytes = Buffer.concat([f.bytes.subarray(0, cut), Buffer.from([0xc0])]);
  bytes.writeUInt32BE(1, second + 4);
  await writeFile(f.read.file, bytes);
  await assert.rejects(importBlocks({ ...f.read, sha256: digest(bytes) }), /transaction.*root|txRoot/i);
  assert.ok(!(await readdir(f.root)).includes('node'));
  await clean(f.root);
});

test('never overwrites existing data, rejects gaps and cleans up interrupted jobs', async t => {
  const f = await fixture(t);
  await assert.rejects(exportBlocks(f.opts), /exists/);
  await assert.rejects(importBlocks({ ...f.read, output: f.dataDir }), /exists/);
  const other = { ...f.opts, file: join(f.root, 'out.qub') };
  await assert.rejects(exportBlocks({ ...other, through: 3 }), /No canonical/);
  await assert.rejects(exportBlocks({ ...other, network: 'testnet' }), /genesis/);
  await assert.rejects(exportBlocks({ ...other, signal: AbortSignal.abort() }), /aborted/);
  await assert.rejects(importBlocks({ ...f.read, signal: AbortSignal.abort() }), /aborted/);
  const db = new DatabaseSync(join(f.dataDir, 'chain.db'));
  try { db.exec('DELETE FROM canonical WHERE number=1'); } finally { db.close(); }
  await assert.rejects(exportBlocks(other), /Inconsistent/);
  assert.deepEqual(await readFile(f.opts.file), f.bytes);
  assert.deepEqual((await readdir(f.root)).sort(), ['blocks.qub', 'source']);
});

test('a late cancellation never publishes the replayed database', async t => {
  const f = await fixture(t, 1);
  const ctrl = new AbortController();
  await assert.rejects(importBlocks({ ...f.read, signal: ctrl.signal, progress: () => ctrl.abort() }), /aborted/);
  assert.deepEqual((await readdir(f.root)).sort(), ['blocks.qub', 'source']);
});

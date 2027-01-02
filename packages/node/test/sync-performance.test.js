import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prefetchBlocks } from '../src/p2p/prefetch.js';
import { encodeBytesArray } from '../src/mining/pool.js';
import { benchmarkSync } from '../../../scripts/benchmark-sync.mjs';
import { newChain } from './helpers/chain.js';
import { Header } from '../src/core/types.js';

const blocks = (count) => Array.from({ length: count }, (_, i) => ({
  header: { number: BigInt(i + 1), nonce: Buffer.alloc(8), sealHash: () => Buffer.alloc(32, i) }, txs: [],
}));
function verifier(workers) {
  const hints = [];
  return {
    threads: { size: workers, pending: { size: 0 } }, hints,
    prefetch(jobs) {
      this.threads.pending.size += jobs.length;
      assert.ok(this.threads.pending.size <= 3 * this.threads.size);
      hints.push(...jobs.map(j => j.number));
    },
  };
}

test('batch scheduling remains the default and avoids speculative parsing without workers', () => {
  const batch = blocks(64);
  const calls = [];
  const pow = { threads: { size: 2 }, prefetch: jobs => calls.push(jobs.length) };
  assert.equal(prefetchBlocks(pow, batch), batch);
  assert.deepEqual(calls, [64]);
  pow.threads = null;
  batch[0].header.sealHash = () => assert.fail('unnecessary parsing');
  assert.equal(prefetchBlocks(pow, batch), batch);
  assert.deepEqual(calls, [64]);
});

test('sync shares the prefetch budget with existing work and preserves block order', () => {
  const pow = verifier(2);
  pow.threads.pending.size = 2;
  const batch = blocks(64);
  let count = 0;
  for (const block of prefetchBlocks(pow, batch, true)) {
    assert.equal(block, batch[count++]);
    if (count === 1) assert.deepEqual(pow.hints, [1n, 2n, 3n, 4n]);
    pow.threads.pending.size--;
  }
  assert.equal(count, batch.length);
  assert.deepEqual(pow.hints, batch.map(b => b.header.number));
});

test('inline verification and a full queue skip speculative parsing', () => {
  const batch = blocks(3);
  for (const b of batch) b.header.sealHash = () => assert.fail('unnecessary parsing');
  for (const size of [0, 2]) {
    const pow = verifier(size);
    pow.threads.pending.size = 6;
    assert.deepEqual([...prefetchBlocks(pow, batch, true)], batch);
    assert.deepEqual(pow.hints, []);
  }
});

test('a partial set of share hints is resumed once and discarded after its block', async () => {
  const chain = await newChain();
  try {
    const pow = verifier(1);
    const batch = blocks(5);
    const shares = Array.from({ length: 10 }, (_, i) => new Header({
      ...chain.genesis, number: 1n, nonce: Buffer.alloc(8, i),
    }).encode());
    batch[1].txs = [{ data: encodeBytesArray(Buffer.alloc(4), shares) }];
    const stream = prefetchBlocks(pow, batch, true);
    assert.equal(stream.next().value, batch[0]);
    assert.deepEqual(pow.hints, [1n, 2n, 1n]);
    pow.threads.pending.size = 0;
    assert.equal(stream.next().value, batch[1]);
    assert.deepEqual(pow.hints, [1n, 2n, 1n, 1n, 1n, 1n]);
    pow.threads.pending.size = 0;
    assert.equal(stream.next().value, batch[2]);
    assert.deepEqual(pow.hints.slice(-3), [3n, 4n, 5n]);
  } finally { await chain.close(); }
});

test('early stop and a lost worker stop further prefetching', () => {
  const batch = blocks(64);
  const pow = verifier(1);
  const stream = prefetchBlocks(pow, batch, true);
  stream.next();
  pow.threads = null;
  assert.deepEqual([...stream], batch.slice(1));
  assert.equal(pow.hints.length, 3);
  const limited = verifier(2);
  for (const block of prefetchBlocks(limited, batch, true)) { assert.equal(block, batch[0]); break; }
  assert.equal(limited.hints.length, 6);
});

test('invalid worker counts fail before creating any node or pool data', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'quinvium-args-'));
  try {
    const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
    for (const value of ['17', '-1', '2.5', '12abc', '', '1e1']) {
      const result = spawnSync(process.execPath, [cli, '--pow-threads=' + value, '--network', 'dev',
        '--pool', 'invalid', '--data-dir', temp], { encoding: 'utf8', timeout: 10000 });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /--pow-threads/);
    }
    assert.deepEqual(await readdir(temp), []);
  } finally { await rm(temp, { recursive: true, force: true }); }
});

test('local replay checks the tip and state after restart across a batch boundary', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'quinvium-replay-'));
  try {
    const report = await benchmarkSync({ blocks: 65, threads: [0, 2], comparePrefetch: true, temp });
    assert.equal(report.transfersPerBlock, 1);
    assert.deepEqual(report.trials.map(t => t.workers), [0, 2, 2]);
    assert.deepEqual(report.trials.map(t => t.prefetch), ['inline', 'batch', 'bounded']);
    for (const r of report.trials) {
      assert.equal(r.imported, 65);
      assert.ok(r.verifiedAfterReopen && r.dbBytes > 0 && r.blocksPerSecond > 0);
      assert.equal(r.accountsChecked, 3);
      assert.ok(r.writeTransactionMs > 0 && r.writeTransactionMs <= r.elapsedMs);
    }
    assert.deepEqual(await readdir(temp), []);
  } finally { await rm(temp, { recursive: true, force: true }); }
});

test('local replay rejects invalid workloads before preparing any data', async () => {
  for (const opts of [{ blocks: 0 }, { blocks: 1025 }, { threads: [17] }, { threads: [1, 1] }, { threads: [] }, { rounds: 6 }]) {
    await assert.rejects(benchmarkSync(opts), RangeError);
  }
});

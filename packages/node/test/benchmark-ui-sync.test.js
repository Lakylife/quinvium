import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { benchmarkUiSync } from '../../../scripts/benchmark-ui-sync.mjs';

test('one synchronous dashboard read cycle follows each dev block on temporary SQLite', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'ui-sync-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const report = await benchmarkUiSync({ blocks: 12, temp });
  assert.deepEqual(await readdir(temp), []);
  assert.equal(report.verifiedAfterReopen, true);
  assert.equal(report.blocks, 12);
  assert.equal(report.transfersPerBlock, 2);
  assert.equal(report.pageSize, 20);
  assert.deepEqual(Object.keys(report.methods), ['aether_stats', 'aether_recentBlocks', 'aether_recentTxs']);
  for (const { calls, meanMs, p50Ms, p95Ms, maxMs } of [report.cycles, ...Object.values(report.methods)]) {
    assert.equal(calls, report.blocks);
    assert.ok(0 < meanMs && meanMs <= maxMs);
    assert.ok(0 <= p50Ms && p50Ms <= p95Ms && p95Ms <= maxMs && Number.isFinite(maxMs));
  }
  // Two reads for the new block and its receipts, at most one fallback
  // for genesis, and at most one body per pair of transactions on a page.
  const { aether_stats: stats, aether_recentBlocks: blocks, aether_recentTxs: txs } = report.methods;
  assert.ok(stats.blockGets > 0 && stats.blockGets <= 24);
  assert.ok(blocks.blockGets >= 0 && blocks.blockGets <= 12);
  assert.ok(txs.blockGets > 0 && txs.blockGets <= 55 + 2 * 10);
});

test('invalid replay sizes are refused before opening a chain', async () => {
  for (const blocks of [-1, 0, 1.5, 129, Infinity, NaN, '4']) {
    await assert.rejects(benchmarkUiSync({ blocks }), RangeError);
  }
});

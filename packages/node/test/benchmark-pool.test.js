import test from 'node:test';
import assert from 'node:assert/strict';
import { benchmarkPool } from '../../../scripts/benchmark-pool.mjs';

test('the offline pool benchmark stores distinct verified shares from two devices', async () => {
  const report = await benchmarkPool({ threads: 2, sharesPerRig: 4 });
  assert.equal(report.transport, 'direct');
  assert.equal(report.stratum, undefined);
  assert.equal(report.threads, 2);
  assert.deepEqual(report.acceptedPerRig, [4, 4]);
  assert.equal(report.stored, 8);
  assert.deepEqual([report.rejected, report.stale, report.blocks], [0, 0, 0]);
  assert.ok(report.preparationMs > 0 && report.elapsedMs > 0);
  assert.equal(report.sharesPerSecond, 8000 / report.elapsedMs);
  const { p50, p95, max } = report.latencyMs;
  assert.ok(0 < p50 && p50 <= p95 && p95 <= max && max <= report.elapsedMs);
});

test('two miners log in to loopback Stratum and submit valid shares to the v3 pool', async () => {
  const report = await benchmarkPool({ threads: 2, stratum: true });
  assert.equal(report.transport, 'stratum-loopback');
  assert.deepEqual(report.stratum, { sessions: 2, accepted: 4, rejected: 0 });
  assert.deepEqual(report.acceptedPerRig, [2, 2]);
  assert.equal(report.stored, 4);
  assert.deepEqual([report.rejected, report.stale, report.blocks], [0, 0, 0]);
});

test('the offline pool benchmark bounds the workload before opening a chain', async () => {
  for (const threads of [-1, 0.1, 9, NaN]) await assert.rejects(benchmarkPool({ threads }), RangeError);
  for (const sharesPerRig of [0, 1.5, 129, Infinity]) await assert.rejects(benchmarkPool({ sharesPerRig }), RangeError);
  for (const sharesPerRig of [1, 5]) await assert.rejects(benchmarkPool({ stratum: true, sharesPerRig }), RangeError);
  await assert.rejects(benchmarkPool({ stratum: 'remote' }), TypeError);
});

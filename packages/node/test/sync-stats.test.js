import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import perfHooks, { performance } from 'node:perf_hooks';
import { startSyncStats } from '../src/sync-stats.js';

// Drive the timer directly, including ticks while filesystem reads are pending.
function fixture(t) {
  const lines = [];
  const node = {
    dataDir: 'private-folder',
    chain: { head: { number: 10n }, pow: { threads: { size: 4, pending: new Map([[1, 'private-job']]) } } },
    network: { syncing: true, peerCount: 2, peers: ['private-host'] },
    log: (line) => lines.push(line),
  };
  const clock = { ms: 0, cpu: 1000 };
  const histogram = {
    count: 0, p95: 511, max: 0,
    enable: t.mock.fn(), disable: t.mock.fn(),
    percentile: t.mock.fn(() => histogram.p95),
    reset: t.mock.fn(() => { histogram.count = 0; }),
  };
  const monitor = t.mock.method(perfHooks, 'monitorEventLoopDelay', () => histogram);
  const timer = { unref() { this.unrefed = true; } };
  t.mock.method(globalThis, 'setInterval', (tick, delay) => Object.assign(timer, { tick, delay }));
  t.mock.method(globalThis, 'clearInterval', (id) => { if (id === timer) timer.cleared = true; });
  t.mock.method(performance, 'now', () => clock.ms);
  t.mock.method(process, 'cpuUsage', () => ({ user: clock.cpu, system: clock.cpu / 2 }));
  t.mock.method(process.memoryUsage, 'rss', () => 64 * 1048576);
  const stat = t.mock.method(fs, 'stat', async (file) => ({ size: file.endsWith('-wal') ? 524288 : 1048576 }));
  const read = () => {
    const line = lines.at(-1);
    assert.ok(line.startsWith('sync-stats '));
    assert.doesNotMatch(line, /private-/);
    return JSON.parse(line.slice('sync-stats '.length));
  };
  return { node, clock, timer, stat, lines, read, monitor, histogram };
}

test('local samples use actual elapsed time and aggregate process CPU across cores', async (t) => {
  const { node, clock, timer, stat, read, monitor, histogram } = fixture(t);
  const stop = startSyncStats(node);
  assert.equal(timer.delay, 10_000);
  assert.ok(timer.unrefed);
  assert.deepEqual(monitor.mock.calls[0].arguments, [{ resolution: 20 }]);
  assert.equal(histogram.enable.mock.callCount(), 1);
  Object.assign(histogram, { count: 518, p95: 22_345_679, max: 160_001_024 });
  clock.ms = 12_000;
  clock.cpu += 16_000_000;
  node.chain.head.number += 30n;
  await timer.tick();
  assert.deepEqual(read(), {
    height: '40', syncing: true, peers: 2, powWorkers: 4, powPending: 1,
    elapsedMs: 12000, blocksPerSecond: 2.5, cpuPercent: 200, rssMiB: 64, dbMiB: 1, walMiB: 0.5,
    netBlocks: '30', sinceStartMs: 12000, loopSamples: 518, loopP95Ms: 22.35, loopMaxMs: 160,
  });
  assert.deepEqual(histogram.percentile.mock.calls[0].arguments, [95]);
  assert.equal(histogram.reset.mock.callCount(), 1);
  assert.deepEqual(stat.mock.calls.map((c) => c.arguments[0]), ['chain.db', 'chain.db-wal'].map((f) => join(node.dataDir, f)));
  clock.ms += 10_000;
  await timer.tick();
  assert.equal(read().loopSamples, 0);
  assert.equal(read().loopP95Ms, null);
  assert.equal(read().loopMaxMs, null);
  assert.equal(histogram.percentile.mock.callCount(), 1);
  stop();
  assert.ok(timer.cleared);
  assert.equal(histogram.disable.mock.callCount(), 1);
});

test('a rollback resets the baseline, including heights above the safe integer range', async (t) => {
  const { node, clock, timer, stat, lines, read } = fixture(t);
  node.dataDir = ':memory:';
  node.chain.pow.threads = null;
  node.chain.head.number = 2n ** 54n;
  const stop = startSyncStats(node, 2000);
  assert.equal(timer.delay, 2000);
  await timer.tick();
  assert.equal(lines.length, 0);
  node.chain.head.number -= 5n;
  clock.ms += 2000;
  await timer.tick();
  assert.equal(read().blocksPerSecond, 0);
  assert.equal(read().netBlocks, '-5');
  node.chain.head.number += 1n;
  node.network.syncing = false;
  clock.ms += 2000;
  await timer.tick();
  assert.deepEqual(read(), {
    height: node.chain.head.number.toString(), syncing: false, peers: 2, powWorkers: 0, powPending: 0,
    elapsedMs: 2000, blocksPerSecond: 0.5, cpuPercent: 0, rssMiB: 64, dbMiB: null, walMiB: null,
    netBlocks: '-4', sinceStartMs: 4000, loopSamples: 0, loopP95Ms: null, loopMaxMs: null,
  });
  assert.equal(stat.mock.callCount(), 0);
  stop();
});

test('slow reads never overlap and stopping prevents a late log', async (t) => {
  const { node, timer, stat, lines, clock, histogram } = fixture(t);
  const { promise, resolve } = Promise.withResolvers();
  stat.mock.mockImplementation(() => promise);
  const stop = startSyncStats(node);
  clock.ms = 10_000;
  const pending = timer.tick();
  clock.ms = 20_000;
  await timer.tick();
  assert.equal(stat.mock.callCount(), 2);
  assert.equal(stop(), undefined);
  stop();
  assert.equal(histogram.reset.mock.callCount(), 1);
  assert.equal(histogram.disable.mock.callCount(), 1);
  resolve({ size: 1 });
  await pending;
  await timer.tick();
  assert.equal(lines.length, 0);
  assert.equal(stat.mock.callCount(), 2);
});

test('invalid histogram samples are dropped without contaminating the next window', async (t) => {
  const { node, timer, clock, histogram, read } = fixture(t);
  const stop = startSyncStats(node);
  for (const bad of [{ count: -1 }, { count: NaN }, { p95: Infinity }, { p95: 0 }, { max: NaN }, { max: 4 }]) {
    Object.assign(histogram, { count: 5, p95: 20_000_000, max: 24_000_000 }, bad);
    clock.ms += 10_000;
    await timer.tick();
    const sample = read();
    assert.equal(sample.sinceStartMs, clock.ms);
    assert.deepEqual([sample.loopSamples, sample.loopP95Ms, sample.loopMaxMs], [0, null, null]);
  }
  Object.assign(histogram, { count: 9, p95: 21_000_000, max: 27_000_000 });
  clock.ms += 10_000;
  await timer.tick();
  const sample = read();
  assert.deepEqual([sample.loopSamples, sample.loopP95Ms, sample.loopMaxMs], [9, 21, 27]);
  stop();
});

test('an unavailable event-loop monitor leaves progress diagnostics running', async (t) => {
  const { node, timer, clock, monitor, read } = fixture(t);
  monitor.mock.mockImplementation(() => { throw Error('private-error'); });
  const stop = startSyncStats(node);
  clock.ms += 10_000;
  node.chain.head.number += 2n ** 55n + 1n;
  await timer.tick();
  const sample = read();
  assert.equal(sample.netBlocks, (2n ** 55n + 1n).toString());
  assert.deepEqual([sample.loopSamples, sample.loopP95Ms, sample.loopMaxMs], [0, null, null]);
  stop();
  assert.ok(timer.cleared);
});

test('missing WAL, inaccessible files and a broken logger do not interrupt sampling', async (t) => {
  const { node, timer, stat, clock, read } = fixture(t);
  stat.mock.mockImplementation(async (file) => {
    throw Object.assign(new Error(file), { code: file.endsWith('-wal') ? 'ENOENT' : 'EACCES' });
  });
  const stop = startSyncStats(node);
  const log = node.log;
  node.log = () => { throw Error('private-error'); };
  clock.ms = 10_000;
  await timer.tick();
  node.log = log;
  clock.ms += 10_000;
  await timer.tick();
  assert.equal(read().dbMiB, null);
  assert.equal(read().walMiB, 0);
  stop();
});

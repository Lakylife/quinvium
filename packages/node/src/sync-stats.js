// Opt-in local diagnostics. No network calls, database queries or peer identifiers.
import fs from 'node:fs/promises';
import { join } from 'node:path';
import perfHooks, { performance } from 'node:perf_hooks';

const mib = (bytes) => Math.round(bytes * 100 / 1048576) / 100;

async function sizeMiB(dir, file) {
  if (!dir || dir === ':memory:') return null;
  try {
    return mib((await fs.stat(join(dir, file))).size);
  } catch (error) {
    // SQLite can remove the WAL during a checkpoint. Do not log paths from errors.
    return error.code === 'ENOENT' && file === 'chain.db-wal' ? 0 : null;
  }
}

function counters(node) {
  const { user, system } = process.cpuUsage();
  return { time: performance.now(), cpuUs: user + system, height: node.chain.head.number };
}

// Report the actual interval between probes on the node's main thread.
// An idle loop will read about 20 ms. An empty histogram has a nonzero
// percentile sentinel, so check the count before converting nanoseconds.
const noLoopData = { loopSamples: 0, loopP95Ms: null, loopMaxMs: null };
function loopStats(histogram) {
  if (!histogram) return noLoopData;
  try {
    const count = histogram.count;
    if (!Number.isSafeInteger(count) || count <= 0) return noLoopData;
    const p95 = histogram.percentile(95);
    const max = histogram.max;
    if (!Number.isFinite(p95) || !Number.isFinite(max) || p95 <= 0 || p95 > max) return noLoopData;
    return { loopSamples: count, loopP95Ms: Math.round(p95 / 10_000) / 100, loopMaxMs: Math.round(max / 10_000) / 100 };
  } catch {
    return noLoopData;
  } finally {
    histogram.reset();
  }
}

/** Call after node.start(). Stop synchronously, including while stat requests are in flight. */
export function startSyncStats(node, intervalMs = 10_000) {
  if (!Number.isInteger(intervalMs) || intervalMs < 1 || intervalMs > 2147483647) {
    throw new RangeError('Invalid sync statistics interval');
  }
  const initial = counters(node);
  let previous = initial;
  let histogram;
  try {
    histogram = perfHooks.monitorEventLoopDelay({ resolution: 20 });
    histogram.enable();
  } catch {
    // Keep progress, CPU and storage diagnostics available without the probe.
    histogram = null;
  }
  let stopped = false;
  let busy = false;
  const timer = setInterval(async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const current = counters(node);
      const ms = current.time - previous.time;
      if (!Number.isFinite(ms) || ms <= 0) return;
      const blocks = Math.max(0, Number(current.height - previous.height));
      const threads = node.chain.pow.threads;
      const sample = {
        height: current.height.toString(),
        syncing: node.network.syncing,
        peers: node.network.peerCount,
        powWorkers: threads?.size ?? 0,
        powPending: threads?.pending.size ?? 0,
        elapsedMs: Math.round(ms),
        sinceStartMs: Math.round(current.time - initial.time),
        netBlocks: (current.height - initial.height).toString(),
        blocksPerSecond: Math.round(blocks * 100000 / ms) / 100,
        // Process CPU includes worker threads. A full core is 100 percent.
        cpuPercent: Math.round((current.cpuUs - previous.cpuUs) / ms) / 10,
        rssMiB: mib(process.memoryUsage.rss()),
        ...loopStats(histogram),
      };
      previous = current;
      const [dbMiB, walMiB] = await Promise.all([sizeMiB(node.dataDir, 'chain.db'), sizeMiB(node.dataDir, 'chain.db-wal')]);
      if (!stopped) await node.log('sync-stats ' + JSON.stringify({ ...sample, dbMiB, walMiB }));
    } catch {
      // A diagnostic read or a failed log sink must never stop sync.
    } finally {
      busy = false;
    }
  }, intervalMs);
  timer.unref();
  return () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    histogram?.disable();
  };
}

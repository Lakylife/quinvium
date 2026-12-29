// node scripts/benchmark-storage.mjs --temp ./one --temp ./two > comparison.json
// The folders must already exist on local storage. No device discovery or live node.
import { realpath, stat } from 'node:fs/promises';
import { relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { benchmarkSync } from './benchmark-sync.mjs';
import { benchmarkUiSync } from './benchmark-ui-sync.mjs';

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function folders(paths) {
  if (!Array.isArray(paths) || paths.length < 1 || paths.length > 2) throw RangeError('Specify one or two local folders');
  const result = [];
  for (const path of paths) {
    if (typeof path !== 'string' || !path.trim() || /^(?:[\\/]{2}|[a-z][a-z0-9+.-]*:\/\/)/i.test(path)) {
      throw TypeError('Expected a local folder');
    }
    const label = result.length ? 'B' : 'A';
    const temp = await realpath(path).catch(() => null);
    if (!temp || !(await stat(temp)).isDirectory()) throw TypeError('Missing folder ' + label);
    if (result.some(f => !relative(f.temp, temp))) throw RangeError('Specify different folders');
    result.push({ label, temp });
  }
  return result;
}

export async function benchmarkStorage({ temp, blocks = 32, rounds = 2, workers = 2 } = {}) {
  if (!Number.isInteger(blocks) || blocks < 1 || blocks > 128) throw RangeError('Expected 1 to 128 blocks');
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 4) throw RangeError('Expected 1 to 4 rounds');
  if (!Number.isInteger(workers) || workers < 0 || workers > 16) throw RangeError('Expected 0 to 16 workers');
  const targets = await folders(temp);
  const trials = [];
  for (let r = 0; r < rounds; r++) {
    // Alternate starting folders to reduce order effects. Each fixture has new test accounts.
    for (const { label, temp } of r % 2 ? targets.toReversed() : targets) {
      const { trials: [sync] } = await benchmarkSync({ blocks, threads: [workers], temp });
      const ui = await benchmarkUiSync({ blocks, temp });
      if (!sync.verifiedAfterReopen || !ui.verifiedAfterReopen || sync.imported !== blocks || ui.cycles.calls !== blocks) {
        throw Error('Incomplete storage trial');
      }
      trials.push({
        label, round: r + 1, verifiedAfterReopen: true,
        imported: sync.imported, blocksPerSecond: sync.blocksPerSecond,
        writeTransactionMs: sync.writeTransactionMs, writeTransactions: sync.writeTransactions, dbBytes: sync.dbBytes,
        eventLoopDelayP95Ms: sync.eventLoopDelayP95Ms, eventLoopSamples: sync.eventLoopSamples,
        rpcCycles: ui.cycles,
      });
    }
  }
  const summary = targets.map(({ label }) => {
    const rows = trials.filter(t => t.label === label);
    return {
      label, medianBlocksPerSecond: median(rows.map(t => t.blocksPerSecond)),
      medianLoopP95Ms: median(rows.map(t => t.eventLoopDelayP95Ms)),
      medianRpcCycleP95Ms: median(rows.map(t => t.rpcCycles.p95Ms)),
    };
  });
  return {
    scope: 'Separate local dev replays on fresh SQLite with a warm epoch cache and synthetic accounts. OS caches may affect results.',
    sync: 'One transfer per block. Transaction time includes application work. Loop intervals include a 10 ms baseline.',
    rpc: 'Two transfers per block. Direct handler timings exclude HTTP, queuing and rendering.',
    runtime: process.version, platform: process.platform, arch: process.arch, blocks, rounds, workers, summary, trials,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const decimal = s => s === undefined ? undefined : /^\d+$/.test(s) ? Number(s) : NaN;
  try {
    const { values } = parseArgs({ options: {
      temp: { type: 'string', multiple: true }, blocks: { type: 'string' },
      rounds: { type: 'string' }, workers: { type: 'string' },
    } });
    const result = await benchmarkStorage({
      temp: values.temp, blocks: decimal(values.blocks), rounds: decimal(values.rounds), workers: decimal(values.workers),
    });
    console.log(JSON.stringify(result, null, 2));
    for (const s of result.summary) {
      const loop = s.medianLoopP95Ms == null ? 'unavailable' : s.medianLoopP95Ms.toFixed(2) + ' ms';
      console.error(s.label, 'verified, medians', s.medianBlocksPerSecond.toFixed(2), 'blocks/s, loop p95', loop,
        'and RPC cycle p95', s.medianRpcCycleP95Ms.toFixed(2), 'ms');
    }
  } catch {
    // Filesystem errors can include the operator's private directory names.
    console.error('Benchmark failed. Use existing writable local folders and check the options.');
    console.error('node scripts/benchmark-storage.mjs --temp DIR [--temp DIR] [--blocks 1..128] [--rounds 1..4] [--workers 0..16]');
    process.exitCode = 1;
  }
}

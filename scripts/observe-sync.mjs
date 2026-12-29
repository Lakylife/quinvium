// Node 24, no installation. Read only the node on this PC.
// node scripts/observe-sync.mjs --port 8545 --samples 7 > sync-report.json
import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const intervalMs = 10_000, timeoutMs = 8_000;
const chains = new Map([[52401, 'mainnet'], [52402, 'testnet'], [52403, 'dev']]);
const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'aether_stats', params: [] });
const rounded = n => Math.round(n * 1000) / 1000;

function decode(data) {
  const msg = JSON.parse(data);
  const s = msg?.result;
  if (msg?.jsonrpc !== '2.0' || msg.id !== 1 || 'error' in msg || !s ||
      !chains.has(s.chainId) || chains.get(s.chainId) !== s.network ||
      ![s.height, s.behind, s.peers].every(n => Number.isSafeInteger(n) && n >= 0)) {
    return { status: 'invalid' };
  }
  // The node reports zero behind when it has no peers to compare with.
  return { status: 'ok', chainId: s.chainId, height: s.height, gap: s.peers ? s.behind : null, peers: s.peers };
}

export async function readStats(port, deadlineMs = timeoutMs) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 ||
      !Number.isInteger(deadlineMs) || deadlineMs < 1 || deadlineMs > timeoutMs) throw RangeError('Invalid request limits');
  return new Promise(resolve => {
    const started = performance.now();
    // A one-use direct connection. No URL input, proxy agent, credentials or redirects.
    const req = request({
      host: '127.0.0.1', family: 4, port, path: '/', method: 'POST', agent: false,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    });
    const timer = setTimeout(() => finish({ status: 'timeout' }), deadlineMs - (performance.now() - started));
    function finish(row) {
      clearTimeout(timer);
      resolve({ ...row, latencyMs: rounded(performance.now() - started) });
      req.destroy();
    }
    req.once('error', () => finish({ status: 'unreachable' }));
    req.once('upgrade', (_res, socket) => { socket.destroy(); finish({ status: 'invalid' }); });
    req.once('response', res => {
      res.once('error', () => finish({ status: 'unreachable' }));
      if (res.statusCode !== 200) return finish({ status: 'http' });
      const chunks = [];
      let bytes = 0;
      res.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > 65536) return finish({ status: 'invalid' });
        chunks.push(chunk);
      });
      res.once('end', () => {
        try { finish(decode(Buffer.concat(chunks).toString())); }
        catch { finish({ status: 'invalid' }); }
      });
    });
    req.end(body);
  });
}

export function report(samples) {
  const times = samples.filter(s => s.status === 'ok').map(s => s.latencyMs).sort((a, b) => a - b);
  const segments = [];
  let start = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    if (a.status !== 'ok' || b.status !== 'ok' || !a.peers || !b.peers ||
        a.chainId !== b.chainId || b.height < a.height || b.elapsedMs <= a.elapsedMs) {
      start = i;
      continue;
    }
    if (start === i - 1) segments.push({ firstSample: start + 1, chainId: b.chainId });
    const first = samples[start];
    const elapsedMs = b.elapsedMs - first.elapsedMs;
    const heightGain = b.height - first.height;
    Object.assign(segments.at(-1), {
      lastSample: i + 1, elapsedMs, heightGain, netBlocksPerSecond: rounded(1000 * heightGain / elapsedMs),
      gapChange: b.gap - first.gap, // negative means the reported gap shrank
    });
  }
  return {
    intervalMs, timeoutMs, successful: times.length, timeouts: samples.filter(s => s.status === 'timeout').length,
    successP95Ms: times[Math.ceil(times.length * 0.95) - 1] ?? null, successMaxMs: times.at(-1) ?? null,
    segments, samples,
  };
}

export async function observeSync({ port = 8545, samples = 7 } = {}) {
  if (!Number.isInteger(samples) || samples < 2 || samples > 61) throw RangeError('Expected 2 to 61 samples');
  const rows = [];
  const begin = performance.now();
  for (let i = 0; i < samples; i++) {
    const start = performance.now();
    rows.push({ ...await readStats(port), elapsedMs: Math.round(performance.now() - begin) });
    if (i + 1 < samples) await sleep(Math.ceil(intervalMs - (performance.now() - start)));
  }
  return report(rows);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: { port: { type: 'string' }, samples: { type: 'string' } } });
    const decimal = s => s === undefined ? undefined : /^\d+$/.test(s) ? Number(s) : NaN;
    const result = await observeSync({ port: decimal(values.port), samples: decimal(values.samples) });
    console.log(JSON.stringify(result, null, 2));
    if (!result.successful) process.exitCode = 1;
  } catch {
    console.error('Usage: node scripts/observe-sync.mjs [--port 1..65535] [--samples 2..61]');
    process.exitCode = 1;
  }
}

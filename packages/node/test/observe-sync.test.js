import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readStats, observeSync, report } from '../../../scripts/observe-sync.mjs';

async function local(t, handle) {
  const server = createServer(handle);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  return server.address().port;
}

const stats = { network: 'mainnet', chainId: 52401, peers: 3, height: 100, behind: 400, headHash: 'secret' };
const reply = result => JSON.stringify({ jsonrpc: '2.0', id: 1, result });

test('the only call is a loopback stats read and replies are whitelisted', async t => {
  let answer = reply(stats);
  const port = await local(t, async (req, res) => {
    assert.equal(req.socket.remoteAddress, '127.0.0.1');
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/');
    let data = '';
    for await (const chunk of req) data += chunk;
    assert.deepEqual(JSON.parse(data), { jsonrpc: '2.0', id: 1, method: 'aether_stats', params: [] });
    res.end(answer);
  });
  const { latencyMs, ...row } = await readStats(port);
  assert.ok(latencyMs >= 0);
  assert.deepEqual(row, { status: 'ok', chainId: 52401, peers: 3, height: 100, gap: 400 });
  answer = reply({ ...stats, peers: 0, behind: 0 });
  assert.equal((await readStats(port)).gap, null);
  for (const bad of [{ chainId: 52402 }, { chainId: 1 }, { network: 'dev' }, { height: '10' },
    { height: 2 ** 53 }, { behind: -1 }, { peers: 1.1 }]) {
    answer = reply({ ...stats, ...bad });
    assert.equal((await readStats(port)).status, 'invalid');
  }
  for (answer of ['secret', '{"jsonrpc":"2.0","id":1,"error":"secret"}', 'x'.repeat(65537)]) {
    const r = await readStats(port);
    assert.equal(r.status, 'invalid');
    assert.doesNotMatch(JSON.stringify(r), /secret/);
  }
});

test('no redirects and an absolute deadline even while the response trickles in', async t => {
  let calls = 0;
  const port = await local(t, (_req, res) => {
    if (++calls === 1) return res.writeHead(302, { Location: 'http://127.0.0.1:' + port }).end();
    const timer = setInterval(() => res.write(' '), 10);
    res.on('close', () => clearInterval(timer));
  });
  assert.equal((await readStats(port)).status, 'http');
  assert.equal(calls, 1);
  const slow = await readStats(port, 100);
  assert.equal(slow.status, 'timeout');
  assert.deepEqual([report([slow]).successP95Ms, report([slow]).successMaxMs], [null, null]);
  assert.equal(calls, 2);
});

test('rates use contiguous observations only, with signed gap movement distinct from local progress', () => {
  const ok = (height, gap, peers = 2, chainId = 52401) => ({ status: 'ok', latencyMs: 20, chainId, peers, height, gap });
  const rows = [
    ok(100, 400), ok(125, 390), ok(160, 360), { status: 'timeout', latencyMs: 8000 },
    ok(300, 225), ok(5, 550), ok(6, null, 0), ok(10, 570), ok(10, 575), ok(900, 0, 3, 52402),
  ].map((row, i) => ({ ...row, elapsedMs: i * 10000 }));
  const r = report(rows);
  assert.deepEqual([r.successful, r.timeouts, r.successP95Ms, r.successMaxMs], [9, 1, 20, 20]);
  assert.deepEqual(r.segments, [
    { firstSample: 1, lastSample: 3, chainId: 52401, elapsedMs: 20000, heightGain: 60, netBlocksPerSecond: 3, gapChange: -40 },
    { firstSample: 8, lastSample: 9, chainId: 52401, elapsedMs: 10000, heightGain: 0, netBlocksPerSecond: 0, gapChange: 5 },
  ]);
});

test('invalid inputs are rejected before any connection', async () => {
  for (const samples of [1, 62, 2.5, '7']) await assert.rejects(observeSync({ samples }), RangeError);
  for (const port of [0, 65536, 1.5, '8545']) await assert.rejects(observeSync({ port }), RangeError);
});

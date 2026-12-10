// Limits of the public RPC: one request must not stop the node, and one caller must not take every EVM thread.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMethods } from '../src/rpc/methods.js';
import { RpcServer, limitKey } from '../src/rpc/server.js';

const header = (n) => ({ number: BigInt(n), baseFee: 10n ** 9n, gasUsed: 0n, gasLimit: 30_000_000n, timestamp: BigInt(n * 15), hash: () => new Uint8Array(32).fill(n % 256) });
const chain = {
  head: header(5000), network: { chainId: 52401n, name: 'mainnet' }, genesis: header(0), getHeaderByNumber: (n) => header(Number(n)),
  getBlockByNumber: (n) => ({ header: header(Number(n)), txs: [], hash: () => new Uint8Array(32).fill(Number(n) % 256) }),
  getReceipts: () => ({ receipts: [] }), now: () => 0,
};
const node = { chain, mempool: { bySender: new Map(), competing: () => [] }, network: null, work: null, version: 'test', vm: null };

test('eth_feeHistory: a long list of percentiles is refused instead of filling the memory', () => {
  const { methods } = createMethods(node);
  const t = Date.now();
  assert.throws(() => methods.eth_feeHistory(['0x400', 'latest', Array(50_000).fill(50)]), /at most 100 percentiles/);
  assert.ok(Date.now() - t < 1000, 'refused before any work');
  for (const bad of [[50, 10], [-1], [101], ['50'], [Number.NaN], 'x']) assert.throws(() => methods.eth_feeHistory(['0x2', 'latest', bad]), /percentile/, JSON.stringify(bad));
  const r = methods.eth_feeHistory(['0x400', 'latest', [10, 50, 90]]);
  assert.equal(r.reward.length, 1024);
  assert.equal(methods.eth_feeHistory(['0x100000', 'latest', []]).gasUsedRatio.length, 1024, 'at most 1024 blocks');
  assert.deepEqual(methods.eth_feeHistory(['0x0', 'latest', []]).reward, []);
});

test('heavy methods of one foreign caller run one at a time; other callers are not blocked by them', async () => {
  const server = new RpcServer(node, {});
  let running = 0;
  let peak = 0;
  const order = [];
  server.methods.eth_call = async ([tag]) => {
    running += 1; peak = Math.max(peak, running); order.push(tag);
    await new Promise((r) => setTimeout(r, 20));
    running -= 1;
    return tag;
  };
  const call = (ip, tag) => server.call({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [tag] }, { ip, local: false });
  const results = await Promise.all([call('198.51.100.1', 'a'), call('198.51.100.1', 'b'), call('198.51.100.1', 'c')]);
  assert.deepEqual(results.map((r) => r.result), ['a', 'b', 'c']);
  assert.equal(peak, 1, 'one caller never runs two at once');
  peak = 0;
  await Promise.all([call('198.51.100.1', 'd'), call('198.51.100.2', 'e')]);
  assert.equal(peak, 2, 'two callers run side by side');
  // A caller with a full queue gets an error, not an unbounded wait.
  const flood = await Promise.all(Array.from({ length: 40 }, (_, i) => call('2001:db8:1:2::7', String(i)).then((r) => r.error?.code ?? 0)));
  assert.ok(flood.filter((c) => c === -32005).length >= 7);
  assert.equal(server.heavy.size, 0, 'nothing is left behind');
  // Local callers (this computer, the app) are not queued.
  peak = 0;
  await Promise.all(['x', 'y'].map((t) => server.call({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [t] })));
  assert.equal(peak, 2);
});

test('the rate limit counts IPv6 callers by /64 and never resets everyone at once', () => {
  assert.equal(limitKey('2001:db8:1:2:aaaa::1'), limitKey('2001:db8:1:2:bbbb::2'));
  assert.notEqual(limitKey('2001:db8:1:2::1'), limitKey('2001:db8:1:3::1'));
  assert.equal(limitKey('::ffff:198.51.100.1'), '198.51.100.1');
  const server = new RpcServer(node, { rateLimit: 10 });
  const victim = { ip: '198.51.100.9', local: false };
  for (let i = 0; i < 10; i++) assert.ok(server._allow(victim));
  assert.equal(server._allow(victim), false);
  for (let i = 0; i < 50_010; i++) server._allow({ ip: `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`, local: false });
  assert.equal(server._allow(victim), false, 'many new addresses do not clear an exhausted limit');
});

test('the preflight of a page on the internet may read this node (Private Network Access), only when the browser asks', () => {
  const server = new RpcServer(node, {});
  const answer = (headers) => {
    const out = {};
    const res = { setHeader: (k, v) => { out[k.toLowerCase()] = v; }, writeHead: (code) => { out.status = code; }, end: () => {} };
    server._http({ method: 'OPTIONS', url: '/', headers }, res);
    return out;
  };
  const asked = answer({ 'access-control-request-private-network': 'true' });
  assert.equal(asked.status, 204);
  assert.equal(asked['access-control-allow-private-network'], 'true');
  assert.equal(answer({})['access-control-allow-private-network'], undefined);
});

test('coin supply as a plain number for trackers: total, circulating and maximum', async () => {
  const server = new RpcServer(node, {});
  server.methods.aether_stats = () => ({ supply: '90704500000000000000000', maxSupply: '64000000000000000000000000' });
  const get = (url) => new Promise((resolve) => {
    const out = { headers: {} };
    const res = { headersSent: false, setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; }, writeHead: (code, h = {}) => { out.status = code; Object.assign(out.headers, h); }, end: (body) => { out.body = body; resolve(out); } };
    server._http({ method: 'GET', url, headers: {}, socket: { remoteAddress: '198.51.100.9' } }, res);
  });
  assert.equal((await get('/api/supply/total')).body, '90704.5');
  assert.equal((await get('/api/supply/circulating')).body, '90704.5');
  const max = await get('/api/supply/max');
  assert.equal(max.body, '64000000');
  assert.match(max.headers['Content-Type'], /text\/plain/);
});

test('the same question at the same block is computed once; a new block, an error or "pending" asks again', async () => {
  let head = header(5000);
  const moving = { ...node, chain: { ...chain, get head() { return head; } } };
  const server = new RpcServer(moving, {});
  let runs = 0;
  server.methods.aether_richList = async ([n = 10] = []) => { runs += 1; await new Promise((r) => setTimeout(r, 10)); return { n, runs }; };
  const ask = (method, params = [], ip = '198.51.100.1') => server.call({ jsonrpc: '2.0', id: 7, method, params }, { ip, local: false });
  // Pages of different visitors that ask together share one computation.
  const together = await Promise.all([ask('aether_richList'), ask('aether_richList', [], '198.51.100.2'), ask('aether_richList', [], '2001:db8::1')]);
  assert.equal(runs, 1);
  assert.deepEqual(together.map((r) => [r.id, r.result.runs]), [[7, 1], [7, 1], [7, 1]]);
  assert.equal((await ask('quinvium_richList')).result.runs, 1, 'quinvium_ and aether_ are one method');
  assert.equal((await ask('aether_richList', [5])).result.runs, 2, 'other parameters are another question');
  head = header(5001);
  assert.equal((await ask('aether_richList')).result.runs, 3, 'a new block asks again');
  // An error is not kept.
  let fail = true;
  server.methods.eth_getBalance = async ([, tag]) => { runs += 1; if (fail) { fail = false; throw new Error('disk busy'); } return `0x${tag === 'pending' ? 1 : 2}`; };
  assert.equal((await ask('eth_getBalance', ['0x01', 'latest'])).error.message, 'disk busy');
  assert.equal((await ask('eth_getBalance', ['0x01', 'latest'])).result, '0x2');
  assert.equal((await ask('eth_getBalance', ['0x01', 'latest'])).result, '0x2');
  const before = runs;
  await ask('eth_getBalance', ['0x01', 'pending']);
  await ask('eth_getBalance', ['0x01', 'pending']);
  assert.equal(runs, before + 2, '"pending" depends on the mempool and is never kept');
  // Methods outside the list (the mempool, peers, mining) are never kept.
  server.methods.eth_gasPrice = () => { runs += 1; return '0x1'; };
  await ask('eth_gasPrice'); await ask('eth_gasPrice');
  assert.equal(runs, before + 4);
});

test('statistics with the mempool and the age of the newest block are kept a few seconds at most', async (t) => {
  const server = new RpcServer(node, {});
  let runs = 0;
  server.methods.aether_stats = () => { runs += 1; return { runs }; };
  const ask = () => server.call({ jsonrpc: '2.0', id: 1, method: 'aether_stats', params: [] }, { ip: '198.51.100.1', local: false });
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  await ask(); await ask();
  assert.equal(runs, 1);
  now += 4000;
  await ask();
  assert.equal(runs, 1, 'within 5 s the same answer');
  now += 2000;
  assert.equal((await ask()).result.runs, 2, 'then a fresh one, even at the same block');
});

test('a kept answer needs no turn among heavy requests, and a heavy request of a client that has gone is not computed', async () => {
  const server = new RpcServer(node, { trustProxy: true });
  let release;
  const gate = new Promise((r) => { release = r; });
  const ran = [];
  server.methods.eth_call = async ([tag]) => { ran.push(tag); if (tag === 'slow') await gate; return tag; };
  const caller = { ip: '198.51.100.3', local: false };
  assert.equal((await server.call({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: ['kept'] }, caller)).result, 'kept');
  // The caller's heavy queue is full ...
  const queued = Array.from({ length: 33 }, (_, i) => server.call({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [i ? `q${i}` : 'slow'] }, caller));
  assert.equal((await server.call({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: ['other'] }, caller)).error?.code, -32005);
  // ... yet the answer that is already there comes at once.
  assert.equal((await server.call({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: ['kept'] }, caller)).result, 'kept');
  release();
  await Promise.all(queued);
  assert.equal(server.heavy.size, 0);

  // Through HTTP: the proxy in front gives up while the request waits behind a slow one of the same visitor.
  const { EventEmitter } = await import('node:events');
  let open;
  const hold = new Promise((r) => { open = r; });
  ran.length = 0;
  server.methods.eth_call = async ([tag]) => { ran.push(tag); if (tag === 'first') await hold; return tag; };
  const post = (tag) => {
    const req = Object.assign(new EventEmitter(), { headers: { 'x-forwarded-for': '198.51.100.4' }, socket: { remoteAddress: '127.0.0.1' } });
    const res = Object.assign(new EventEmitter(), { writableEnded: false, writableFinished: false, out: null });
    res.done = new Promise((resolve) => {
      res.writeHead = (status) => { res.status = status; };
      res.end = (text) => { res.writableEnded = true; res.out = JSON.parse(text); resolve(); };
    });
    server._post(req, res);
    req.emit('data', Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [tag] })));
    req.emit('end');
    return res;
  };
  const first = post('first');
  const second = post('second');
  await new Promise((r) => setImmediate(r));
  second.emit('close');   // the connection closed before an answer
  open();
  await Promise.all([first.done, second.done]);
  assert.equal(first.out.result, 'first');
  assert.equal(second.out.error.message, 'the client has gone');
  assert.deepEqual(ran, ['first'], 'the abandoned request was never computed');
});

test('a request that waited too long behind the proxy is answered 503 without being computed', async () => {
  const { EventEmitter } = await import('node:events');
  const send = async (server, headers, remoteAddress = '127.0.0.1') => {
    const req = Object.assign(new EventEmitter(), { headers, socket: { remoteAddress } });
    const res = Object.assign(new EventEmitter(), { writableEnded: false, writableFinished: false });
    const done = new Promise((resolve) => {
      res.writeHead = (status) => { res.status = status; };
      res.end = (text) => { res.writableEnded = true; resolve({ status: res.status, body: JSON.parse(text) }); };
    });
    server._post(req, res);
    req.emit('data', Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'eth_chainId', params: [] })));
    req.emit('end');
    return done;
  };
  const behindProxy = new RpcServer(node, { trustProxy: true });
  let runs = 0;
  behindProxy.methods.eth_chainId = () => { runs += 1; return '0xccb1'; };
  const now = Date.now();
  const late = await send(behindProxy, { 'x-forwarded-for': '198.51.100.5', 'x-request-start': String(now - 20_000) });
  assert.equal(late.status, 503);
  assert.equal(late.body.error.code, -32005);
  assert.equal(runs, 0, 'not computed');
  assert.equal((await send(behindProxy, { 'x-forwarded-for': '198.51.100.5', 'x-request-start': String(now - 2_000) })).body.result, '0xccb1');
  // Not the proxy's header: in seconds or microseconds, from another address, or a node without --trust-proxy.
  for (const start of [String(Math.floor(now / 1000) - 60), String(now * 1000), 'soon']) {
    assert.equal((await send(behindProxy, { 'x-request-start': start })).status, 200, start);
  }
  assert.equal((await send(behindProxy, { 'x-request-start': String(now - 20_000) }, '198.51.100.6')).status, 200, 'only from this computer');
  const direct = new RpcServer(node, {});
  direct.methods.eth_chainId = () => '0xccb1';
  assert.equal((await send(direct, { 'x-request-start': String(now - 20_000) })).status, 200, 'only with --trust-proxy');
  assert.equal(runs, 5);
});

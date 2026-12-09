'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRpc, LOCAL, PUBLIC, isLocal } = require('../src/rpc.cjs');
const { createFakeNode } = require('./fake-node.cjs');

/** Nodes by address; a missing one does not answer, `broken` answers HTTP 500. */
function network(nodes) {
  const asked = [];
  async function fetch(url, init) {
    const body = JSON.parse(init.body);
    asked.push({ url, methods: [body].flat().map((r) => r.method) });
    const node = nodes[url];
    if (!node) throw new TypeError('fetch failed');
    if (node === 'broken') return { ok: false, status: 500, json: async () => ({}) };
    if (typeof node === 'function') return { ok: true, status: 200, json: async () => node(body) };
    return { ok: true, status: 200, json: async () => node.handle(body) };
  }
  return { fetch, asked, to: (url) => asked.filter((a) => a.url === url) };
}

function setup(nodes) {
  const net = network(nodes);
  let clock = 0;
  const rpc = createRpc({ fetch: net.fetch, now: () => clock });
  return { rpc, net, tick: (ms) => { clock += ms; } };
}

test('the node on this computer comes first', async () => {
  const local = createFakeNode({ head: 10 });
  const { rpc, net } = setup({ [LOCAL]: local, [PUBLIC[0]]: createFakeNode({ head: 10 }) });
  const r = await rpc.batch([{ method: 'eth_blockNumber' }]);
  assert.deepEqual(r, { results: ['0xa'], node: LOCAL, local: true });
  assert.equal(net.to(PUBLIC[0]).length, 0);
  assert.equal(await rpc.call('eth_chainId'), '0xccb1');
});

test('a node is checked once a minute: chain id and sync state', async () => {
  const local = createFakeNode();
  const { rpc, net, tick } = setup({ [LOCAL]: local });
  await rpc.call('eth_blockNumber');
  await rpc.call('eth_blockNumber');
  const checks = () => net.to(LOCAL).filter((a) => a.methods.includes('eth_chainId')).length;
  assert.equal(checks(), 1);
  tick(60_000);
  await rpc.call('eth_blockNumber');
  assert.equal(checks(), 2);
});

test('a node on another chain or still syncing is skipped', async () => {
  const other = createFakeNode({ chainId: 1 });
  const { rpc } = setup({ [LOCAL]: other, [PUBLIC[0]]: createFakeNode({ head: 7 }) });
  assert.deepEqual(await rpc.batch([{ method: 'eth_blockNumber' }]), { results: ['0x7'], node: PUBLIC[0], local: false });

  const syncing = createFakeNode();
  syncing.state.syncing = true;
  const second = setup({ [LOCAL]: syncing, [PUBLIC[0]]: createFakeNode({ head: 8 }) });
  assert.equal((await second.rpc.batch([{ method: 'eth_blockNumber' }])).node, PUBLIC[0]);
});

test('a node that does not answer is skipped for a while, then asked again', async () => {
  const nodes = { [PUBLIC[0]]: 'broken', [PUBLIC[1]]: createFakeNode({ head: 3 }) };
  const { rpc, net, tick } = setup(nodes);
  assert.equal((await rpc.batch([{ method: 'eth_blockNumber' }])).node, PUBLIC[1]);
  assert.equal(net.to(LOCAL).length, 1, 'no app on this computer');
  await rpc.call('eth_blockNumber');
  assert.equal(net.to(LOCAL).length, 1, 'the local node waits a minute');
  assert.equal(net.to(PUBLIC[0]).length, 1, 'the broken node waits 20 seconds');
  tick(20_000);
  await rpc.call('eth_blockNumber');
  assert.equal(net.to(PUBLIC[0]).length, 2);
  assert.equal(net.to(LOCAL).length, 1);
  // The Quinvium app starts on this computer: after a minute it is used again.
  nodes[LOCAL] = createFakeNode({ head: 3 });
  tick(40_000);
  assert.equal((await rpc.batch([{ method: 'eth_blockNumber' }])).node, LOCAL);
});

test('an error answer from a node is final and not asked elsewhere', async () => {
  const { rpc, net } = setup({ [LOCAL]: createFakeNode(), [PUBLIC[0]]: createFakeNode() });
  await assert.rejects(rpc.batch([{ method: 'eth_blockNumber' }, { method: 'no_such_method' }]), (e) => {
    assert.equal(e.rpcError.code, -32601);
    return true;
  });
  assert.equal(net.to(PUBLIC[0]).length, 0);
  // The node is still fine for the next request.
  assert.equal((await rpc.batch([{ method: 'eth_blockNumber' }])).node, LOCAL);
});

test('answers are matched by id, whatever order the node sends them in', async () => {
  const node = createFakeNode({ head: 42 });
  const reversed = (body) => {
    const out = node.handle(body);
    return Array.isArray(out) ? out.reverse() : out;
  };
  const { rpc } = setup({ [LOCAL]: reversed });
  const r = await rpc.batch([{ method: 'eth_blockNumber' }, { method: 'eth_chainId' }, { method: 'eth_getBalance', params: ['0x0000000000000000000000000000000000000001', 'latest'] }]);
  assert.deepEqual(r.results, ['0x2a', '0xccb1', '0x0']);
});

test('a node that leaves out an answer is not trusted for that request', async () => {
  const node = createFakeNode({ head: 5 });
  const partial = (body) => (body.length === 2 && body[0].method === 'eth_chainId' ? node.handle(body) : node.handle(body).slice(1));
  const { rpc } = setup({ [LOCAL]: partial, [PUBLIC[0]]: createFakeNode({ head: 5 }) });
  const r = await rpc.batch([{ method: 'eth_blockNumber' }, { method: 'eth_chainId' }]);
  assert.equal(r.node, PUBLIC[0]);
});

test('when no node answers, the last error is reported', async () => {
  const { rpc } = setup({});
  await assert.rejects(rpc.call('eth_blockNumber'), /fetch failed/);
  // Every node is resting now; the error says so instead of waiting.
  await assert.rejects(rpc.call('eth_blockNumber'), /No Quinvium node answers/);
});

test('local addresses', () => {
  assert.ok(isLocal('http://127.0.0.1:8545'));
  assert.ok(isLocal('http://localhost:8545/'));
  assert.ok(!isLocal('https://rpc.quinvium.com'));
  assert.ok(!isLocal('http://127.0.0.1.example.com:8545'));
});

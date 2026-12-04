import test from 'node:test';
import assert from 'node:assert/strict';
import { checkNode, compareVersions, createNodePool, versionOf } from '../src/core/nodes.js';
import { NETWORKS } from '../src/core/networks.js';
import { fakeNetwork, memoryStore } from './fake-chain.mjs';

const net = NETWORKS[52401];
const OWN = 'https://rpc.quinvium.com';
const A = 'https://maple-orbit-lines.trycloudflare.com';
const B = 'https://north-cedar-pixel.trycloudflare.com';
const C = 'https://tidal-ember-route.trycloudflare.com';
const KEY = 'nodes.community.52401';
let clock = 1_000_000;
const now = () => clock;

test('the network\'s own node is used while it answers', async () => {
  const f = fakeNetwork({ [OWN]: { height: 500 }, [A]: { height: 500 } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A] }), now });
  assert.equal(await pool.pick(), OWN);
  assert.equal(await pool.call('eth_blockNumber'), '0x1f4');
  const s = pool.status();
  assert.equal(s.current, OWN);
  assert.equal(s.used.kind, 'own');
  assert.equal(s.found, 2);
});

test('when the network\'s node is down, a community node takes over', async () => {
  const f = fakeNetwork({ [OWN]: { down: true }, [A]: { height: 500 }, [B]: { height: 500 } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A, B] }), now });
  const used = await pool.pick();
  assert.ok([A, B].includes(used));
  assert.equal(pool.status().report.find((r) => r.url === OWN).state, 'down');
});

test('with no node known, the lists published with the website are read', async () => {
  const f = fakeNetwork({ [OWN]: { down: true }, [C]: { height: 42 } }, { lists: { 'https://quinvium.com/nodes.json': { 52401: [C, 'http://1.2.3.4:8545', 'https://evil.example/path'], updated: 'x' } } });
  const store = memoryStore();
  const pool = createNodePool({ network: net, fetch: f.fetch, store, now });
  assert.equal(await pool.pick(), C);
  assert.deepEqual(await store.get(KEY, []), [C]);   // only plain https host names are remembered
});

test('a node of another chain or with another genesis block is skipped', async () => {
  const f = fakeNetwork({ [OWN]: { down: true }, [A]: { chainId: 1 }, [B]: { genesis: `0x${'11'.repeat(32)}` }, [C]: { height: 7 } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A, B, C] }), now });
  assert.equal(await pool.pick(), C);
  const states = Object.fromEntries(pool.status().report.map((r) => [r.url, r.state]));
  assert.equal(states[A], 'wrong-chain');
  assert.equal(states[B], 'wrong-genesis');
});

test('a node far behind the others is not used', async () => {
  const f = fakeNetwork({ [OWN]: { down: true }, [A]: { height: 100 }, [B]: { height: 96 } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [B, A] }), now });
  assert.equal(await pool.pick(), A);
  assert.equal(pool.status().report.find((r) => r.url === B).state, 'behind');
});

test('community nodes on another branch than the majority are skipped', async () => {
  const f = fakeNetwork({ [OWN]: { down: true }, [A]: { height: 100, branch: 'aa' }, [B]: { height: 100, branch: 'aa' }, [C]: { height: 100, branch: 'bb' } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [C, A, B] }), now });
  const used = await pool.pick();
  assert.notEqual(used, C);
  assert.equal(pool.status().report.find((r) => r.url === C).state, 'other-branch');
});

test('community nodes do not outvote the network\'s node', async () => {
  const f = fakeNetwork({ [OWN]: { height: 100, branch: 'aa' }, [A]: { height: 100, branch: 'bb' }, [B]: { height: 100, branch: 'bb' } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A, B] }), now });
  assert.equal(await pool.pick(), OWN);
});

test('a call moves to the next node once when the node in use stops answering', async () => {
  const nodes = { [OWN]: { height: 10 }, [A]: { height: 10 } };
  const f = fakeNetwork(nodes);
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A] }), now });
  assert.equal(await pool.pick(), OWN);
  nodes[OWN].down = true;
  assert.equal(await pool.call('eth_blockNumber'), '0xa');
  assert.equal(pool.status().current, A);
});

test('an error the node answered with is final: no other node is asked', async () => {
  const f = fakeNetwork({ [OWN]: { height: 10, handle: (m) => (m === 'eth_sendRawTransaction' ? new Error('nonce too low') : undefined) }, [A]: { height: 10 } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A] }), now });
  await assert.rejects(pool.call('eth_sendRawTransaction', ['0x00']), (e) => e.answered && /nonce too low/.test(e.message));
  assert.equal(f.calls.filter((c) => c.method === 'eth_sendRawTransaction').length, 1);
});

test('nodes are compared again after ten minutes, and new public nodes are learned', async () => {
  const f = fakeNetwork({ [OWN]: { height: 10, publicNodes: [{ url: B }, { url: 'https://1.2.3.4' }] }, [A]: { height: 10 }, [B]: { height: 10 } });
  const store = memoryStore({ [KEY]: [A] });
  const pool = createNodePool({ network: net, fetch: f.fetch, store, now });
  await pool.call('eth_blockNumber');
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(await store.get(KEY, []), [B, A]);
  const probes = () => f.calls.filter((c) => c.method === 'eth_chainId').length;
  const before = probes();
  await pool.call('eth_blockNumber');
  assert.equal(probes(), before);
  clock += 600_001;
  await pool.call('eth_blockNumber');
  assert.ok(probes() > before);
});

test('with a node of the user\'s own, only that node is used', async () => {
  const MINE = 'https://my-node.example.org:8545/rpc';
  const nodes = { [OWN]: { height: 10 }, [MINE]: { height: 9 } };
  const f = fakeNetwork(nodes);
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore(), custom: MINE, now });
  assert.equal(await pool.pick(), MINE);
  nodes[MINE].down = true;
  await assert.rejects(pool.call('eth_blockNumber'));
  assert.equal(f.calls.some((c) => c.url === OWN), false);
});

test('checking a node before it is saved', async () => {
  const f = fakeNetwork({ [A]: {}, [B]: { chainId: 52402 }, [C]: { genesis: '0x00' } });
  assert.equal(await checkNode(f.fetch, net, A), null);
  assert.equal(await checkNode(f.fetch, net, B), 'wrong-chain');
  assert.equal(await checkNode(f.fetch, net, C), 'wrong-genesis');
  assert.equal(await checkNode(f.fetch, net, 'https://nobody.example.com'), 'down');
  assert.equal(await checkNode(f.fetch, net, 'http://plain.example.com'), 'address');
});

test('a community node added by hand is checked first and then remembered', async () => {
  const f = fakeNetwork({ [OWN]: { height: 50 }, [A]: { height: 50 }, [B]: { genesis: `0x${'22'.repeat(32)}` } });
  const store = memoryStore();
  const pool = createNodePool({ network: net, fetch: f.fetch, store, now });
  assert.equal(await pool.add('http://maple-orbit-lines.trycloudflare.com'), 'address');
  assert.equal(await pool.add('https://1.2.3.4'), 'address');
  assert.equal(await pool.add(B), 'wrong-genesis');
  assert.equal(await pool.add(`${A.toUpperCase().replace('HTTPS', 'https')}/`), null);
  assert.deepEqual(await store.get(KEY, []), [A]);
  // The network's own node still comes first.
  assert.equal(pool.status().current, OWN);
  assert.equal(pool.status().report.find((r) => r.url === A).state, 'ok');
});

test('versions of the node software', () => {
  assert.equal(versionOf('quintium-node/2.17.0'), '2.17.0');
  assert.equal(versionOf('Geth/v1.14.0-stable/linux'), '1.14.0');
  assert.equal(versionOf('quintium-node'), null);
  assert.equal(versionOf(null), null);
  assert.ok(compareVersions('2.17.0', '2.16.2') > 0);
  assert.ok(compareVersions('2.9.0', '2.10.0') < 0);
  assert.equal(compareVersions('2.17.0', '2.17.0'), 0);
});

const LIST = 'https://quinvium.com/nodes.json';
const listed = (release) => ({ lists: { [LIST]: { 52401: [], release, updated: 'x' } } });

test('a community node with a newer release than the network\'s node is used', async () => {
  const f = fakeNetwork({ [OWN]: { height: 500, version: '2.16.2' }, [A]: { height: 500, version: '2.17.0' }, [B]: { height: 500, version: '2.16.2' } }, listed('2.17.0'));
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [B, A] }), now });
  assert.equal(await pool.pick(), A);
  const s = pool.status();
  assert.equal(s.used.version, '2.17.0');
  assert.equal(s.release, '2.17.0');
  assert.equal(s.report.find((r) => r.url === OWN).version, '2.16.2');
});

test('the network\'s node stays first when it runs the newest release too', async () => {
  const f = fakeNetwork({ [OWN]: { height: 500, version: '2.17.0' }, [A]: { height: 502, version: '2.17.0' } }, listed('2.17.0'));
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A] }), now });
  assert.equal(await pool.pick(), OWN);
});

test('a version above the newest release does not count', async () => {
  const f = fakeNetwork({ [OWN]: { height: 500, version: '2.16.2' }, [A]: { height: 500, version: '9.9.9' } }, listed('2.17.0'));
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A] }), now });
  assert.equal(await pool.pick(), OWN);
});

test('without a known newest release, the network\'s node stays first', async () => {
  const f = fakeNetwork({ [OWN]: { height: 500, version: '2.16.2' }, [A]: { height: 500, version: '2.17.0' } });
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A] }), now });
  assert.equal(await pool.pick(), OWN);
});

test('a newer community node must show the same blocks as the network\'s node and keep up with it', async () => {
  const nodes = { [OWN]: { height: 500, version: '2.16.2', branch: 'aa' }, [A]: { height: 500, version: '2.17.0', branch: 'bb' }, [B]: { height: 490, version: '2.17.0' } };
  const f = fakeNetwork(nodes, listed('2.17.0'));
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A, B] }), now });
  assert.equal(await pool.pick(), OWN);
  const states = Object.fromEntries(pool.status().report.map((r) => [r.url, r.state]));
  assert.equal(states[A], 'other-branch');
  assert.equal(states[B], 'behind');
});

test('with the network\'s node down, the community node with the newest release is used', async () => {
  const f = fakeNetwork({ [OWN]: { down: true }, [A]: { height: 500, version: '2.16.2' }, [B]: { height: 500, version: '2.17.0' }, [C]: { height: 500, version: '7.0.0' } }, listed('2.17.0'));
  const pool = createNodePool({ network: net, fetch: f.fetch, store: memoryStore({ [KEY]: [A, C, B] }), now });
  assert.equal(await pool.pick(), B);
});

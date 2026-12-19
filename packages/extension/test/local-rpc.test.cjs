// Inside the desktop app the wallet must use the app's own node: the app's CSP allows only 127.0.0.1,
// so a public RPC would always look unreachable ("Node https://rpc.quinvium.com is not reachable").
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');

const source = readFileSync(join(__dirname, '..', 'background.js'), 'utf8');

/** Loads background.js with a stub of the chrome API and returns the DEFAULT_NETWORKS it ends up with. */
function load(globals, stored = {}, fetchImpl = async () => { throw new Error('offline'); }) {
  const any = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : any), apply: () => any, construct: () => any });
  const storage = { get: async (k) => (typeof k === 'string' ? { [k]: stored[k] } : { ...stored }), set: async () => {}, remove: async () => {}, clear: async () => {} };
  const self = { ...globals };
  // The real bundled ethers, as the wallet gets it from importScripts.
  const bundle = vm.createContext({ globalThis: {}, self: {}, window: {} });
  vm.runInContext(readFileSync(join(__dirname, '..', 'ethers.umd.min.js'), 'utf8'), bundle);
  self.ethers = bundle.ethers ?? bundle.self.ethers ?? bundle.globalThis.ethers ?? bundle.window.ethers;
  const ctx = vm.createContext({
    self, globalThis: self, console, crypto: globalThis.crypto, TextEncoder, TextDecoder, URL, AbortSignal, setTimeout, clearTimeout, setInterval, clearInterval, fetch: fetchImpl,
    chrome: new Proxy({ storage: { local: storage, session: storage } }, { get: (t, k) => (k in t ? t[k] : any) }),
    importScripts: () => {}, AetherText: any,
  });
  vm.runInContext(`${source}\n;globalThis.__nets = DEFAULT_NETWORKS; globalThis.__networks = networks; globalThis.__rpc = rpc; globalThis.__public = PUBLIC_NODES;`, ctx);
  const get = (k) => self[k] ?? ctx[k];
  return { defaults: get('__nets'), networks: get('__networks'), rpc: get('__rpc'), publicNodes: get('__public') };
}

test('the Chrome extension keeps the public nodes', () => {
  const { defaults } = load({});
  assert.equal(defaults[52401].rpc, 'https://rpc.quinvium.com');
  assert.equal(defaults[52402].rpc, 'https://rpc1.quinvium.com');
});

test('inside the app the wallet uses the local node, also over an older stored copy', async () => {
  const local = { 52401: 'http://127.0.0.1:8545', 52402: 'http://127.0.0.1:8546' };
  const { defaults, networks } = load({ AETHER_LOCAL_RPC: local }, { networks: { 52401: { chainId: 52401, name: 'Quinvium', rpc: 'https://rpc.quinvium.com' } } });
  assert.equal(defaults[52401].rpc, local[52401]);
  assert.equal(defaults[52402].rpc, local[52402]);
  const all = await networks();
  assert.equal(all[52401].rpc, local[52401], 'a stored public RPC does not win inside the app');
});

test('the test app keeps its own testnet port', () => {
  const { defaults } = load({ AETHER_LOCAL_RPC: { 52401: 'http://127.0.0.1:8545', 52402: 'http://127.0.0.1:8546' }, AETHER_TEST_RPC: 'http://127.0.0.1:9999' });
  assert.equal(defaults[52402].rpc, 'http://127.0.0.1:9999');
});

// The P2P market locks USDT on BNB Chain from the same wallet. Inside the app the window's CSP blocked that node too,
// so "Lock USDT" always failed with "Node https://bsc-dataseed1.binance.org is not reachable" (issues 216 to 219,
// Windows 2.19.1), while the Explorer, which has its own page, still showed the USDT balance.
const html = readFileSync(join(__dirname, '..', '..', 'desktop', 'src', 'renderer', 'index.html'), 'utf8');
const connectSrc = /connect-src ([^;"]+)/.exec(html)[1].trim().split(/\s+/);
const allowed = (url) => connectSrc.includes(new URL(url).origin);
const BSC = { chainId: 56, name: 'BNB Chain', symbol: 'BNB' };

test('the app lets the wallet reach the BNB Chain nodes of the P2P market', () => {
  const pairs = JSON.parse(readFileSync(join(__dirname, '..', '..', 'explorer', 'public', 'deployments.json'), 'utf8'))[52401].p2pPairs;
  assert.ok(pairs.length);
  for (const p of pairs) assert.ok(allowed(p.rpc), `${p.rpc} (P2P ${p.symbol} on ${p.network}) is missing from connect-src`);
  const { publicNodes } = load({});
  for (const url of publicNodes[56]) assert.ok(allowed(url), `${url} is missing from connect-src`);
  assert.ok(!allowed('https://rpc.quinvium.com'), 'the Quinvium public node stays outside: the app uses its own node');
});

/** A fake network: url -> handler(method) giving a result, an Error for an error answer, or undefined when the host does not answer. */
const net = (servers, calls) => async (url, init) => {
  const { method } = JSON.parse(init.body);
  calls.push(url);
  const result = servers[url]?.(method);
  if (result === undefined) throw new TypeError('Failed to fetch');
  return { json: async () => (result instanceof Error ? { error: { code: 3, message: result.message } } : { result }) };
};

test('a public BNB Chain node that does not answer falls back to the next one', async () => {
  const calls = [];
  const { rpc } = load({ AETHER_LOCAL_RPC: { 52401: 'http://127.0.0.1:8545' } }, {}, net({ 'https://bsc-dataseed.bnbchain.org': () => '0x38' }, calls));
  assert.equal(await rpc('eth_chainId', [], { ...BSC, rpc: 'https://bsc-dataseed1.binance.org/' }), '0x38');
  assert.deepEqual(calls, ['https://bsc-dataseed1.binance.org/', 'https://bsc-dataseed.bnbchain.org']);
});

test('an error answer from the node is the answer: it does not go to another node', async () => {
  const calls = [];
  const { rpc } = load({}, {}, net({ 'https://bsc-dataseed1.binance.org': () => new Error('execution reverted') }, calls));
  await assert.rejects(rpc('eth_estimateGas', [{}], { ...BSC, rpc: 'https://bsc-dataseed1.binance.org' }), /execution reverted/);
  assert.deepEqual(calls, ['https://bsc-dataseed1.binance.org']);
});

test('a network added with its own node is never sent to the public ones', async () => {
  const calls = [];
  const { rpc } = load({}, {}, net({ 'https://bsc-dataseed.bnbchain.org': () => '0x38' }, calls));
  await assert.rejects(rpc('eth_chainId', [], { ...BSC, rpc: 'https://my-node.example' }), /my-node\.example is not reachable/);
  assert.deepEqual(calls, ['https://my-node.example']);
});

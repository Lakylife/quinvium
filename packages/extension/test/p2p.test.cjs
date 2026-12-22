// P2P in the wallet of Quinvium Browser: it reads the trades waiting for the account, and
// the addresses it uses are those of the Explorer's deployments.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');

const read = (...p) => readFileSync(join(__dirname, '..', ...p), 'utf8');
const source = `${read('background.js')}\n${read('p2p-wallet.js')}`;
const bundle = vm.createContext({ globalThis: {}, self: {}, window: {} });
vm.runInContext(read('ethers.umd.min.js'), bundle);
const ethers = bundle.ethers ?? bundle.self.ethers ?? bundle.globalThis.ethers ?? bundle.window.ethers;
const alerts = require('../p2p-alerts.js');
const deployments = JSON.parse(read('..', 'explorer', 'public', 'deployments.json'))['52401'];

const EXCHANGE = deployments.p2pExchange;
const PAIR = deployments.p2pPairs[0];
const ME = '0x1111111111111111111111111111111111111111';
const OTHER = '0x2222222222222222222222222222222222222222';
const NOW = Math.floor(Date.now() / 1000);
const E = (n) => ethers.parseEther(String(n));
const OFFER = 'tuple(address maker, bool makerSellsQU, bool open, uint64 expiresAt, uint256 remaining, uint256 minAmount, uint256 price, uint64 counterChainId, address counterToken, address makerCounterAddress)';
const TRADE = 'tuple(uint256 offerId, address taker, address takerCounterAddress, uint64 reservedAt, uint8 state, uint256 quAmount, uint256 counterAmount, bytes32 hashlock, bytes32 lockId, bytes32 counterLockId)';
const LOCK = 'tuple(address sender, address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, uint8 state)';
const ex = new ethers.Interface([
  `function getOffer(uint256 id) view returns (${OFFER})`,
  `function getTrade(uint256 id) view returns (${TRADE})`,
  'function userTrades(address user, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)',
  `function getLock(bytes32 id) view returns (${LOCK})`,
]);
const ZERO = `0x${'0'.repeat(64)}`;
const offer = (o) => [o.maker ?? OTHER, o.sells, o.open ?? true, o.expiresAt ?? NOW + 86400, o.remaining, o.min ?? 0n, o.price, o.chainId ?? 56, o.token ?? PAIR.token, o.maker ?? OTHER];

const TRADES = {
  // I took OTHER's offer to buy and so sell; the buyer has locked USDT: my turn to lock QU.
  7: [1, ME, ME, NOW - 600, 1, E(5), E('0.25'), '0x' + 'aa'.repeat(32), ZERO, '0x' + 'bb'.repeat(32)],
};

function quinvium(method, params) {
  if (method === 'eth_getBlockByNumber') return { timestamp: `0x${NOW.toString(16)}`, number: '0x10' };
  assert.equal(method, 'eth_call');
  const { to, data } = params[0];
  assert.equal(to.toLowerCase(), EXCHANGE.toLowerCase());
  const call = ex.parseTransaction({ data });
  const out = (v) => ex.encodeFunctionResult(call.name, v);
  switch (call.name) {
    case 'userTrades': return out([call.args[0].toLowerCase() === ME ? [7] : [], call.args[0].toLowerCase() === ME ? 1 : 0]);
    case 'getTrade': return out([TRADES[Number(call.args[0])]]);
    case 'getOffer': return out([offer({ maker: OTHER, sells: false, remaining: E(5), price: E('0.05') })]);
    default: throw new Error(call.name);
  }
}
function bnb(method, params) {
  if (method === 'eth_getBlockByNumber') return { timestamp: `0x${NOW.toString(16)}` };
  throw new Error(method);
}

function load(selected) {
  const any = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : any), apply: () => any, construct: () => any });
  const stored = {};
  const storage = { get: async (k) => (typeof k === 'string' ? { [k]: stored[k] } : { ...stored }), set: async (o) => Object.assign(stored, o), remove: async () => {}, clear: async () => {} };
  const self = { ethers, QuinviumP2PAlerts: alerts };
  const fetchImpl = async (url, init) => {
    const { method, params } = JSON.parse(init.body);
    const result = url.includes('quinvium') ? quinvium(method, params) : bnb(method, params);
    return { json: async () => ({ result }) };
  };
  const ctx = vm.createContext({
    self, globalThis: self, console, crypto: globalThis.crypto, TextEncoder, TextDecoder, URL, AbortSignal, setTimeout, clearTimeout, setInterval, clearInterval, fetch: fetchImpl,
    chrome: new Proxy({ storage: { local: storage, session: storage } }, { get: (t, k) => (k in t ? t[k] : any) }),
    importScripts: () => {}, AetherText: any,
  });
  vm.runInContext(`${source}\n;selectedAddress = async () => ${JSON.stringify(selected)};\nglobalThis.__commands = commands;`, ctx);
  return { commands: self.__commands, stored };
}

test('the wallet reads the trades waiting for the account, not the market', async () => {
  const { commands, stored } = load(ME);
  const d = JSON.parse(JSON.stringify(await commands.p2p()));   // as the window gets it, across chrome.runtime messages
  assert.equal(d.book ?? d.price, undefined);
  assert.equal(d.waiting.length, 1);
  assert.equal(d.waiting[0].kind, 'lockQu');
  assert.equal(d.waiting[0].act, true);
  assert.equal(d.waiting[0].qu, E(5).toString(), 'amounts reach the window as text');
  assert.equal(stored.p2pTurn, 1, 'the home screen and the badge count the trades on turn');
  assert.equal(d.explorer, 'https://explorer.quinvium.com');
});

test('without an account nothing waits', async () => {
  const { commands } = load(null);
  const d = JSON.parse(JSON.stringify(await commands.p2p()));
  assert.deepEqual(d.waiting, []);
});

test('the wallet uses the exchange and pair of the Explorer', () => {
  assert.match(source, new RegExp(`exchange: '${EXCHANGE}'`));
  assert.match(source, new RegExp(`token: '${PAIR.token}'`));
  assert.match(source, new RegExp(`swap: '${PAIR.swap}'`));
  assert.match(source, new RegExp(`chainId: ${PAIR.chainId}, network: '${PAIR.network}', symbol: '${PAIR.symbol}', decimals: ${PAIR.decimals}`));
});

test('the bell rules are the same file as the Explorer\'s', () => {
  assert.equal(read('p2p-alerts.js'), read('..', 'explorer', 'public', 'p2p-alerts.js'));
});

test('the Chrome extension has no P2P trading', () => {
  assert.doesNotMatch(read('background.js'), /commands\.p2p|P2PExchange|swap: '0x/);
  const release = readFileSync(join(__dirname, '..', '..', '..', 'scripts', 'release.sh'), 'utf8');
  const files = /Quinvium-Wallet-Chrome-\$VERSION\.zip"([^\n]*)/.exec(release)[1];
  assert.doesNotMatch(files, /p2p/);
  for (const f of ['chain-crypto.js', 'other-chains.js']) assert.ok(files.includes(` ${f} `), `${f} goes into the zip`);
});

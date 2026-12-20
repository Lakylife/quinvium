// The wallet's P2P page (Chrome extension and Quinvium Browser): it reads the order book, the price and the trades waiting
// for the account, and the addresses it uses are those of the Explorer's deployments.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');

const read = (...p) => readFileSync(join(__dirname, '..', ...p), 'utf8');
const source = read('background.js');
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
  'function openOfferCount() view returns (uint256)',
  `function openOffers(uint256 start, uint256 count) view returns (uint256[] ids, ${OFFER}[] list)`,
  `function getOffer(uint256 id) view returns (${OFFER})`,
  `function getTrade(uint256 id) view returns (${TRADE})`,
  'function userTrades(address user, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)',
  'function counterDepositOf(uint256 id) view returns (uint256)',
  `function getLock(bytes32 id) view returns (${LOCK})`,
  'event TradeFilled(uint256 indexed id, uint256 indexed offerId, uint64 counterChainId, address counterToken, uint256 quAmount, uint256 counterAmount)',
]);
const vault = new ethers.Interface([`function getLock(bytes32 id) view returns (${LOCK})`, 'function getDeposit(uint256 id) view returns (tuple(address owner, address token, uint256 amount, uint64 unlockAt))']);
const ZERO = `0x${'0'.repeat(64)}`;
const offer = (o) => [o.maker ?? OTHER, o.sells, o.open ?? true, o.expiresAt ?? NOW + 86400, o.remaining, o.min ?? 0n, o.price, o.chainId ?? 56, o.token ?? PAIR.token, o.maker ?? OTHER];

const OFFERS = [
  [1, offer({ sells: true, remaining: E(100), price: E('0.05') })],
  [2, offer({ sells: true, remaining: E(10), price: E('0.04') })],
  [3, offer({ sells: true, remaining: E(10), price: E('0.01'), expiresAt: NOW - 10 })],                       // expired
  [4, offer({ sells: true, remaining: E(10), price: E('0.01'), token: '0x' + '33'.repeat(20) })],             // another pair
  [5, offer({ sells: false, remaining: E(100), price: E('0.03') })],                                           // deposit of 1 USDT: 33.3 QU
  [6, offer({ sells: false, remaining: E(50), price: E('0.02') })],                                            // no deposit
];
const TRADES = {
  // I took OTHER's offer to buy and so sell; the buyer has locked USDT: my turn to lock QU.
  7: [1, ME, ME, NOW - 600, 1, E(5), E('0.25'), '0x' + 'aa'.repeat(32), ZERO, '0x' + 'bb'.repeat(32)],
};

function quinvium(method, params) {
  if (method === 'eth_getBlockByNumber') return { timestamp: `0x${NOW.toString(16)}`, number: '0x10' };
  if (method === 'aether_contractLogs') {
    const log = (id, qu, usdt, ago) => {
      const l = ex.encodeEventLog('TradeFilled', [id, 1, 56, PAIR.token, E(qu), E(usdt)]);
      return { ...l, timestamp: NOW - ago, number: 1000 - ago };
    };
    return { total: 3, items: [log(3, 10, '0.6', 60), log(2, 10, '0.5', 3600), log(1, 10, '0.4', 90000)] };
  }
  assert.equal(method, 'eth_call');
  const { to, data } = params[0];
  assert.equal(to.toLowerCase(), EXCHANGE.toLowerCase());
  const call = ex.parseTransaction({ data });
  const out = (v) => ex.encodeFunctionResult(call.name, v);
  switch (call.name) {
    case 'openOfferCount': return out([OFFERS.length]);
    case 'openOffers': return out([OFFERS.map((x) => x[0]), OFFERS.map((x) => x[1])]);
    case 'counterDepositOf': return out([Number(call.args[0]) === 5 ? 9 : 0]);
    case 'userTrades': return out([call.args[0].toLowerCase() === ME ? [7] : [], call.args[0].toLowerCase() === ME ? 1 : 0]);
    case 'getTrade': return out([TRADES[Number(call.args[0])]]);
    case 'getOffer': return out([offer({ maker: OTHER, sells: false, remaining: E(5), price: E('0.05') })]);
    default: throw new Error(call.name);
  }
}
function bnb(method, params) {
  if (method === 'eth_getBlockByNumber') return { timestamp: `0x${NOW.toString(16)}` };
  const { data } = params[0];
  const call = vault.parseTransaction({ data });
  if (call.name === 'getDeposit') return vault.encodeFunctionResult('getDeposit', [[OTHER, PAIR.token, E(1), NOW + 2 * 86400]]);
  throw new Error(call.name);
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

test('the wallet reads the open offers it can show, the price and the trades waiting for the account', async () => {
  const { commands, stored } = load(ME);
  const d = JSON.parse(JSON.stringify(await commands.p2p()));   // as the window gets it, across chrome.runtime messages
  assert.deepEqual(d.book.asks.map((o) => o.id), [2, 1], 'the cheapest offer to sell first; expired and other pairs left out');
  assert.deepEqual(d.book.bids.map((o) => o.id), [5], 'an offer to buy without a deposit is left out');
  assert.equal(ethers.formatEther(d.book.bids[0].remaining).slice(0, 7), '33.3333', 'an offer to buy shows only what its deposit pays for');
  assert.equal(d.price.last, E('0.06').toString(), 'the newest completed trade gives the price');
  assert.equal(d.price.trades, 2);
  assert.equal(d.price.volume, E('1.1').toString());
  assert.equal(Math.round(d.price.change * 100), 50, 'the change against the price 24 hours ago');
  assert.equal(d.waiting.length, 1);
  assert.equal(d.waiting[0].kind, 'lockQu');
  assert.equal(d.waiting[0].act, true);
  assert.equal(d.waiting[0].qu, E(5).toString(), 'amounts reach the window as text');
  assert.equal(stored.p2pTurn, 1, 'the home screen and the badge count the trades on turn');
  assert.equal(d.explorer, 'https://explorer.quinvium.com');
});

test('without an account the market still shows and nothing waits', async () => {
  const { commands } = load(null);
  const d = JSON.parse(JSON.stringify(await commands.p2p()));
  assert.deepEqual(d.waiting, []);
  assert.equal(d.book.asks.length, 2);
});

test('the wallet uses the exchange and pair of the Explorer', () => {
  assert.match(source, new RegExp(`exchange: '${EXCHANGE}'`));
  assert.match(source, new RegExp(`token: '${PAIR.token}'`));
  assert.match(source, new RegExp(`swap: '${PAIR.swap}'`));
  assert.match(source, new RegExp(`chainId: ${PAIR.chainId}, network: '${PAIR.network}', symbol: '${PAIR.symbol}', decimals: ${PAIR.decimals}`));
});

test('the bell rules are the same file as the Explorer\'s and go into the extension zip', () => {
  assert.equal(read('p2p-alerts.js'), read('..', 'explorer', 'public', 'p2p-alerts.js'));
  const release = readFileSync(join(__dirname, '..', '..', '..', 'scripts', 'release.sh'), 'utf8');
  assert.match(/Quinvium-Wallet-Chrome-\$VERSION\.zip"([^\n]*)/.exec(release)[1], /\bp2p-alerts\.js\b/);
});

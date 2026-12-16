import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface, ZeroHash, id } from 'ethers';
import { MAINNET } from '../src/core/networks.js';
import {
  EXCHANGE, LOCK, STATE, TRADE_FILLED, bookSides, costOf, counterProblem, marketOf, marketSummary, otherChain, priceOf,
  coverOffers, readBook, readFilled, readFunds, readMine, tradeStep,
} from '../src/core/p2p.js';

const E18 = 10n ** 18n;
const NOW = 1_800_000_000;
const HOUR = 3600;
const ME = '0x1111111111111111111111111111111111111111';
const OTHER = '0x2222222222222222222222222222222222222222';
const SELLER_BSC = '0x3333333333333333333333333333333333333333';
const BUYER_BSC = '0x4444444444444444444444444444444444444444';
const ELSEWHERE = '0x5555555555555555555555555555555555555555';
const H = (n) => `0x${n.toString(16).padStart(64, '0')}`;
const market = marketOf(MAINNET);
const { pair } = market;

const offer = (o = {}) => ({
  maker: OTHER, makerSellsQU: true, open: true, expiresAt: NOW + HOUR, remaining: 100n * E18, minAmount: 10n * E18,
  price: 5n * 10n ** 16n, counterChainId: 56, counterToken: pair.token, makerCounterAddress: SELLER_BSC, ...o,
});
const trade = (t = {}) => ({
  offerId: 1, taker: ME, takerCounterAddress: BUYER_BSC, reservedAt: NOW - 600, state: STATE.reserved, quAmount: 20n * E18,
  counterAmount: E18, hashlock: H(7), lockId: ZeroHash, counterLockId: ZeroHash, ...t,
});
const lock = (l = {}) => ({
  sender: ME, recipient: SELLER_BSC, token: pair.token, amount: E18, hashlock: H(7), timelock: NOW + 12 * HOUR, state: LOCK.open, ...l,
});

/** A node that answers the read calls of P2PExchange (and of AtomicSwap's getLock) from plain objects. */
function contracts({ offers = {}, trades = {}, locks = {}, userTrades = [], userOffers = [], logs = null } = {}) {
  const names = [];
  const call = async (method, params) => {
    if (method === 'aether_contractLogs') {
      names.push(method);
      return logs;
    }
    assert.equal(method, 'eth_call');
    const tx = EXCHANGE.parseTransaction({ data: params[0].data });
    names.push(tx.name);
    const out = (v) => EXCHANGE.encodeFunctionResult(tx.name, v);
    const a = tx.args;
    switch (tx.name) {
      case 'openOfferCount': return out([Object.keys(offers).length]);
      case 'openOffers': {
        const ids = Object.keys(offers).map(Number).slice(Number(a.start), Number(a.start) + Number(a.count));
        return out([ids, ids.map((i) => offers[i])]);
      }
      case 'getOffer': return out([offers[Number(a.id)]]);
      case 'getTrade': return out([trades[Number(a.id)]]);
      case 'getLock': return out([locks[a.id]]);
      case 'userTrades': return out([userTrades, userTrades.length]);
      case 'userOffers': return out([userOffers, userOffers.length]);
      default: throw new Error(`unexpected ${tx.name}`);
    }
  };
  call.names = names;
  return call;
}

const filledLog = ({ id: tradeId, qu, other, time, number, token = pair.token, chain = 56 }) => ({
  ...EXCHANGE.encodeEventLog('TradeFilled', [tradeId, tradeId + 100, chain, token, qu, other]),
  timestamp: time, number, hash: H(1000 + tradeId),
});

test('the market reads the deployed exchange on mainnet only', () => {
  assert.equal(TRADE_FILLED, id('TradeFilled(uint256,uint256,uint64,address,uint256,uint256)'));
  assert.equal(TRADE_FILLED, EXCHANGE.getEvent('TradeFilled').topicHash);
  assert.equal(market.pair.symbol, 'USDT');
  assert.equal(marketOf(52402), null);
});

test('prices are the other coin per 1 QU, costs round down as the contract does', () => {
  assert.equal(priceOf(100n * E18, 5n * E18), 5n * 10n ** 16n);
  assert.equal(priceOf(0n, 5n * E18), 0n);
  assert.equal(costOf(20n * E18, 5n * 10n ** 16n), E18);
  assert.equal(costOf(3n, 5n * 10n ** 16n), 0n);
});

test('the order book: open offers of the pair in pages, asks from the lowest price, bids from the highest', async () => {
  const offers = {};
  for (let i = 1; i <= 205; i++) offers[i] = offer({ price: 9n * E18, remaining: E18 });
  Object.assign(offers, {
    1: offer({ price: 6n * 10n ** 16n }),
    2: offer({ price: 5n * 10n ** 16n, remaining: 10n * E18 }),
    3: offer({ price: 5n * 10n ** 16n, remaining: 50n * E18 }),
    4: offer({ makerSellsQU: false, price: 4n * 10n ** 16n }),
    5: offer({ makerSellsQU: false, price: 45n * 10n ** 15n }),
    6: offer({ open: false }),
    7: offer({ expiresAt: NOW - 1 }),
    8: offer({ remaining: 0n }),
    9: offer({ counterToken: ELSEWHERE }),
    10: offer({ counterChainId: 1 }),
  });
  const call = contracts({ offers });
  const book = await readBook(call, market, NOW);
  // Mainnet's exchange holds the coins of its offers, so each buy offer's deposit is read as well.
  assert.deepEqual(call.names, ['openOfferCount', 'openOffers', 'openOffers', 'counterDepositOf', 'counterDepositOf']);
  assert.equal(book.length, 205 - 5);
  const { asks, bids } = bookSides(book);
  assert.deepEqual(asks.slice(0, 3).map((o) => o.id), [3, 2, 1]);
  assert.deepEqual(bids.map((o) => o.id), [5, 4]);
  assert.equal(asks[0].remaining, 50n * E18);
  assert.equal(asks[0].makerCounter.toLowerCase(), SELLER_BSC);
});

test('completed trades from the node\'s log index: the pair only, newest first', async () => {
  const logs = {
    total: 5,
    items: [
      filledLog({ id: 2, qu: 20n * E18, other: 8n * 10n ** 17n, time: NOW - 5000, number: 200 }),
      filledLog({ id: 3, qu: 10n * E18, other: 6n * 10n ** 17n, time: NOW - 100, number: 300 }),
      filledLog({ id: 1, qu: 10n * E18, other: 5n * 10n ** 17n, time: NOW - 90_000, number: 100 }),
      filledLog({ id: 4, qu: 10n * E18, other: E18, time: NOW - 50, number: 310, token: ELSEWHERE }),
      { topics: [H(1)], data: '0x', timestamp: NOW, number: 320, hash: H(9) },
    ],
  };
  const call = contracts({ logs });
  const filled = await readFilled(call, market);
  assert.deepEqual(filled.items.map((x) => x.id), [3, 2, 1]);
  assert.equal(filled.total, 5);
  assert.equal(filled.complete, true);
  assert.deepEqual(filled.items[0], {
    id: 3, offerId: 103, qu: 10n * E18, other: 6n * 10n ** 17n, price: 6n * 10n ** 16n, time: NOW - 100, number: 300, hash: H(1003),
  });

  const s = marketSummary(filled, bookSides([]), NOW);
  assert.equal(s.last, 6n * 10n ** 16n);
  assert.ok(Math.abs(s.change - 0.2) < 1e-12);
  assert.equal(s.high, 6n * 10n ** 16n);
  assert.equal(s.low, 4n * 10n ** 16n);
  assert.equal(s.volume, 14n * 10n ** 17n);
  assert.equal(s.trades, 2);
  assert.equal(s.partial, false);
  assert.equal(s.bestAsk, null);

  // All the trades read happened today and there are more: the volume is a lower bound.
  const busy = marketSummary({ items: filled.items.slice(0, 2), complete: false }, { asks: [{ price: 7n }], bids: [{ price: 3n }] }, NOW);
  assert.equal(busy.partial, true);
  assert.ok(Math.abs(busy.change - 0.5) < 1e-12);
  assert.deepEqual([busy.bestAsk, busy.bestBid], [7n, 3n]);

  const none = marketSummary({ items: [], complete: true }, undefined, NOW);
  assert.deepEqual([none.last, none.change, none.high, none.volume, none.partial], [null, null, null, 0n, false]);
});

test('BNB Chain is read from its public endpoints in turn; an answered error is final', async () => {
  const ok = (result) => ({ status: 200, json: async () => ({ jsonrpc: '2.0', id: 1, result }) });
  const seen = [];
  const read = otherChain(pair, async (url) => {
    seen.push(url);
    if (url === pair.rpc[0]) throw new Error('offline');
    return ok('0x38');
  });
  assert.equal(await read('eth_chainId'), '0x38');
  assert.deepEqual(seen, pair.rpc.slice(0, 2));

  const refused = [];
  const strict = otherChain(pair, async (url) => {
    refused.push(url);
    return { status: 200, json: async () => ({ jsonrpc: '2.0', id: 1, error: { code: 3, message: 'execution reverted' } }) };
  });
  await assert.rejects(strict('eth_call', []), /execution reverted/);
  assert.equal(refused.length, 1);

  await assert.rejects(otherChain(pair, async () => { throw new Error('offline'); })('eth_chainId'), (e) => e.down === true);
});

test('my trades and offers on the pair, with both locks', async () => {
  const offers = {
    1: offer(),
    2: offer({ makerSellsQU: false }),
    3: offer({ counterToken: ELSEWHERE }),
    4: offer({ maker: ME }),
    5: offer({ maker: ME, open: false }),
    6: offer({ maker: ME, counterToken: ELSEWHERE }),
  };
  const trades = {
    11: trade({ offerId: 1, counterLockId: H(9) }),
    12: trade({ offerId: 2, state: STATE.locked, lockId: H(5), counterLockId: H(6) }),
    13: trade({ offerId: 3 }),
  };
  const call = contracts({
    offers, trades, userTrades: [13, 12, 11], userOffers: [6, 5, 4],
    locks: { [H(5)]: lock({ sender: ME, recipient: OTHER, token: '0x0000000000000000000000000000000000000000', amount: 20n * E18, timelock: NOW + 6 * HOUR }) },
  });
  const remote = contracts({ locks: { [H(9)]: lock(), [H(6)]: lock({ recipient: BUYER_BSC }) } });

  const mine = await readMine(call, market, ME, { remote });
  assert.deepEqual(mine.trades.map((x) => [x.id, x.iSell]), [[12, true], [11, false]]);
  const [sold, bought] = mine.trades;
  assert.equal(sold.sellerCounter.toLowerCase(), BUYER_BSC);
  assert.equal(sold.lock.amount, 20n * E18);
  assert.equal(sold.lock.timelock, NOW + 6 * HOUR);
  assert.equal(sold.counter.recipient.toLowerCase(), BUYER_BSC);
  assert.equal(bought.sellerCounter.toLowerCase(), SELLER_BSC);
  assert.equal(bought.lock, null);
  assert.deepEqual([bought.counter.amount, bought.counter.state], [E18, LOCK.open]);
  assert.deepEqual(mine.offers.map((o) => o.id), [4]);
  // Every offer is read once, even when two trades or a trade and the list of offers need it.
  assert.equal(call.names.filter((n) => n === 'getOffer').length, 6);

  const offline = await readMine(call, market, ME, { remote: async () => { throw new Error('offline'); } });
  assert.deepEqual(offline.trades.map((x) => x.counter), [null, null]);
  const local = await readMine(call, market, ME);
  assert.deepEqual(local.trades.map((x) => x.counter), [null, null]);
});

test('the buyer\'s USDT lock is checked as the Explorer checks it before QU is locked', () => {
  const x = { other: E18, hashlock: H(7), sellerCounter: SELLER_BSC };
  const check = (c) => counterProblem({ ...x, counter: c }, pair, NOW);
  assert.equal(check(null), 'missing');
  assert.equal(check(lock({ state: LOCK.claimed })), 'missing');
  assert.equal(check(lock({ recipient: ELSEWHERE })), 'recipient');
  assert.equal(check(lock({ token: ELSEWHERE })), 'token');
  assert.equal(check(lock({ amount: E18 - 1n })), 'amount');
  assert.equal(check(lock({ hashlock: H(8) })), 'hash');
  assert.equal(check(lock({ timelock: NOW + 7 * HOUR })), 'time');
  assert.equal(check(lock()), null);
  assert.equal(check(lock({ amount: 2n * E18, timelock: NOW + 8 * HOUR })), null);
});

const base = {
  id: 1, offerId: 1, qu: 20n * E18, other: E18, reservedAt: NOW - 600, hashlock: H(7), lockId: ZeroHash, counterLockId: ZeroHash,
  sellerCounter: SELLER_BSC, lock: null, counter: null,
};
const step = (x) => tradeStep({ ...base, ...x }, pair, NOW);
const keys = (s) => [s.tone, ...s.parts.map((p) => p.key)];

test('where a sale stands and what the seller does next', () => {
  const seller = (x) => step({ iSell: true, state: STATE.reserved, ...x });
  assert.deepEqual(seller({ hashlock: ZeroHash }), { parts: [{ key: 'waitConfirm', time: NOW - 600 + 2 * HOUR }], tone: 'wait' });
  assert.deepEqual(seller({}), { parts: [{ key: 'waitOther', time: NOW - 600 + 2 * HOUR }], tone: 'wait' });
  // Once the buyer reports the USDT lock, the reservation lasts twice as long.
  assert.deepEqual(seller({ counterLockId: H(9) }), { parts: [{ key: 'checkOther', time: NOW - 600 + 4 * HOUR }], tone: 'act' });
  assert.deepEqual(seller({ counterLockId: H(9), counter: lock({ amount: 1n }) }), { parts: [{ key: 'badLock', why: 'amount' }], tone: 'bad' });
  assert.deepEqual(seller({ counterLockId: H(9), counter: lock() }), {
    parts: [{ key: 'lockQu', until: NOW + 12 * HOUR, time: NOW - 600 + 4 * HOUR }], tone: 'act',
  });
  assert.deepEqual(keys(seller({ reservedAt: NOW - 5 * HOUR, counterLockId: H(9), counter: lock() })), ['bad', 'expired']);

  const locked = { iSell: true, state: STATE.locked, counterLockId: H(9), counter: lock() };
  assert.deepEqual(step({ ...locked, lock: lock({ timelock: NOW + HOUR }) }), { parts: [{ key: 'waitClaim', time: NOW + HOUR }], tone: 'wait' });
  assert.deepEqual(keys(step({ ...locked, lock: lock({ timelock: NOW - 1 }) })), ['act', 'takeBackQu']);

  const filled = { iSell: true, state: STATE.filled, counterLockId: H(9) };
  assert.deepEqual(step({ ...filled, counter: lock() }), { parts: [{ key: 'claimOther', time: NOW + 12 * HOUR }], tone: 'act' });
  assert.deepEqual(keys(step({ ...filled, counter: lock({ timelock: NOW - 1 }) })), ['bad', 'lateOther']);
  assert.deepEqual(keys(step({ ...filled, counter: lock({ state: LOCK.claimed }) })), ['done', 'doneSell']);
  assert.deepEqual(keys(step({ ...filled, counter: null })), ['done', 'doneQu']);

  // The seller has no USDT of their own in the trade.
  assert.deepEqual(keys(step({ iSell: true, state: STATE.failed, counter: lock({ state: LOCK.refunded }) })), ['off', 'failedSeller']);
  assert.deepEqual(keys(step({ iSell: true, state: STATE.released })), ['off', 'released']);
});

test('where a purchase stands and what the buyer does next, with the buyer\'s own USDT', () => {
  const buyer = (x) => step({ iSell: false, state: STATE.reserved, ...x });
  assert.deepEqual(buyer({ hashlock: ZeroHash }), { parts: [{ key: 'confirm', time: NOW - 600 + 2 * HOUR }], tone: 'act' });
  assert.deepEqual(keys(buyer({ hashlock: ZeroHash, reservedAt: NOW - 3 * HOUR })), ['bad', 'expired']);
  assert.deepEqual(buyer({}), { parts: [{ key: 'lockOther', time: NOW - 600 + 2 * HOUR }], tone: 'act' });
  assert.deepEqual(buyer({ counterLockId: H(9), counter: lock() }), { parts: [{ key: 'waitSellerLock', time: NOW - 600 + 4 * HOUR }], tone: 'wait' });

  // The seller never locked: the USDT waits for its timelock, then goes back.
  const late = { reservedAt: NOW - 5 * HOUR, counterLockId: H(9) };
  assert.deepEqual(buyer({ ...late, counter: lock() }), { parts: [{ key: 'expired' }, { key: 'otherLocked', until: NOW + 12 * HOUR }], tone: 'bad' });
  assert.deepEqual(buyer({ ...late, counter: lock({ timelock: NOW - 1 }) }), { parts: [{ key: 'expired' }, { key: 'otherTakeBack', act: true }], tone: 'act' });
  assert.deepEqual(keys(buyer({ ...late, counter: lock({ state: LOCK.refunded }) })), ['bad', 'expired', 'otherBack']);
  assert.deepEqual(keys(buyer({ ...late, counter: null })), ['bad', 'expired']);

  const locked = { iSell: false, state: STATE.locked, counterLockId: H(9), counter: lock() };
  assert.deepEqual(step({ ...locked, lock: lock({ timelock: NOW + 6 * HOUR }) }), { parts: [{ key: 'claimQu', time: NOW + 6 * HOUR }], tone: 'act' });
  assert.deepEqual(keys(step({ ...locked, lock: lock({ timelock: NOW - 1 }) })), ['bad', 'lateQu', 'otherLocked']);

  assert.deepEqual(keys(step({ iSell: false, state: STATE.filled, counter: lock({ state: LOCK.claimed }) })), ['done', 'doneBuy']);
  assert.deepEqual(keys(step({ iSell: false, state: STATE.failed, counter: lock({ state: LOCK.refunded }) })), ['off', 'failedBuyer', 'otherBack']);
  assert.deepEqual(keys(step({ iSell: false, state: STATE.failed, counter: lock({ timelock: NOW - 1 }) })), ['act', 'failedBuyer', 'otherTakeBack']);
  assert.deepEqual(keys(step({ iSell: false, state: STATE.released })), ['off', 'released']);
});

test('signed steps of buyers without QU wait for this account as the seller', async () => {
  const { SIGNED } = await import('../src/core/p2p.js');
  const offers = { 1: offer({ maker: ME }), 4: offer({ maker: ME }) };
  // ME made the sell offer, so ME is the seller of trade 12.
  const trades = { 12: trade({ offerId: 1, taker: OTHER, state: STATE.locked, lockId: H(5), counterLockId: H(6) }) };
  const base = contracts({ offers, trades, userTrades: [12], userOffers: [4], locks: { [H(5)]: lock({ sender: ME, recipient: OTHER, token: '0x0000000000000000000000000000000000000000', amount: 20n * E18, timelock: NOW + 6 * HOUR }) } });
  const sig = `0x${'11'.repeat(65)}`;
  const signed = [
    { data: SIGNED.encodeFunctionData('claimFor', [H(5), H(8), 3n * E18 / 1000n, NOW + HOUR, sig]), deadline: NOW + HOUR },
    { data: SIGNED.encodeFunctionData('takeFor', [OTHER, 4n, 50n * E18, OTHER, H(9), E18 / 100n, NOW + HOUR, sig]), deadline: NOW + HOUR },
    { data: '0xdeadbeef', deadline: NOW + HOUR },
  ];
  const call = (method, params) => (method === 'quinvium_signedCalls' ? Promise.resolve(signed) : base(method, params));
  const mine = await readMine(call, market, ME);
  const [x] = mine.trades;
  assert.equal(x.signed.name, 'claimFor');
  assert.deepEqual(tradeStep(x, pair, NOW), { parts: [{ key: 'relayStep', fee: 3n * E18 / 1000n }], tone: 'act' });
  assert.deepEqual(mine.takes.map((t) => [t.offerId, t.qu, t.fee]), [[4, 50n * E18, E18 / 100n]]);
  // An older node does not know the method: nothing waits, nothing breaks.
  const old = await readMine(base, market, ME);
  assert.deepEqual(old.takes, []);
});

test('offers show only what the makers can pay for: oldest first, minimum respected', () => {
  const o = (id, x) => ({ id, maker: OTHER, sells: true, remaining: 100n * E18, minAmount: 0n, price: 5n * 10n ** 16n, ...x });
  const funds = new Map([
    [`q:${OTHER}`, 150n * E18 + 10n ** 16n],      // 150 QU after the lock fee
    [`c:${ME}`, 3n * E18],                         // 3 USDT: 60 QU at 0.05
  ]);
  const list = coverOffers([
    o(2, {}), o(1, {}), o(3, { minAmount: 10n * E18 }),
    o(4, { maker: ME, sells: false }), o(5, { maker: ME, sells: false, minAmount: 50n * E18 }),
    o(6, { maker: ELSEWHERE }),
  ], funds);
  const by = Object.fromEntries(list.map((x) => [x.id, x]));
  assert.equal(by[1].remaining, 100n * E18);
  assert.equal(by[1].offered, 100n * E18);
  assert.equal(by[2].remaining, 50n * E18);
  assert.equal(by[2].offered, 100n * E18);
  assert.equal(by[3], undefined, 'nothing left for the third offer');
  assert.equal(by[4].remaining, 60n * E18);
  assert.equal(by[5], undefined, 'no USDT left and 0 is below the minimum');
  assert.equal(by[6].remaining, 100n * E18, 'unknown balance leaves the offer as it is');
});

test('an offer covered only below its minimum is left out', () => {
  const list = coverOffers([{ id: 1, maker: OTHER, sells: true, remaining: 100n * E18, minAmount: 20n * E18, price: 1n }],
    new Map([[`q:${OTHER}`, 10n * E18]]));
  assert.deepEqual(list, []);
});

test('funds of makers: QU from Quinvium, USDT from BNB Chain, one read per maker and side', async () => {
  const seen = [];
  const call = async (m, p) => { seen.push(['q', m, p[0]]); return '0x' + (7n * E18).toString(16); };
  const remote = async (m, p) => { seen.push(['c', m, p[0].to]); return '0x' + (2n * E18).toString(16).padStart(64, '0'); };
  const offers = [
    { id: 1, maker: OTHER, sells: true }, { id: 2, maker: OTHER, sells: true }, { id: 3, maker: ME, sells: false },
  ];
  const funds = await readFunds(call, remote, pair, offers);
  assert.equal(funds.get(`q:${OTHER}`), 7n * E18);
  assert.equal(funds.get(`c:${ME}`), 2n * E18);
  assert.equal(seen.length, 2);
  assert.equal(seen[1][2], pair.token);
});

test('on an exchange that holds the coins, sales need no check and purchases are covered by their P2PVault deposit', async () => {
  const VAULT = new Interface(['function getDeposit(uint256 id) view returns (tuple(address owner, address token, uint256 amount, uint64 unlockAt))']);
  const deposits = {
    1: [SELLER_BSC, pair.token, 2n * E18, NOW + 10 * HOUR],      // covers 40 QU at 0.05
    2: [ELSEWHERE, pair.token, 100n * E18, NOW + 10 * HOUR],     // someone else's deposit
    3: [BUYER_BSC, pair.token, 100n * E18, NOW + HOUR / 2],      // unlocks before the offer expires
  };
  const remote = async (method, [tx]) => {
    const id = Number(VAULT.decodeFunctionData('getDeposit', tx.data)[0]);
    assert.equal(tx.to, pair.swap);
    return VAULT.encodeFunctionResult('getDeposit', [deposits[id]]);
  };
  const o = (id, x) => ({ id, maker: OTHER, sells: false, remaining: 100n * E18, minAmount: 0n, price: 5n * 10n ** 16n, expiresAt: NOW + HOUR, makerCounter: SELLER_BSC, ...x });
  const offers = [
    o(1, { sells: true, deposit: 0n }),
    o(2, { deposit: 1n }),
    o(3, { deposit: 2n }),
    o(4, { deposit: 3n, makerCounter: BUYER_BSC }),
    o(5, { deposit: 0n }),
  ];
  const funds = await readFunds(async () => assert.fail('no QU balance is read'), remote, pair, offers);
  const by = Object.fromEntries(coverOffers(offers, funds).map((x) => [x.id, x]));
  assert.equal(by[1].remaining, 100n * E18, 'a sale holds its QU');
  assert.equal(by[2].remaining, 40n * E18);
  assert.equal(by[3], undefined, 'a deposit of another address pays for nothing');
  assert.equal(by[4], undefined, 'a deposit that unlocks before the offer expires pays for nothing');
  assert.equal(by[5], undefined, 'a purchase with no deposit');
});

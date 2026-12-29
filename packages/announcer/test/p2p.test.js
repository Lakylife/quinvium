// The P2P market feed: new offers and completed trades go only into the linked P2P topic, with their own budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OFFER_POSTED, P2P_EVERY, P2P_PER_DAY, TRADE_FILLED, batchP2P, detectP2P, parseLog, readP2P, realSale4, realTrade } from '../src/p2p.js';
import { PRIORITY, TOPIC, TOPIC_KEYS } from '../src/events.js';
import { telegramMessage } from '../src/format.js';

const CHAT = '-1005888614238';
const dir = mkdtempSync(join(tmpdir(), 'p2p-'));
const GATE = join(dir, 'gatekeeper.json');
Object.assign(process.env, { COMMUNITY_CHAT_ID: CHAT, GATEKEEPER_STATE: GATE, ANNOUNCER_STATE: join(dir, 'state.json') });
delete process.env.TELEGRAM_ANNOUNCE_TO;
delete process.env.COMMUNITY_TOPICS;
const { telegramFor } = await import('../src/main.js');

const USDT = '0x55d398326f99059ff775485246999027b3197955';
const FAKE = '0x1111111111111111111111111111111111111111';
const MAKER = '0x12345678901234567890123456789012345678ab';
const QU = 10n ** 18n;
const w = (v) => BigInt(v).toString(16).padStart(64, '0');
const offerLog = ({ id, sells = true, qu = 1250n * QU, price = 5n * 10n ** 16n, chain = 56, token = USDT, expires = 1_765_324_800 }) => ({
  number: 100 + id, timestamp: 1_765_000_000, hash: `0x${w(id)}`,
  topics: [OFFER_POSTED, `0x${w(id)}`, `0x${w(BigInt(MAKER))}`],
  data: `0x${w(sells ? 1 : 0)}${w(qu)}${w(price)}${w(chain)}${w(BigInt(token))}${w(expires)}`,
});
const tradeLog = ({ id, offerId = 1, qu = 500n * QU, other = 25n * QU, token = USDT }) => ({
  number: 200 + id, timestamp: 1_765_000_000, hash: `0x${w(1000 + id)}`,
  topics: [TRADE_FILLED, `0x${w(id)}`, `0x${w(offerId)}`],
  data: `0x${w(56)}${w(BigInt(token))}${w(qu)}${w(other)}`,
});
const EXCHANGE = '0x732697d57e420d1e5d19caa4650b8a6a95504e60';
const market = (offers, trades, exchange = EXCHANGE) => ({ exchange, offers: { total: offers.length, items: [...offers].reverse() }, trades: { total: trades.length, items: [...trades].reverse() } });

test('logs are read into offers and trades; another chain or a token that only looks like USDT is ignored', () => {
  const o = parseLog(offerLog({ id: 7 }));
  assert.equal(o.kind, 'p2p-offer');
  assert.equal(o.id, 7);
  assert.equal(o.maker, MAKER);
  assert.equal(o.sells, true);
  assert.equal(o.qu, (1250n * QU).toString());
  assert.equal(o.symbol, 'USDT');
  assert.equal(parseLog(offerLog({ id: 8, token: FAKE })), null, 'a fake USDT is never advertised');
  assert.equal(parseLog(offerLog({ id: 9, chain: 1 })), null);
  const t = parseLog(tradeLog({ id: 3, offerId: 7 }));
  assert.deepEqual([t.kind, t.id, t.offerId], ['p2p-trade', 3, 7]);
  assert.equal(parseLog(tradeLog({ id: 4, token: FAKE })), null);
});

test('the first round remembers the history; later only new offers and trades, oldest first', () => {
  const first = detectP2P({}, market([offerLog({ id: 1 })], [tradeLog({ id: 1 })]));
  assert.deepEqual(first.events, []);
  assert.deepEqual(first.state.p2p, { exchange: EXCHANGE, offers: 1, trades: 1 });
  const r = detectP2P(first.state, market([offerLog({ id: 1 }), offerLog({ id: 2, sells: false }), offerLog({ id: 3, token: FAKE })], [tradeLog({ id: 1 }), tradeLog({ id: 2 })]));
  assert.deepEqual(r.events.map((e) => e.key), ['p2p-offer:2', 'p2p-trade:2']);
  assert.deepEqual(r.state.p2p, { exchange: EXCHANGE, offers: 3, trades: 2 });
  assert.deepEqual(detectP2P(r.state, null).events, [], 'a node without the logs changes nothing');
  assert.deepEqual(detectP2P(r.state, market([offerLog({ id: 1 }), offerLog({ id: 2 }), offerLog({ id: 3 })], [tradeLog({ id: 1 }), tradeLog({ id: 2 })])).events, []);
});

test('a new exchange starts its own counts, so the old exchange\'s higher counts do not hide its offers', () => {
  // 16 Dec 2026: the bot remembered 9 offers of the old exchange, the new one had 3, and nothing was posted.
  const old = { p2p: { offers: 9, trades: 4 } };   // state written before the counts named their exchange
  const first = detectP2P(old, market([offerLog({ id: 1 }), offerLog({ id: 2 }), offerLog({ id: 3 })], []));
  assert.deepEqual(first.events, [], 'the switch only remembers the new counts, like a first round');
  assert.deepEqual(first.state.p2p, { exchange: EXCHANGE, offers: 3, trades: 0 });
  const r = detectP2P(first.state, market([offerLog({ id: 1 }), offerLog({ id: 2 }), offerLog({ id: 3 }), offerLog({ id: 4 })], [tradeLog({ id: 1 })]));
  assert.deepEqual(r.events.map((e) => e.key), ['p2p-offer:4', 'p2p-trade:1']);
  const other = detectP2P(r.state, market([offerLog({ id: 1 })], [], '0x1a10198c5306941d6ae1d7cc976e5c4645c753e6'));
  assert.deepEqual(other.events, []);
  assert.equal(other.state.p2p.offers, 1);
});

test('readP2P asks the node for both kinds of logs and gives null when the node does not know them', async () => {
  const calls = [];
  const rpc = async (method, params) => { calls.push([method, params[1]]); return { total: 0, items: [] }; };
  assert.deepEqual(await readP2P(rpc, '0xABC'), { exchange: '0xabc', offers: { total: 0, items: [] }, trades: { total: 0, items: [] } });
  assert.deepEqual(calls, [['aether_contractLogs', OFFER_POSTED], ['aether_contractLogs', TRADE_FILLED]]);
  assert.equal(await readP2P(async () => null), null);
});

const queued = (key, kind, data, at) => ({ key, kind, data, channels: ['telegram'], at, done: [] });

test('the first event goes out at once, the next ones within 15 minutes go out as one message', () => {
  const T = 1_765_000_000;
  const offer = parseLog(offerLog({ id: 1 }));
  const s = { queue: [queued('p2p-offer:1', 'p2p-offer', offer, T)] };
  batchP2P(s, T);
  assert.equal(s.queue[0].due, true, 'alone it goes as itself');
  s.queue[0].done.push('telegram');
  s.queue = [queued('p2p-offer:2', 'p2p-offer', parseLog(offerLog({ id: 2, sells: false })), T + 60), queued('p2p-trade:1', 'p2p-trade', parseLog(tradeLog({ id: 1 })), T + 120)];
  batchP2P(s, T + 120);
  assert.ok(s.queue.every((q) => !q.due), 'waits for the 15 minutes');
  batchP2P(s, T + P2P_EVERY);
  assert.equal(s.queue.length, 1);
  assert.equal(s.queue[0].kind, 'p2p-digest');
  assert.equal(s.queue[0].due, true);
  assert.equal(s.queue[0].data.items.length, 2);
  assert.ok(s.sent['p2p-offer:2'] && s.sent['p2p-trade:1']);
  const text = telegramMessage(s.queue[0]).text;
  assert.match(text, /P2P market update/);
  assert.doesNotMatch(text, /https?:|undefined/);
  assert.match(text, /🔵 Buy 1,250 QU @ 0\.05 USDT/);
  assert.match(text, /🤝 Traded 500 QU @ 0\.05 USDT/);
  assert.match(text, /never send coins to anyone directly/);
});

test('at most P2P_PER_DAY messages a day; the rest waits for the next day', () => {
  const T = Date.UTC(2026, 11, 3, 10) / 1000;
  const s = { queue: [], p2pDay: { day: '2026-12-03', n: P2P_PER_DAY } };
  s.queue.push(queued('p2p-offer:5', 'p2p-offer', parseLog(offerLog({ id: 5 })), T));
  batchP2P(s, T);
  assert.ok(!s.queue[0].due);
  batchP2P(s, T + 86400);
  assert.equal(s.queue[0].due, true);
  assert.deepEqual(s.p2pDay, { day: '2026-12-04', n: 1 });
});

test('texts: a sell offer, a buy offer and a completed trade, in English with the amounts', () => {
  const sell = telegramMessage({ kind: 'p2p-offer', data: parseLog(offerLog({ id: 4 })) }).text;
  assert.match(sell, /🟢 <b>Sell offer: 1,250 QU<\/b>/);
  assert.match(sell, /selling 1,250 QU at 0\.05 USDT per QU \(62\.5 USDT in total\), paid in USDT on BNB Chain/);
  assert.match(sell, /Offer #4 by 0x1234…78ab, open until 10 Dec 2025/);
  assert.doesNotMatch(sell, /https?:|quinvium\.com/, 'an offer carries no web link');
  assert.match(sell, /Trade in the Quinvium app/);
  assert.equal(telegramMessage({ kind: 'p2p-offer', data: parseLog(offerLog({ id: 4 })) }).link, undefined, 'and no link preview');
  assert.match(sell, /#Quinvium #P2P/);
  const buy = telegramMessage({ kind: 'p2p-offer', data: parseLog(offerLog({ id: 5, sells: false, qu: 100n * QU, price: 123456n * 10n ** 12n })) }).text;
  assert.match(buy, /🔵 <b>Buy offer: 100 QU<\/b>/);
  assert.match(buy, /wants to buy 100 QU at 0\.123456 USDT per QU \(12\.35 USDT in total\)/);
  const trade = telegramMessage({ kind: 'p2p-trade', data: parseLog(tradeLog({ id: 6 })) });
  assert.match(trade.text, /🤝 <b>P2P trade completed<\/b>/);
  assert.match(trade.text, /500 QU changed hands for 25 USDT \(0\.05 USDT per QU\) on BNB Chain/);
  assert.equal(trade.link, `https://explorer.quinvium.com/tx/0x${w(1006)}`);
});

test('P2P posts go only to the linked P2P topic, never to General chat', () => {
  assert.ok(TOPIC_KEYS.includes('p2p'));
  for (const k of ['p2p-offer', 'p2p-trade', 'p2p-digest']) { assert.equal(TOPIC[k], 'p2p'); assert.ok(k in PRIORITY); }
  const q = { kind: 'p2p-offer', data: parseLog(offerLog({ id: 1 })) };
  writeFileSync(GATE, JSON.stringify({ offset: 1, topics: { announcements: 11 } }));
  assert.equal(telegramFor(q), null, 'no topic linked: not posted at all');
  writeFileSync(GATE, JSON.stringify({ offset: 1, topics: { announcements: 11, p2p: 44 } }));
  assert.equal(telegramFor(q).thread, 44);
});

test('a completed trade is posted only when the buyer really locked the other coin for the seller (audit Q-1)', async () => {
  const SELLER_THERE = '0x00000000000000000000000000000000000000c1';
  const LOCK = `0x${'ab'.repeat(32)}`;
  const HASH = 0x1234n;
  const trade = parseLog(tradeLog({ id: 5, offerId: 2 }));
  // getTrade: offerId, taker, takerCounterAddress, reservedAt, state, quAmount, counterAmount, hashlock, lockId, counterLockId
  const tradeData = (lock) => `0x${w(2)}${w(0)}${w(0xb0)}${w(0)}${w(3)}${w(500n * QU)}${w(25n * QU)}${w(HASH)}${w(0)}${lock.slice(2)}`;
  // getOffer: maker, makerSellsQU, open, expiresAt, remaining, minAmount, price, counterChainId, counterToken, makerCounterAddress
  const offerData = `0x${w(BigInt(MAKER))}${w(1)}${w(1)}${w(0)}${w(0)}${w(0)}${w(0)}${w(56)}${w(BigInt(USDT))}${w(BigInt(SELLER_THERE))}`;
  // getLock: sender, recipient, token, amount, hashlock, timelock, state
  const lockData = ({ to = SELLER_THERE, amount = 25n * QU, hash = HASH, state = 2 } = {}) => `0x${w(0xb0)}${w(BigInt(to))}${w(BigInt(USDT))}${w(amount)}${w(hash)}${w(0)}${w(state)}`;
  const check = (lock, l, remoteDown = false) => realTrade(
    async (m, [{ data }]) => (data.startsWith('0x2db25e05') ? tradeData(lock) : offerData),
    async () => { if (remoteDown) throw new Error('down'); return l; },
    EXCHANGE, trade,
  );
  assert.equal(await check(LOCK, lockData()), true, 'claimed by the seller');
  assert.equal(await check(LOCK, lockData({ state: 1 })), true, 'still running: the seller claims after the buyer');
  assert.equal(await check(`0x${'0'.repeat(64)}`, lockData()), false, 'no lock reported: a trade with oneself');
  assert.equal(await check(LOCK, lockData({ state: 0 })), false, 'the reported lock does not exist');
  assert.equal(await check(LOCK, lockData({ state: 3 })), false, 'refunded');
  assert.equal(await check(LOCK, lockData({ to: FAKE })), false, 'paid to someone else');
  assert.equal(await check(LOCK, lockData({ amount: QU })), false, 'less than the trade');
  assert.equal(await check(LOCK, lockData({ hash: 1n })), false, 'another secret');
  assert.equal(await check(LOCK, lockData(), true), null, 'the other chain does not answer: unknown, posted as before');
});

test('local v4 counts only a Filled sell offer with the exact two claims', async () => {
  const exchange = '0x' + 'a1'.repeat(20);
  const pair = { chainId: 52415, swap: '0x' + 'b2'.repeat(20), token: '0x' + 'c3'.repeat(20) };
  const trade = { id: 8, offerId: 3, qu: 100n * QU, other: 5n * QU };
  const taken = 1_800_000_000;
  const until = taken + 14400;
  const [buyer, sender, recipient, hash, lockId, counterId] = [11, 12, 13, 14, 15, 16];
  const payment = [sender, recipient, pair.token, trade.other, hash, until, 2];
  const encode = (fields) => '0x' + fields.map(w).join('');
  const check = ({ status = 3, sells = 1, local = 2, swap = pair.swap, expected = counterId, when = until,
    paid = encode(payment), chain = pair.chainId, event = trade } = {}) => {
    const calls = new Map([
      ['0x2db25e05' + w(trade.id), [trade.offerId, buyer, sender, taken, status, trade.qu, trade.other, hash, lockId, counterId]],
      ['0x4579268a' + w(trade.offerId), [MAKER, sells, 0, 0, 0, 0, QU / 20n, pair.chainId, pair.token, recipient]],
      ['0x4ed904c8' + w(trade.id), [when]],
      ['0xe73634f9' + w(pair.chainId), [swap]],
      ['0xaf6a500d' + w(trade.id) + w(when), [expected]],
      ['0xd6f27b58' + w(lockId), [exchange, buyer, 0, trade.qu, hash, taken + 28800, local]],
    ]);
    return realSale4(async (method, params) => {
      if (method === 'eth_chainId') return 52414;
      assert.equal(params[0].to, exchange);
      return encode(calls.get(params[0].data));
    }, async (p, method, params) => {
      if (method === 'eth_chainId') return chain;
      assert.equal(params[0].to, p.swap);
      assert.equal(params[0].data, '0xd6f27b58' + w(counterId));
      if (paid === null) throw new Error('offline');
      return paid;
    }, exchange, event, pair);
  };
  assert.equal(await check(), true);
  for (const mismatch of [{ status: 2 }, { sells: 0 }, { local: 1 }, { swap: FAKE }, { expected: 17 },
    { when: until - 1 }, { when: taken + 18001 }, { chain: 56 }, { paid: null }, { paid: '0x' },
    { paid: encode(payment).slice(0, -1) }, { event: { ...trade, other: QU } }]) {
    assert.equal(await check(mismatch), false);
  }
  for (const [i, value] of [[0, 99], [1, 99], [2, FAKE], [3, trade.other + 1n], [3, trade.other - 1n], [4, 99],
    [5, until + 1], [6, 0], [6, 1], [6, 3]]) {
    assert.equal(await check({ paid: encode(payment.with(i, value)) }), false, `payment word ${i} must match`);
  }
});

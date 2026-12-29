// Trading from the phone: the buyer's secret, signing and sending, and the checks before every step that locks coins or
// reveals the secret (the same as the Quinvium Explorer's).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Transaction, Wallet, ZeroHash, sha256 } from 'ethers';
import { MAINNET } from '../src/core/networks.js';
import { EXCHANGE, LOCK, STATE, marketOf, readMine, sellerHistory, stepAction, tradeStep, waiting } from '../src/core/p2p.js';
import { FEE_RESERVE, REMOTE, StepError, WRITE, checkBuyerPrompt, maxBuy, maxSell, trader } from '../src/core/p2p-actions.js';
import { deriveSecret, findSecret, freshSecret, hashOf } from '../src/core/p2p-secret.js';
import { LowFunds, sendCall, waitReceipt } from '../src/core/p2p-tx.js';
import { seededBytes } from './fake-chain.mjs';

const E18 = 10n ** 18n;
const NOW = 1_800_000_000;
const HOUR = 3600;
const KEY = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
const ME = new Wallet(KEY).address;
const OTHER = '0x2222222222222222222222222222222222222222';
const SELLER_BSC = '0x3333333333333333333333333333333333333333';
const market = marketOf(MAINNET);
const { pair, exchange } = market;
const H = (n) => `0x${n.toString(16).padStart(64, '0')}`;
const hex = (v) => `0x${BigInt(v).toString(16)}`;

const offer = (o = {}) => ({
  maker: OTHER, makerSellsQU: true, open: true, expiresAt: NOW + 24 * HOUR, remaining: 100n * E18, minAmount: 0n,
  price: 5n * 10n ** 16n, counterChainId: 56, counterToken: pair.token, makerCounterAddress: SELLER_BSC, ...o,
});
const trade = (t = {}) => ({
  offerId: 1, taker: ME, takerCounterAddress: ME, reservedAt: NOW - 600, state: STATE.reserved, quAmount: 20n * E18,
  counterAmount: E18, hashlock: H(7), lockId: ZeroHash, counterLockId: ZeroHash, ...t,
});
const lockOf = (l = {}) => ({ sender: OTHER, recipient: ME, token: '0x0000000000000000000000000000000000000000', amount: 20n * E18, hashlock: H(7), timelock: NOW + 6 * HOUR, state: LOCK.open, ...l });

/** A node of one chain: answers views from tables, takes signed transactions and puts each in a block at once. */
function chain(chainId, { balance = 10n * E18, views = {}, time = NOW } = {}) {
  const sent = [];
  const call = async (method, params = []) => {
    switch (method) {
      case 'eth_chainId': return hex(chainId);
      case 'eth_getBalance': return hex(balance);
      case 'eth_getTransactionCount': return hex(sent.length);
      case 'eth_estimateGas': return hex(100000);
      case 'eth_gasPrice': return hex(10n ** 9n);
      case 'aether_feeEstimates': return { baseFee: '1000000000', tiers: { slow: { tip: '1', maxFee: '1000000000' }, normal: { tip: '1000000', maxFee: '2000000000' }, fast: { tip: '2', maxFee: '3000000000' } } };
      case 'eth_getBlockByNumber': return { timestamp: hex(time) };
      case 'eth_sendRawTransaction': {
        const tx = Transaction.from(params[0]);
        sent.push(tx);
        return tx.hash;
      }
      case 'eth_getTransactionReceipt': return call.receipt ? call.receipt(params[0]) : { transactionHash: params[0], status: '0x1', logs: call.logs?.(sent.at(-1)) ?? [] };
      case 'quinvium_sendSignedCall': sent.push({ signed: params[0] }); return true;
      case 'eth_call': {
        const { data, to } = params[0];
        for (const iface of [EXCHANGE, WRITE, REMOTE]) {
          let tx;
          try { tx = iface.parseTransaction({ data }); } catch { continue; }
          if (!tx) continue;
          const fn = views[tx.name];
          if (!fn) continue;
          return iface.encodeFunctionResult(tx.name, fn(tx.args, to));
        }
        throw Object.assign(new Error(`no view for ${data.slice(0, 10)}`), { answered: true });
      }
      default: throw new Error(`unexpected ${method}`);
    }
  };
  call.sent = sent;
  return call;
}

function memo() {
  const m = new Map();
  return { m, get: async (k) => m.get(k) ?? null, set: async (k, v) => { m.set(k, v); }, remove: async (k) => { m.delete(k); } };
}

function setup({ qu = {}, other = {}, trustedDown = false, secrets = {}, notes = memo() } = {}) {
  const q = chain(MAINNET, qu);
  const r = chain(56, other);
  const fresh = [];
  const t = trader({
    market, chainId: MAINNET, me: ME, privateKey: KEY, random: seededBytes(3), call: q, remote: r, memo: notes,
    trusted: async () => { if (trustedDown) throw new Error('down'); return q; },
    secrets: { of: async (h) => secrets[h] ?? null, fresh: async () => { const h = H(42); fresh.push(h); return h; } },
    sleep: async () => {},
  });
  const prompt = (name, x) => checkBuyerPrompt(name, x, { memo: notes, trusted: async () => q, remote: r, pair, me: ME });
  return { t, q, r, notes, fresh, prompt };
}

const decode = (iface, tx) => iface.parseTransaction({ data: tx.data, value: tx.value });

test('secrets come from the account key: the same phrase finds them again, a used hash is skipped', async () => {
  const a = deriveSecret(KEY, MAINNET, exchange, 0);
  assert.equal(a, deriveSecret(KEY, MAINNET, exchange, 0));
  assert.notEqual(a, deriveSecret(KEY, MAINNET, exchange, 1));
  assert.notEqual(a, deriveSecret(KEY, 52402, exchange, 0));
  assert.equal(hashOf(a), sha256(a));
  assert.deepEqual(findSecret(KEY, MAINNET, exchange, hashOf(deriveSecret(KEY, MAINNET, exchange, 5))), { secret: deriveSecret(KEY, MAINNET, exchange, 5), index: 5 });
  assert.equal(findSecret(KEY, MAINNET, exchange, H(1)), null);
  const used = new Set([hashOf(deriveSecret(KEY, MAINNET, exchange, 3))]);
  const s = await freshSecret(KEY, MAINNET, exchange, 3, async (h) => used.has(h));
  assert.equal(s.index, 4);
});

test('a call is signed for the wallet\'s own chain ID and refused when the fee cannot be paid', async () => {
  const q = chain(MAINNET);
  const hash = await sendCall(q, { chainId: MAINNET, privateKey: KEY, from: ME, to: exchange, data: '0x1234' });
  const [tx] = q.sent;
  assert.equal(tx.hash, hash);
  assert.equal(tx.chainId, BigInt(MAINNET));
  assert.equal(tx.from, ME);
  assert.equal(tx.gasLimit, 125000n);
  const bsc = chain(56, { balance: 1n });
  await assert.rejects(sendCall(bsc, { chainId: 56, privateKey: KEY, from: ME, to: pair.swap, data: '0x', legacy: true }), LowFunds);
  await sendCall(chain(56), { chainId: 56, privateKey: KEY, from: ME, to: pair.swap, data: '0x', legacy: true });
  const failed = async (m) => (m === 'eth_getTransactionReceipt' ? { transactionHash: H(1), status: '0x0' } : null);
  await assert.rejects(waitReceipt(failed, H(1), { sleep: async () => {} }), (e) => e.reason === 'failed');
});

test('missing, malformed and unrelated receipts do not advance a step or authorize a retry', async () => {
  const receipts = [{}, { status: '0x0' }, { status: '0x1' }, { transactionHash: H(1), status: 2 }, { transactionHash: H(1), status: false }, { status: '0x0', transactionHash: H(2) }, { status: '0x1', transactionHash: H(1) }];
  const mined = await waitReceipt(async () => receipts.shift(), H(1), { sleep: async () => assert.ok(receipts.length) });
  assert.equal(mined.transactionHash, H(1));
  assert.equal(receipts.length, 0);
});

test('offers: only up to what the account holds, a purchase locks its USDT in a deposit first', async () => {
  assert.equal(maxSell(10n * E18), 10n * E18 - FEE_RESERVE);
  assert.equal(maxSell(1n), 0n);
  assert.equal(maxBuy(E18, 5n * 10n ** 16n), 20n * E18);

  const { t, q } = setup();
  await assert.rejects(t.post({ sells: true, amount: 10n * E18, price: 1n, days: 7 }), (e) => e.reason === 'overBalance');
  await t.post({ sells: true, amount: 5n * E18, price: 5n * 10n ** 16n, days: 7 });
  const sale = decode(WRITE, q.sent[0]);
  assert.equal(sale.name, 'postSellOffer');
  assert.equal(q.sent[0].value, 5n * E18);
  assert.equal(sale.args.expiresAt, BigInt(NOW + 7 * 24 * HOUR));
  assert.equal(sale.args.makerCounterAddress, ME);
  await assert.rejects(t.post({ sells: true, amount: E18, price: 1n, days: 5 }), (e) => e.reason === 'badNumber');

  // Without QU for posting the offer, no USDT goes into a deposit (issue #234).
  const noQu = setup({ qu: { balance: 1000n }, other: { views: { balanceOf: () => [2n * E18], allowance: () => [0n] } } });
  await assert.rejects(noQu.t.post({ sells: false, amount: 20n * E18, price: 5n * 10n ** 16n, days: 7 }), (e) => e.reason === 'needQu');
  assert.equal(noQu.r.sent.length, 0);

  const buy = setup({ other: { views: { balanceOf: () => [2n * E18], allowance: () => [0n] } } });
  buy.r.logs = (tx) => (decode(REMOTE, tx).name === 'deposit' ? [REMOTE.encodeEventLog('Deposited', [9, ME, pair.token, E18, NOW + 7 * 24 * HOUR])] : []);
  await buy.t.post({ sells: false, amount: 20n * E18, price: 5n * 10n ** 16n, days: 7 });
  assert.deepEqual(buy.r.sent.map((x) => decode(REMOTE, x).name), ['approve', 'deposit']);
  const posted = decode(WRITE, buy.q.sent[0]);
  assert.equal(posted.name, 'postBuyOffer');
  assert.equal(posted.args.counterDeposit, 9n);
  assert.equal(await buy.notes.get('deposit'), null);
});

test('taking: a buyer needs QU for the fees and gives a new secret\'s hash, a seller gives none', async () => {
  const poor = setup({ qu: { balance: 1000n } });
  await assert.rejects(poor.t.take({ id: 1, maker: OTHER, sells: true, remaining: 10n * E18, minAmount: 0n }, E18), (e) => e.reason === 'needQu');
  assert.equal(poor.fresh.length, 0);

  const { t, q, fresh } = setup();
  await assert.rejects(t.take({ id: 1, maker: ME, sells: true, remaining: 10n * E18, minAmount: 0n }, E18), (e) => e.reason === 'ownOffer');
  await assert.rejects(t.take({ id: 1, maker: OTHER, sells: true, remaining: 10n * E18, minAmount: 5n * E18 }, E18), (e) => e.reason === 'badAmount');
  await t.take({ id: 1, maker: OTHER, sells: true, remaining: 10n * E18, minAmount: 0n }, E18);
  assert.deepEqual(decode(WRITE, q.sent[0]).args.toArray(), [1n, E18, ME, H(42)]);
  assert.equal(fresh.length, 1);
  await t.take({ id: 2, maker: OTHER, sells: false, remaining: 5n * E18, minAmount: 0n }, E18);
  assert.equal(decode(WRITE, q.sent[1]).args.hashlock, ZeroHash);
});

test('the seller locks QU only for a matching USDT lock, read from the trusted node and BNB Chain', async () => {
  const counter = (l = {}) => ({ sender: ME, recipient: SELLER_BSC, token: pair.token, amount: E18, hashlock: H(7), timelock: NOW + 12 * HOUR, state: LOCK.open, ...l });
  const views = (c) => ({
    qu: { views: { getTrade: () => [trade({ taker: OTHER, counterLockId: H(9) })], getOffer: () => [offer({ maker: ME })] } },
    other: { views: { getLock: () => [c] } },
  });
  const down = setup({ ...views(counter()), trustedDown: true });
  await assert.rejects(down.t.lockQu({ id: 4 }), (e) => e instanceof StepError && e.reason === 'noTrusted');

  const bad = setup(views(counter({ recipient: OTHER })));
  await assert.rejects(bad.t.lockQu({ id: 4 }), (e) => e.reason === 'badLock' && e.v.why === 'recipient');
  const short = setup(views(counter({ timelock: NOW + 7 * HOUR })));
  await assert.rejects(short.t.lockQu({ id: 4 }), (e) => e.v?.why === 'time');
  assert.equal(bad.q.sent.length + short.q.sent.length, 0);

  const ok = setup(views(counter()));
  await ok.t.lockQu({ id: 4 });
  const sent = decode(WRITE, ok.q.sent[0]);
  assert.equal(sent.name, 'lockFromOffer');
  assert.equal(sent.args.timelock, BigInt(NOW + 6 * HOUR));
});

test('the buyer claims QU only for an open lock to this account with time left, and only with the secret', async () => {
  const secret = deriveSecret(KEY, MAINNET, exchange, 0);
  const hash = hashOf(secret);
  const views = (l, t = {}) => ({ qu: { views: { getTrade: () => [trade({ state: STATE.locked, hashlock: hash, lockId: H(5), counterLockId: H(9), ...t })], getOffer: () => [offer()], getLock: () => [l] } }, secrets: { [hash]: secret } });
  const elsewhere = setup(views(lockOf({ hashlock: hash, recipient: OTHER })));
  await assert.rejects(elsewhere.t.claimQu({ id: 3 }), (e) => e.reason === 'notConfirmed');
  const late = setup(views(lockOf({ hashlock: hash, timelock: NOW + 60 })));
  await assert.rejects(late.t.claimQu({ id: 3 }), (e) => e.reason === 'notConfirmed');
  const noKey = setup({ ...views(lockOf({ hashlock: hash })), secrets: {} });
  await assert.rejects(noKey.t.claimQu({ id: 3 }), (e) => e.reason === 'noSecret');

  const ok = setup(views(lockOf({ hashlock: hash })));
  await ok.t.claimQu({ id: 3 });
  assert.deepEqual(decode(WRITE, ok.q.sent[0]).args.toArray(), [H(5), secret]);
});

test('the buyer locks USDT for the seller address the trusted node shows, saves the lock id first, then reports it', async () => {
  const qu = { views: { getTrade: () => [trade()], getOffer: () => [offer()] } };
  const other = { views: { balanceOf: () => [5n * E18], allowance: () => [0n], lockId: () => [H(77)] } };
  const { t, q, r, notes } = setup({ qu, other, secrets: { [H(7)]: H(1) } });
  await t.lockOther({ id: 1 });
  assert.deepEqual(r.sent.map((x) => decode(REMOTE, x).name), ['approve', 'lock']);
  const locked = decode(REMOTE, r.sent[1]);
  assert.equal(locked.args.recipient, SELLER_BSC);
  assert.equal(locked.args.amount, E18);
  assert.equal(locked.args.hashlock, H(7));
  assert.equal(locked.args.timelock, BigInt(NOW + 12 * HOUR));
  assert.equal(r.sent[1].chainId, 56n);
  assert.equal(await notes.get(`counter.${H(7)}`), H(77));
  assert.deepEqual(decode(WRITE, q.sent[0]).args.toArray(), [1n, H(77)]);

  // Without QU for the fee, the report is signed and handed to the trusted node for the seller to send.
  const poor = setup({ qu: { ...qu, balance: 0n }, other, secrets: { [H(7)]: H(1) } });
  await poor.t.lockOther({ id: 1 });
  assert.ok(poor.q.sent[0].signed);
  assert.equal(WRITE.parseTransaction({ data: poor.q.sent[0].signed.data }).name, 'reportCounterLockFor');
  assert.ok((await poor.notes.get(`report.${H(7)}`)) > NOW);

  const noSecret = setup({ qu, other });
  await assert.rejects(noSecret.t.lockOther({ id: 1 }), (e) => e.reason === 'noSecret');
  const poorUsdt = setup({ qu, other: { views: { ...other.views, balanceOf: () => [1n] } }, secrets: { [H(7)]: H(1) } });
  await assert.rejects(poorUsdt.t.lockOther({ id: 1 }), (e) => e.reason === 'lowOther');
});

test('steps for the phone: a purchase started elsewhere, an unreported USDT lock, the buttons and the bell', () => {
  const base = { id: 1, offerId: 1, qu: 20n * E18, other: E18, reservedAt: NOW - 600, hashlock: H(7), lockId: ZeroHash, counterLockId: ZeroHash, sellerCounter: SELLER_BSC, lock: null, counter: null, iSell: false, state: STATE.reserved };
  const s = (x, ctx) => tradeStep({ ...base, ...x }, pair, NOW, ctx);
  assert.equal(s({}, { secret: false }).parts[0].key, 'noSecret');
  assert.equal(stepAction(s({})), 'lockOther');
  const local = { counter: { recipient: SELLER_BSC, token: pair.token, amount: E18, hashlock: H(7), timelock: NOW + 12 * HOUR, state: LOCK.open } };
  assert.equal(stepAction(s(local)), 'report');
  assert.equal(s(local, { reportSent: NOW + 100 }).parts[0].key, 'waitReport');
  assert.equal(s({ reservedAt: NOW - 2 * HOUR + 300 }).parts[0].key, 'tooLate');
  assert.equal(stepAction(s({ reservedAt: NOW - 3 * HOUR })), 'release');
  assert.equal(stepAction(s({ state: STATE.locked, counterLockId: H(9), lock: lockOf() }, { secret: false })), null);

  const mine = {
    trades: [{ ...base, id: 2 }, { ...base, id: 3, iSell: true }, { ...base, id: 4, state: STATE.filled }],
    takes: [{ offerId: 9, qu: E18, fee: 1n, deadline: NOW + 60, hashlock: H(1) }, { offerId: 9, qu: E18, fee: 1n, deadline: NOW - 1, hashlock: H(2) }],
  };
  const bell = waiting(mine, pair, NOW);
  assert.deepEqual(bell.map((b) => [b.key, b.act]), [['relayTake', true], ['lockOther', true], ['waitOther', false]]);
});

const payment = (x = {}) => lockOf({ sender: ME, recipient: SELLER_BSC, token: pair.token, amount: E18, timelock: NOW + 12 * HOUR, ...x });
const purchase = {
  userTrades: () => [[1], 1], userOffers: () => [[], 0], getTrade: () => [trade()], getOffer: () => [offer()],
};

test('a claim survives restart and stale reads without another prompt, and a filled trade takes priority', async () => {
  const secret = deriveSecret(KEY, MAINNET, exchange, 0);
  const hashlock = hashOf(secret);
  const x = { id: 1, lockId: H(5), hashlock };
  let state = STATE.locked;
  const opts = { secrets: { [hashlock]: secret }, qu: { views: {
    ...purchase, getTrade: () => [trade({ state, hashlock, lockId: x.lockId, counterLockId: H(9) })],
    getLock: () => [lockOf({ hashlock })],
  } } };
  const first = setup(opts);
  await assert.rejects(first.t.claimQu({ ...x, lockId: H(6) }), (e) => e.reason === 'notConfirmed');
  first.q.receipt = () => { throw Object.assign(new Error('interrupted'), { answered: true }); };
  await assert.rejects(first.t.claimQu(x), /interrupted/);
  const tx = first.q.sent[0].hash;
  const notes = memo();
  for (const [k, v] of first.notes.m) await notes.set(k, JSON.parse(JSON.stringify(v)));
  assert.deepEqual(await notes.get(`pending.claim.${x.lockId}`), { kind: 'claim', hash: tx });
  const { t, q, prompt } = setup({ ...opts, notes });
  const screen = async () => {
    const mine = await readMine(q, market, ME, { claimOf: (id) => notes.get(`pending.claim.${id}`) });
    return tradeStep(mine.trades[0], pair, NOW);
  };
  for (const receipt of [null, {}, { status: '0x2' }, { status: '0x0', transactionHash: H(2) }, { status: '0x0' }, { status: '0x1', transactionHash: tx }]) {
    q.receipt = () => receipt;
    assert.equal(stepAction(await screen()), null);
    await assert.rejects(prompt('claimQu', x), (e) => e.reason === 'slow');
    await assert.rejects(t.claimQu(x), (e) => e.reason === 'slow');
  }
  await prompt('claimQu', { ...x, lockId: H(6) }); // independent lock
  assert.equal(q.sent.length, 0);
  state = STATE.filled;
  assert.equal((await screen()).tone, 'done');
  await assert.rejects(t.claimQu(x), (e) => e.reason === 'notConfirmed');
});

test('a failed QU claim needs another user action and a local journal write before it can be resubmitted', async () => {
  const x = { id: 1, lockId: H(5), hashlock: H(7) };
  const { t, q, notes, prompt } = setup({ secrets: { [H(7)]: H(1) }, qu: { views: {
    ...purchase, getTrade: () => [trade({ state: STATE.locked, lockId: x.lockId, counterLockId: H(9) })],
    getLock: () => [lockOf()],
  } } });
  const set = notes.set;
  notes.set = async () => { throw new Error('storage unavailable'); };
  await assert.rejects(t.claimQu(x), /storage unavailable/);
  assert.equal(q.sent.length, 0);
  notes.set = set;
  q.receipt = (hash) => ({ transactionHash: hash, status: hash === q.sent[0].hash ? '0x0' : '0x1' });
  await assert.rejects(t.claimQu(x), (e) => e.reason === 'failed');
  await prompt('claimQu', x);
  assert.equal(q.sent.length, 1);
  await t.claimQu(x);
  await assert.rejects(prompt('claimQu', x), (e) => e.reason === 'slow');
  assert.equal(q.sent.length, 2);
});

test('a missing BNB response or an unindexed id cannot authorize another approval or lock, even on a stale screen', async () => {
  const other = { views: {
    balanceOf: () => [100n * E18], allowance: () => [0n], lockId: () => [H(99)],
    getLock: () => { throw new Error('offline'); },
  } };
  const { t, q, r, notes } = setup({ qu: { views: purchase }, other, secrets: { [H(7)]: H(1) } });
  await notes.set(`counter.${H(7)}`, H(77)); // legacy single id
  const screen = async () => {
    const m = await readMine(q, market, ME, { remote: r, counterOf: (h) => notes.get(`counter.${h}`) });
    return tradeStep(m.trades[0], pair, NOW);
  };
  assert.equal((await screen()).parts[0].key, 'lockUnread');
  await assert.rejects(t.lockOther({ id: 1 }), (e) => e.reason === 'lockUnread');
  other.views.getLock = () => [payment({ state: 0 })];
  assert.equal(stepAction(await screen()), null);
  await assert.rejects(t.lockOther({ id: 1 }), (e) => e.reason === 'lockUnread');
  assert.equal(r.sent.length + q.sent.length, 0);

  await notes.set(`counter.${H(7)}`, [H(77), H(98)]);
  other.views.getLock = ([id]) => [payment({ state: id === H(77) ? LOCK.open : 0 })];
  assert.equal(stepAction(await screen()), 'report');
  await t.lockOther({ id: 1 });
  assert.equal(r.sent.length, 0);
  assert.deepEqual(decode(WRITE, q.sent[0]).args.toArray(), [1n, H(77)]);
  assert.deepEqual(await notes.get(`counter.${H(7)}`), [H(77), H(98)]);
});

test('restart during a lock, confirmed on BNB later, followed by a pending report on Quinvium', async () => {
  const x = { id: 1, hashlock: H(7), other: E18 };
  const { t, q, r, notes, prompt } = setup({
    qu: { views: purchase }, secrets: { [H(7)]: H(1) },
    other: { views: { balanceOf: () => [10n * E18], allowance: () => [E18], lockId: () => [H(77)], getLock: () => [payment()] } },
  });
  const key = `pending.${H(7)}`;
  const screen = async () => {
    const m = await readMine(q, market, ME, { remote: r, pendingOf: (h) => notes.get(`pending.${h}`), counterOf: (h) => notes.get(`counter.${h}`) });
    return tradeStep(m.trades[0], pair, NOW);
  };
  const stop = () => { throw Object.assign(new Error('interrupted'), { answered: true }); };
  r.receipt = stop;
  await assert.rejects(t.lockOther({ id: 1 }), /interrupted/);
  assert.deepEqual(await notes.get(key), { hash: r.sent[0].hash, kind: 'lock', id: H(77) });
  r.receipt = () => null;
  assert.equal(stepAction(await screen()), null);
  await assert.rejects(prompt('lockOther', x), (e) => e.reason === 'slow');
  await assert.rejects(t.lockOther({ id: 1 }), (e) => e.reason === 'slow');
  r.receipt = (hash) => ({ transactionHash: hash, status: '0x1' });
  assert.equal(stepAction(await screen()), 'report');
  await assert.rejects(prompt('lockOther', x), (e) => e.reason === 'slow');
  await prompt('report', x);
  q.receipt = stop;
  await assert.rejects(t.report({ id: 1 }), /interrupted/);
  assert.deepEqual(await notes.get(key), { hash: q.sent[0].hash, kind: 'report', id: H(77) });
  assert.equal(stepAction(await screen()), null);
  await assert.rejects(t.report({ id: 1 }), (e) => e.reason === 'slow');
  assert.equal(q.sent.length, 1);
  assert.equal(r.sent.length, 1);
});

test('a slow approval cannot trigger another approval, a confirmed allowance lets only the lock proceed', async () => {
  let allowed = 0n;
  const { t, r, q, notes, prompt } = setup({
    qu: { views: purchase }, secrets: { [H(7)]: H(1) },
    other: { views: { balanceOf: () => [10n * E18], allowance: () => [allowed], lockId: () => [H(77)] } },
  });
  const x = { id: 1, hashlock: H(7), other: E18 };
  const screen = async () => {
    const m = await readMine(q, market, ME, { remote: r, pendingOf: (h) => notes.get(`pending.${h}`) });
    return stepAction(tradeStep(m.trades[0], pair, NOW));
  };
  r.receipt = () => { throw Object.assign(new Error('interrupted'), { answered: true }); };
  await assert.rejects(t.lockOther({ id: 1 }), /interrupted/);
  await assert.rejects(prompt('lockOther', x), (e) => e.reason === 'slow');
  assert.equal(await screen(), null);
  await assert.rejects(t.lockOther({ id: 1 }), (e) => e.reason === 'slow');
  r.receipt = (hash) => ({ transactionHash: hash, status: '0x1' });
  await assert.rejects(prompt('lockOther', x), (e) => e.reason === 'slow');
  assert.equal(await screen(), null);
  await assert.rejects(t.lockOther({ id: 1 }), (e) => e.reason === 'lockUnread');
  allowed = E18;
  assert.equal(await screen(), 'lockOther');
  await prompt('lockOther', x);
  await t.lockOther({ id: 1 });
  assert.equal(await screen(), null);
  await assert.rejects(prompt('lockOther', x), (e) => e.reason === 'lockUnread');
  await assert.rejects(prompt('report', x), (e) => e.reason === 'slow');
  await assert.rejects(t.report(x), (e) => e.reason === 'slow');
  assert.equal(q.sent.length, 1);
  assert.deepEqual(r.sent.map((tx) => decode(REMOTE, tx).name), ['approve', 'lock']);
});

test('a released purchase remains visible until its BNB timelock, then the refund leads back to the deposit', async () => {
  const x = { id: 1, iSell: false, state: STATE.released, hashlock: H(7), counterLockId: H(77), counterId: H(77) };
  const counter = payment({ sender: pair.swap, timelock: NOW + HOUR });
  assert.equal(tradeStep(x, pair, NOW).tone, 'wait');
  assert.equal(tradeStep({ ...x, counter }, pair, NOW).tone, 'wait');
  assert.equal(stepAction(tradeStep({ ...x, counter }, pair, NOW + HOUR)), 'refundOther');
  const dep = { token: pair.token, owner: ME, amount: E18, unlockAt: NOW + 2 * HOUR };
  const { t, q, r } = setup({ qu: { views: purchase }, other: { views: {
    getLock: () => [counter], userDeposits: () => [[9, 8], 2], getDeposit: ([id]) => [{ ...dep, amount: id === 9n ? E18 : 0n }],
  } } });
  await assert.rejects(t.refundOther(x), (e) => e.reason === 'notConfirmed');
  counter.timelock = NOW;
  await t.refundOther(x);
  assert.equal(decode(REMOTE, r.sent[0]).name, 'refund');
  const { deposits } = await readMine(q, market, ME, { remote: r });
  assert.deepEqual(deposits, [{ id: '9', amount: E18, unlockAt: dep.unlockAt }]);
  await assert.rejects(t.withdrawDeposit(deposits[0]), (e) => e.reason === 'notConfirmed');
  dep.unlockAt = NOW;
  await t.withdrawDeposit(deposits[0]);
  assert.equal(decode(REMOTE, r.sent[1]).name, 'withdraw');
});

test('seller response sample ignores unreported, pending and unrelated trades', async () => {
  const rows = [
    trade({ counterLockId: H(71), lockId: H(9) }), trade({ counterLockId: H(72), reservedAt: NOW - 5 * HOUR }),
    trade({ counterLockId: H(73), reservedAt: NOW - HOUR }), trade({ reservedAt: NOW - 5 * HOUR }),
    trade({ counterLockId: H(74), lockId: H(10), taker: OTHER }),
  ];
  const q = chain(MAINNET, { views: {
    userTrades: () => [[0, 1, 2, 3, 4], 5], getTrade: ([i]) => [rows[Number(i)]], getOffer: () => [offer()],
  } });
  assert.deepEqual(await sellerHistory(q, market, OTHER, NOW), { locked: 1, expired: 1 });
});

test('recover a mined deposit after a restart without paying twice, then reconcile an interrupted offer', async () => {
  const d = { owner: ME, token: pair.token, amount: E18, unlockAt: NOW + 24 * HOUR };
  const { t, q, r, notes } = setup({ other: { views: {
    balanceOf: () => [5n * E18], allowance: () => [E18], getDeposit: () => [d],
  } } });
  const buy = { sells: false, amount: 20n * E18, price: 5n * 10n ** 16n, days: 1 };
  const stop = () => { throw Object.assign(new Error('interrupted'), { answered: true }); };
  r.receipt = stop;
  await assert.rejects(t.post(buy), /interrupted/);
  assert.equal((await notes.get('pending.buy')).kind, 'deposit');
  r.receipt = () => null;
  await assert.rejects(t.post(buy), (e) => e.reason === 'slow');
  r.receipt = (hash) => ({ transactionHash: hash, status: '0x1', logs: [REMOTE.encodeEventLog('Deposited', [9, ME, pair.token, E18, d.unlockAt])] });
  q.receipt = stop;
  await assert.rejects(t.post(buy), /interrupted/);
  assert.equal((await notes.get('pending.buy')).kind, 'post');
  q.receipt = (hash) => ({ transactionHash: hash, status: '0x1' });
  await assert.rejects(t.post(buy), (e) => e.reason === 'previousOffer');
  assert.equal(await notes.get('pending.buy'), null);
  assert.equal(await notes.get('deposit'), null);
  assert.equal(r.sent.length, 1);
  assert.equal(q.sent.length, 1);
  assert.equal(decode(WRITE, q.sent[0]).args.counterDeposit, 9n);
});

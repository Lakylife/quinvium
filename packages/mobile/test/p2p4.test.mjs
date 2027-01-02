import test from 'node:test';
import assert from 'node:assert/strict';
import { id, ZeroAddress, ZeroHash } from 'ethers';
import { local4, localPair } from '../src/core/p2p4-local.js';
import { marketOf, LOCK, STATE, stepAction, tradeStep, waiting } from '../src/core/p2p.js';
import { trader } from '../src/core/p2p-actions.js';

const address = (n) => '0x' + String(n).repeat(40);
const config = {
  rpc: 'http://127.0.0.1:8123', counterRpc: 'http://127.0.0.1:8124', genesis: id('Q'), counterGenesis: id('B'),
  p2pExchange4: address(1), swap: address(2), token: address(3),
};
const raw = JSON.stringify(config);
const { market } = localPair(raw, true);

test('only an explicit local development pair can select P2PExchange4', () => {
  assert.equal(local4, null);
  assert.equal(localPair(raw, false), null);
  assert.equal(localPair('', true), null);
  assert.equal(marketOf(52401).v4, undefined);
  assert.equal(marketOf(52402), null);
  assert.equal(marketOf(52414), null);
  assert.equal(market.network.chainId, 52414);
  assert.equal(market.pair.chainId, 52415);
  for (const patch of [
    { rpc: 'https://rpc.quinvium.com' }, { counterRpc: 'http://127.0.0.1:8000@elsewhere' }, { rpc: config.counterRpc },
    { counterGenesis: config.genesis }, { genesis: ZeroHash }, { swap: ZeroAddress }, { token: config.swap },
  ]) assert.throws(() => localPair(JSON.stringify({ ...config, ...patch }), true));
  assert.throws(() => trader({ market, chainId: 52401 }), { reason: 'notConfirmed' });
});

const make = (state, iSell, sale = {}) => ({
  id: 1, iSell, qu: 4n, other: 2n, state: STATE.locked, lock: { state: LOCK.open, timelock: 28800 },
  counterLockId: id('expected'), sale: { state, now: 10, rNow: 10, deadline: 14400, quValid: true, ...sale },
});
const action = (x) => stepAction(tradeStep(x, market.pair, 1000000000));
test('the card and bell use the verified payment and chain times, never the expected id alone', () => {
  for (const state of [null, 0, LOCK.open, LOCK.claimed, LOCK.refunded]) {
    const seller = make(state, true);
    const buyer = make(state, false);
    const expected = state === LOCK.open ? 'collect4' : state === LOCK.claimed ? 'settle4' : null;
    assert.equal(action(seller), expected);
    assert.equal(waiting({ trades: [seller] }, market.pair)[0].act, !!expected);
    assert.equal(action(buyer), state === 0 ? 'pay4' : state === LOCK.claimed ? 'settle4' : null);
    assert.equal(action({ ...buyer, sending: id('sent') }), null);
  }
  assert.equal(action(make(0, false, { rNow: 7200 })), null);
  assert.equal(action(make(LOCK.open, true, { rNow: 10800 })), null);
});

test('each chain can return funds after its own deadline despite an earlier pending step', () => {
  assert.equal(action({ ...make(null, true, { now: 28800 }), sending: id('sent') }), 'refundQu');
  assert.equal(action({ ...make(LOCK.open, false, { rNow: 14400 }), sending: id('sent') }), 'refundOther');
  assert.equal(action(make(LOCK.open, false, { now: 15000, rNow: 14399 })), null);
  assert.equal(action(make(LOCK.open, true, { now: 28799, rNow: 14500 })), null);
});

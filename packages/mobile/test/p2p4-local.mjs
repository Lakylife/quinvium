// Run from a full checkout with both root and mobile dependencies. No existing accounts or public RPCs.
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { ethers } from 'ethers';
import { makeChain, WEI } from '../../bridge/test/helpers/chains.js';
import { localPair } from '../src/core/p2p4-local.js';
import { V4, verifyLocal } from '../src/core/p2p4.js';
import { buyerFees, checkBuyerPrompt, trader } from '../src/core/p2p-actions.js';
import { readBook, readMine, stepAction, tradeStep, waiting } from '../src/core/p2p.js';
import { deriveSecret, findSecret, hashOf } from '../src/core/p2p-secret.js';

const [admin, issuer, seller, buyer, zero] = Array.from({ length: 5 }, () => ethers.Wallet.createRandom());
const p2pExchange4 = ethers.getCreateAddress({ from: admin.address, nonce: 0 });
const options = { rpcHost: '127.0.0.1', maxInbound: 0, lan: false, seeds: [], powThreads: 0 };
const Q = makeChain(52414n, 'qu-local', [admin, seller, buyer], { ...options, p2pExchange4 });
const B = makeChain(52415n, 'counter-local', [issuer, seller, buyer, zero], options);
const url = (s) => 'http://127.0.0.1:' + s.node.rpc.port;
const counts = { qu: 0, other: 0 };
const rpc = (side, key) => async (method, params = []) => {
  const result = await side.provider.send(method, params);
  if (method === 'eth_sendRawTransaction') {
    counts[key]++;
    await side.mine();
  }
  return result;
};
const call = rpc(Q, 'qu');
const remote = rpc(B, 'other');
const started = [];
try {
  for (const side of [Q, B]) { await side.start(); started.push(side); }
  const swap = await B.deploy('P2PVault', issuer);
  const exchange = await Q.deploy('P2PExchange4', admin, [B.id], [swap.target]);
  const token = await B.deploy('StableToken', issuer, 'Local test token', 'dUSDT', 18, issuer.address);
  await B.ok(token.configureMinter(issuer.address, 1000n * WEI));
  for (const user of [buyer, zero]) await B.ok(token.mint(user.address, 100n * WEI));
  await Q.mine(B.state.clock - Q.state.clock);
  const { market } = localPair(JSON.stringify({ rpc: url(Q), counterRpc: url(B), p2pExchange4,
    genesis: (await Q.provider.getBlock(0)).hash, counterGenesis: (await B.provider.getBlock(0)).hash,
    token: token.target, swap: swap.target }), true);
  await verifyLocal(call, market);
  await assert.rejects(verifyLocal(remote, market));
  await assert.rejects(verifyLocal(call, { ...market, exchange: issuer.address }));

  const phone = (wallet) => {
    const notes = new Map();
    let index = 0;
    const memo = { get: async (k) => notes.get(k), set: async (k, v) => notes.set(k, v), remove: async (k) => notes.delete(k) };
    const ctx = { chainId: 52414, market, me: wallet.address, privateKey: wallet.privateKey, random: ethers.randomBytes,
      call, remote, trusted: async () => call, memo, secrets: {
        fresh: async () => hashOf(deriveSecret(wallet.privateKey, 52414, p2pExchange4, index++)),
        of: async (h) => findSecret(wallet.privateKey, 52414, p2pExchange4, h)?.secret,
      } };
    const read = async (other = remote) => readMine(call, market, wallet.address, {
      remote: other, pendingOf: (h) => memo.get(`pending.${h}`), claimOf: (id) => memo.get(`pending.claim.${id}`),
    });
    const latest = async (other) => (await read(other)).trades[0];
    const action = async (other) => stepAction(tradeStep(await latest(other), market.pair, Q.state.clock));
    return { ...trader(ctx), read, latest, action, prompt: (n, x) => checkBuyerPrompt(n, x, { ...ctx, pair: market.pair }) };
  };
  const S = phone(seller), K = phone(buyer), Z = phone(zero);
  const book = async (sells = true) => (await readBook(call, market)).find((o) => o.sells === sells);
  const lot = 10n * WEI, price = WEI / 10n;

  await S.post({ sells: true, amount: 5n * lot, price, days: 7 });
  const first = await book();
  await K.take(first, lot);
  await assert.rejects(K.take(first, lot), { reason: 'notConfirmed' });
  assert.equal(await S.action(), null, 'the expected id is not a USDT payment');
  assert.equal(await K.action(), 'pay4');
  assert.equal(await K.action(async () => { throw Error('offline'); }), null);
  const card = await K.latest();
  await assert.rejects(S.collect4(card), { reason: 'notConfirmed' });
  await K.pay4(card);
  assert.equal(counts.other, 2, 'one approval and one payment');
  await assert.rejects(K.prompt('pay4', card), { reason: 'slow' });
  await assert.rejects(K.pay4(card), { reason: 'notConfirmed' });
  assert.equal(counts.other, 2);
  assert.equal(await S.action(), 'collect4');
  assert.equal(waiting(await S.read(), market.pair)[0].act, true);
  await S.collect4(await S.latest());
  assert.equal(await token.balanceOf(seller.address), WEI);
  assert.equal(await K.action(), 'settle4');
  await K.settle4(await K.latest());
  assert.equal(await K.action(), null);
  assert.equal((await exchange.getTrade(1)).state, 3n);
  console.log('Direct take, actual payment, duplicate suppression, seller collection and QU claim passed.');

  assert.equal(await Q.provider.getBalance(zero.address), 0n);
  const fee = await buyerFees(call, ['Take4']);
  const offer = await book();
  await Z.takeFor4(offer, { amount: lot, fee });
  await assert.rejects(Z.takeFor4(offer, { amount: lot, fee }), { reason: 'slow' });
  const [signed] = (await S.read()).takes;
  assert.equal(V4.parseTransaction({ data: signed.data }).args.fee, fee);
  await S.relay(signed.data);
  await Z.pay4(await Z.latest());
  await S.collect4(await S.latest());
  await S.settle4(await S.latest());
  assert.equal(await Q.provider.getBalance(zero.address), lot - fee);
  console.log('Buyer with no QU, signed take through the node, relay fee and seller-assisted settlement passed.');

  await K.take(await book(), lot);
  await K.pay4(await K.latest());
  await B.mine(3 * 3600);
  assert.equal(await S.action(), null, 'the seller cannot reveal in the last hour');
  await assert.rejects(S.collect4(await S.latest()), { reason: 'notConfirmed' });
  await B.mine(3600);
  assert.equal(await S.action(), null);
  assert.equal(await K.action(), 'refundOther');
  await K.refundOther(await K.latest());
  assert.equal(await token.balanceOf(buyer.address), 99n * WEI);
  await Q.mine(8 * 3600);
  assert.equal(await S.action(), 'refundQu');
  await S.refundQu(await S.latest());
  assert.equal((await exchange.getTrade(3)).state, 4n);
  console.log('Independent returns after the USDT and QU deadlines passed.');

  await B.mine(Q.state.clock - B.state.clock);
  await K.take(await book(), lot);
  assert.equal(await book(), undefined, 'an exhausted hash list must not invite another take');
  const [empty] = (await S.read()).offers;
  await S.refill4(empty);
  assert.notEqual((await book()).next, ethers.ZeroHash);
  await assert.rejects(S.refill4(empty), { reason: 'notConfirmed' });

  // A maker's buy offer still uses a real deposit and the original order of locks.
  await K.post({ sells: false, amount: lot, price, days: 1 });
  await S.take(await book(false), lot);
  assert.equal(await K.action(), 'commit');
  await K.commit(await K.latest());
  await K.lockOther(await K.latest());
  assert.equal(await S.action(), 'lockQu');
  await S.lockQu(await S.latest());
  await K.claimQu(await K.latest());
  await S.claimOther(await S.latest());
  assert.equal((await exchange.getTrade(5)).state, 3n);
  assert.equal(await token.balanceOf(seller.address), 3n * WEI);
  console.log('Seller hash replenishment and deposit-backed buy offer settlement passed.');
} finally {
  await Promise.allSettled(started.map((s) => s.stop()));
  for (const side of [Q, B]) rmSync(side.node.opts.dataDir, { recursive: true, force: true });
}

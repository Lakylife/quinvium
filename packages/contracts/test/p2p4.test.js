// PROPOSAL P2PExchange4: the seller's QU is locked for the buyer at the take, under a hash the seller gave with the offer.
// Two real chains: QU on Quinvium for test USDT on a second chain standing in for BNB Chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ethers } from 'ethers';
import { WEI, artifacts, makeChain } from '../../bridge/test/helpers/chains.js';

const people = Array.from({ length: 5 }, () => ethers.Wallet.createRandom());
const [admin, seller, buyer, mallory, buyer2] = people;
const Q = makeChain(52421n, 'quinvium', people);
const B = makeChain(52422n, 'bnb', people);
const HOUR = 3600;
const USDT = 10n ** 18n;
const iface = new ethers.Interface([...artifacts.P2PExchange4.abi, ...artifacts.AtomicSwap.abi]);
const reverts = (pending, name) => assert.rejects(pending, (e) => { assert.equal(iface.parseError(e.data ?? e.info?.error?.data)?.name, name); return true; });
const State = { None: 0n, Reserved: 1n, Locked: 2n, Filled: 3n, Failed: 4n, Released: 5n };

let ex; let swapB; let usdt;
const now = (side) => side.state.clock;
const event = (receipt, contract, name) => receipt.logs.map((l) => { try { return contract.interface.parseLog(l); } catch { return null; } }).find((e) => e?.name === name);
const asQ = (w) => ex.connect(Q.connect(w));
const asB = (w) => swapB.connect(B.connect(w));
const sha = (hex) => `0x${createHash('sha256').update(ethers.getBytes(hex)).digest('hex')}`;

/** The seller's secrets come from one wallet signature over the offer's salt, so the app can always make them again. */
async function sellerSecrets(wallet, salt, from, count) {
  const sig = await wallet.signMessage(`Quinvium P2P secrets ${salt}`);
  return Array.from({ length: count }, (_, i) => {
    const secret = ethers.keccak256(ethers.concat([sig, ethers.toBeHex(from + i, 4)]));
    return { secret, hash: sha(secret) };
  });
}

test.before(async () => {
  await Q.start();
  await B.start();
  swapB = await B.deploy('AtomicSwap', admin);
  ex = await Q.deploy('P2PExchange4', admin, [B.id], [swapB.target]);
  await Q.ok(Q.connect(admin).sendTransaction({ to: seller.address, value: 9000n * WEI }));
  usdt = await B.deploy('StableToken', admin, 'Tether USD', 'USDT', 18, admin.address);
  await B.ok(usdt.configureMinter(admin.address, 10n ** 30n));
  for (const w of [buyer, buyer2]) {
    await B.ok(usdt.mint(w.address, 1000n * USDT));
    await B.ok(usdt.connect(B.connect(w)).approve(swapB.target, ethers.MaxUint256));
  }
});

test.after(async () => { await Q.stop(); await B.stop(); });

async function postSellOffer(amount, { count = 3, min = 100n * WEI, price = USDT / 200n } = {}) {
  const salt = ethers.hexlify(ethers.randomBytes(32));
  const secrets = await sellerSecrets(seller, salt, 0, count);
  const r = await Q.ok(asQ(seller).postSellOffer(amount, min, price, B.id, usdt.target, seller.address, now(Q) + 7 * 24 * HOUR,
    salt, secrets.map((s) => s.hash), { value: amount }));
  const added = event(r, ex, 'HashesAdded');
  assert.equal(added.args.salt, salt);
  return { offerId: event(r, ex, 'OfferPosted').args.id, salt, secrets };
}

/** What a buyer's app does: read the next hash, pick the USDT deadline, take the offer; the contract fixes the lock id. */
async function takeSell(who, offerId, quAmount, hours = 5) {
  const hash = await ex.nextHashlock(offerId);
  const o = await ex.getOffer(offerId);
  const usdtAmount = (quAmount * o.price) / 10n ** 18n;
  const timelock = BigInt(now(Q) + 15 + hours * HOUR); // the take is mined 15 s later
  const salt = ethers.ZeroHash;
  const r = await Q.ok(asQ(who).takeSell(offerId, quAmount, who.address, hash, timelock));
  const tradeId = event(r, ex, 'TradeOpened').args.id;
  const quLockId = event(r, ex, 'TradeLocked').args.lockId;
  const counterLockId = (await ex.getTrade(tradeId)).counterLockId;
  assert.equal(counterLockId, await swapB.lockId(who.address, o.makerCounterAddress, usdt.target, usdtAmount, hash, timelock, salt),
    'the id the exchange computed is exactly the one AtomicSwap on BNB Chain gives the right lock');
  assert.equal(await ex.counterTimelockOf(tradeId), timelock);
  return { tradeId, quLockId, hash, counterLockId, usdtAmount, timelock, salt, receipt: r };
}

/** What the seller's app checks before claiming: only the lock with the id the exchange fixed, and not near its end. */
const sellerMayClaim = async (tradeId) => {
  const id = (await ex.getTrade(tradeId)).counterLockId;
  const l = await swapB.getLock(id);
  return l.state === 1n && Number(l.timelock) - now(B) > HOUR;
};

const lockUsdt = async (who, t) => {
  const r = await B.ok(asB(who).lock(seller.address, usdt.target, t.usdtAmount, t.hash, t.timelock, t.salt));
  return event(r, swapB, 'Locked').args.id;
};

test('a whole swap: QU is locked at the take, the seller claims USDT, anyone then claims QU for the buyer', async () => {
  const { offerId, salt, secrets } = await postSellOffer(1000n * WEI);
  assert.deepEqual([...await ex.hashlocksOf(offerId)], secrets.map((s) => s.hash));
  assert.equal(await ex.nextHashlock(offerId), secrets[0].hash);

  // One transaction for the buyer on Quinvium: the trade is Locked at once, nothing waits for the seller.
  const t = await takeSell(buyer, offerId, 1000n * WEI);
  const trade = await ex.getTrade(t.tradeId);
  assert.equal(trade.state, State.Locked);
  assert.equal(trade.hashlock, secrets[0].hash);
  assert.equal(trade.counterLockId, t.counterLockId);
  assert.ok(event(t.receipt, ex, 'CounterLocked'));
  const quLock = await ex.getLock(t.quLockId);
  assert.equal(quLock.sender, ex.target);
  assert.equal(quLock.recipient, buyer.address);
  assert.equal(quLock.amount, 1000n * WEI);
  assert.equal(quLock.timelock, BigInt(now(Q) + 8 * HOUR), 'the QU stays locked for 8 hours');
  assert.equal(await ex.heldOf(offerId), 0n);
  assert.equal(await ex.nextHashlock(offerId), secrets[1].hash);

  // The buyer locks USDT with exactly the id given at the take; the seller's app checks it.
  const usdtId = await lockUsdt(buyer, t);
  assert.equal(usdtId, t.counterLockId);
  const l = await swapB.getLock(usdtId);
  assert.equal(l.recipient, seller.address);
  assert.equal(l.amount, 5n * USDT);
  assert.ok(l.timelock < quLock.timelock, 'USDT comes back before QU would, so the buyer always has time to claim QU');

  // The seller makes the secret again from the salt and claims USDT; that reveals it on BNB Chain.
  const again = await sellerSecrets(seller, salt, 0, 1);
  assert.equal(again[0].secret, secrets[0].secret);
  await B.ok(asB(seller).claim(usdtId, again[0].secret));
  assert.equal(await usdt.balanceOf(seller.address), 5n * USDT);
  const revealed = await swapB.revealed(secrets[0].hash);

  // Anyone (the buyer's app, a watcher, the seller) claims QU for the buyer with the revealed secret.
  const before = await Q.provider.getBalance(buyer.address);
  const claim = await Q.ok(asQ(mallory).claim(t.quLockId, revealed));
  assert.equal(await Q.provider.getBalance(buyer.address) - before, 1000n * WEI);
  assert.equal(event(claim, ex, 'TradeFilled').args.counterAmount, 5n * USDT);
  assert.equal((await ex.getTrade(t.tradeId)).state, State.Filled);
  assert.equal(await Q.provider.getBalance(ex.target), 0n);
});

test('two buyers with the same hash: the second fails with HashTaken and takes again with the next one', async () => {
  const { offerId, secrets } = await postSellOffer(1000n * WEI, { count: 2 });
  const stale = await ex.nextHashlock(offerId);
  const first = await takeSell(buyer, offerId, 400n * WEI);
  assert.equal(first.hash, stale);
  await reverts(asQ(buyer2).takeSell.staticCall(offerId, 400n * WEI, buyer2.address, stale, BigInt(now(Q) + 4 * HOUR)), 'HashTaken');
  const second = await takeSell(buyer2, offerId, 400n * WEI);
  assert.equal(second.hash, secrets[1].hash);
  assert.equal((await ex.getOffer(offerId)).remaining, 200n * WEI);
  assert.equal(await ex.heldOf(offerId), 200n * WEI);

  // No hash left: the offer cannot be taken until the seller adds more.
  assert.equal(await ex.nextHashlock(offerId), ethers.ZeroHash);
  await reverts(asQ(buyer).takeSell.staticCall(offerId, 200n * WEI, buyer.address, ethers.ZeroHash, BigInt(now(Q) + 4 * HOUR)), 'NoHashLeft');
  const salt2 = ethers.hexlify(ethers.randomBytes(32));
  const more = await sellerSecrets(seller, salt2, 0, 2);
  await reverts(asQ(mallory).addHashlocks.staticCall(offerId, salt2, more.map((s) => s.hash)), 'NotAllowed');
  await reverts(asQ(seller).addHashlocks.staticCall(offerId, salt2, []), 'InvalidOffer');
  await reverts(asQ(seller).addHashlocks.staticCall(offerId, salt2, [secrets[0].hash]), 'HashTaken');
  await reverts(asQ(seller).addHashlocks.staticCall(offerId, salt2, [more[0].hash, more[0].hash]), 'HashTaken');
  await reverts(asQ(seller).addHashlocks.staticCall(offerId, salt2, Array.from({ length: 65 }, () => ethers.hexlify(ethers.randomBytes(32)))), 'InvalidOffer');
  await Q.ok(asQ(seller).addHashlocks(offerId, salt2, more.map((s) => s.hash)));
  const third = await takeSell(buyer, offerId, 200n * WEI);
  assert.equal(third.hash, more[0].hash);
  assert.equal((await ex.getOffer(offerId)).remaining, 0n);
});

test('bad takes are refused: buy-style take on a sell offer, no counter lock id, own offer, too small', async () => {
  const { offerId } = await postSellOffer(1000n * WEI);
  const h = await ex.nextHashlock(offerId);
  await reverts(asQ(buyer).take.staticCall(offerId, 1000n * WEI, buyer.address), 'InvalidTrade');
  await reverts(asQ(buyer).takeSell.staticCall(offerId, 1000n * WEI, buyer.address, h, BigInt(now(Q) + 6 * HOUR)), 'InvalidTrade');
  await reverts(asQ(seller).takeSell.staticCall(offerId, 1000n * WEI, seller.address, h, BigInt(now(Q) + 4 * HOUR)), 'InvalidTrade');
  await reverts(asQ(buyer).takeSell.staticCall(offerId, 50n * WEI, buyer.address, h, BigInt(now(Q) + 4 * HOUR)), 'InvalidTrade');
  await reverts(asQ(buyer).takeSell.staticCall(offerId, 2000n * WEI, buyer.address, h, BigInt(now(Q) + 4 * HOUR)), 'InvalidTrade');
  assert.equal(ex.interface.getFunction('lockFromOffer'), null, 'the seller has no second step any more');
  assert.equal(ex.interface.getFunction('cancelOffer'), null, 'an offer still cannot be cancelled');
  const sell = (hashes, value = WEI) => asQ(seller).postSellOffer.staticCall(WEI, 0n, USDT, B.id, usdt.target, seller.address, now(Q) + HOUR, ethers.ZeroHash, hashes, { value });
  await reverts(sell([]), 'InvalidOffer');
  await reverts(sell([ethers.ZeroHash]), 'HashTaken');
  await reverts(sell([h]), 'HashTaken');
  await reverts(asQ(seller).postSellOffer.staticCall(WEI, 0n, USDT, 999n, usdt.target, seller.address, now(Q) + HOUR, ethers.ZeroHash, [ethers.id('n')], { value: WEI }), 'InvalidOffer');
});

test('the buyer never locks USDT: after 8 h the QU goes back to the offer and the trade fails', async () => {
  const { offerId } = await postSellOffer(1000n * WEI);
  const t = await takeSell(buyer, offerId, 1000n * WEI);
  await reverts(asQ(mallory).release.staticCall(t.tradeId), 'InvalidTrade');
  await Q.mine(7 * HOUR);
  await reverts(asQ(mallory).refund.staticCall(t.quLockId), 'TooEarly');
  await Q.mine(HOUR);
  const r = await Q.ok(asQ(mallory).refund(t.quLockId));
  assert.ok(event(r, ex, 'TradeFailed'));
  assert.equal((await ex.getTrade(t.tradeId)).state, State.Failed);
  assert.equal((await ex.getOffer(offerId)).remaining, 1000n * WEI);
  assert.equal(await ex.heldOf(offerId), 1000n * WEI);
});

test('the seller never claims USDT: the buyer gets USDT back after 5 h, QU returns to the offer after 8 h', async () => {
  const { offerId } = await postSellOffer(1000n * WEI);
  const t = await takeSell(buyer2, offerId, 1000n * WEI);
  const usdtId = await lockUsdt(buyer2, t);
  await reverts(asQ(buyer2).claim.staticCall(t.quLockId, ethers.hexlify(ethers.randomBytes(32))), 'WrongSecret');
  const before = await usdt.balanceOf(buyer2.address);
  await B.mine(Math.max(15, Number(t.timelock) - now(B)));
  await B.ok(asB(mallory).refund(usdtId));
  assert.equal(await usdt.balanceOf(buyer2.address) - before, 5n * USDT);
  await Q.mine(8 * HOUR);
  await Q.ok(asQ(mallory).refund(t.quLockId));
  assert.equal(await ex.heldOf(offerId), 1000n * WEI);
});

test('an offer that expires during a trade: the rest goes back at once, the trade\'s QU after its refund', async () => {
  const salt = ethers.hexlify(ethers.randomBytes(32));
  const secrets = await sellerSecrets(seller, salt, 0, 2);
  const r = await Q.ok(asQ(seller).postSellOffer(1000n * WEI, 0n, USDT / 200n, B.id, usdt.target, seller.address, now(Q) + 2 * HOUR,
    salt, secrets.map((s) => s.hash), { value: 1000n * WEI }));
  const offerId = event(r, ex, 'OfferPosted').args.id;
  const t = await takeSell(buyer, offerId, 600n * WEI);
  await Q.mine(2 * HOUR);
  const start = await Q.provider.getBalance(seller.address);
  await Q.ok(asQ(mallory).closeExpired(offerId));
  assert.equal(await Q.provider.getBalance(seller.address) - start, 400n * WEI);
  await Q.mine(6 * HOUR);
  await Q.ok(asQ(mallory).refund(t.quLockId));
  assert.equal(await Q.provider.getBalance(seller.address) - start, 1000n * WEI);
  assert.equal(await ex.heldOf(offerId), 0n);
});

const TYPES = {
  Take: [
    { name: 'offerId', type: 'uint256' }, { name: 'quAmount', type: 'uint256' }, { name: 'takerCounterAddress', type: 'address' },
    { name: 'hashlock', type: 'bytes32' }, { name: 'counterTimelock', type: 'uint64' }, { name: 'fee', type: 'uint256' },
    { name: 'deadline', type: 'uint256' },
  ],
};
const sign = (w, value) => w.signTypedData({ name: 'Quinvium P2P', version: '2', chainId: Q.id, verifyingContract: ex.target }, TYPES, value);

test('a buyer with no QU only signs the take; the relayer gets its fee from the QU when the trade fills', async () => {
  const poor = ethers.Wallet.createRandom();
  await B.ok(B.connect(admin).sendTransaction({ to: poor.address, value: WEI }));
  await B.ok(usdt.mint(poor.address, 100n * USDT));
  await B.ok(usdt.connect(B.connect(poor)).approve(swapB.target, ethers.MaxUint256));
  const { offerId, secrets } = await postSellOffer(1000n * WEI);
  const hashlock = await ex.nextHashlock(offerId);
  const timelock = BigInt(now(Q) + 15 + 5 * HOUR);
  const counterLockId = await swapB.lockId(poor.address, seller.address, usdt.target, 5n * USDT, hashlock, timelock, ethers.ZeroHash);
  const fee = WEI;
  const deadline = BigInt(now(Q) + HOUR);
  const take = { offerId, quAmount: 1000n * WEI, takerCounterAddress: poor.address, hashlock, counterTimelock: timelock, fee, deadline };
  const sig = await sign(poor, take);
  const args = [poor.address, offerId, take.quAmount, poor.address, hashlock, timelock, fee, deadline];
  await reverts(asQ(mallory).takeFor.staticCall(poor.address, offerId, take.quAmount, poor.address, hashlock, timelock - 60n, fee, deadline, sig), 'BadSignature');
  await reverts(asQ(mallory).takeFor.staticCall(...args, await sign(mallory, take)), 'BadSignature');
  const big = { ...take, fee: 1000n * WEI };
  await reverts(asQ(mallory).takeFor.staticCall(poor.address, offerId, take.quAmount, poor.address, hashlock, timelock, big.fee, deadline, await sign(poor, big)), 'FeeTooHigh');
  const r = await Q.ok(asQ(mallory).takeFor(...args, sig));
  const tradeId = event(r, ex, 'TradeOpened').args.id;
  const quLockId = event(r, ex, 'TradeLocked').args.lockId;
  assert.equal((await ex.getTrade(tradeId)).taker, poor.address);
  assert.equal((await ex.getTrade(tradeId)).counterLockId, counterLockId);

  await B.ok(asB(poor).lock(seller.address, usdt.target, 5n * USDT, hashlock, timelock, ethers.ZeroHash));
  await B.ok(asB(seller).claim(counterLockId, secrets[0].secret));
  const relayerBefore = await Q.provider.getBalance(mallory.address);
  await Q.ok(asQ(seller).claim(quLockId, await swapB.revealed(hashlock)));
  assert.equal(await Q.provider.getBalance(poor.address), 999n * WEI);
  assert.equal(await Q.provider.getBalance(mallory.address) - relayerBefore, WEI);
});

test('buy offers work as before, and a buyer\'s hash cannot be one a sell offer still holds', async () => {
  const { offerId: sellId } = await postSellOffer(1000n * WEI);
  const held = await ex.nextHashlock(sellId);
  const r = await Q.ok(asQ(buyer).postBuyOffer(5000n * WEI, 0n, USDT / 100n, B.id, usdt.target, buyer.address, now(Q) + 24 * HOUR, 7n));
  const offerId = event(r, ex, 'OfferPosted').args.id;
  const tradeId = event(await Q.ok(asQ(seller).take(offerId, 1000n * WEI, seller.address)), ex, 'TradeOpened').args.id;
  await reverts(asQ(buyer).commit.staticCall(tradeId, held), 'HashlockUsed');
  const secret = ethers.hexlify(ethers.randomBytes(32));
  const hash = sha(secret);
  await reverts(asQ(mallory).commit.staticCall(tradeId, hash), 'NotAllowed');
  await Q.ok(asQ(buyer).commit(tradeId, hash));
  const quId = event(await Q.ok(asQ(seller).lock(buyer.address, ethers.ZeroAddress, 1000n * WEI, hash, now(Q) + 6 * HOUR, ethers.ZeroHash, { value: 1000n * WEI })), ex, 'Locked').args.id;
  const claim = await Q.ok(asQ(buyer).claim(quId, secret));
  assert.equal(event(claim, ex, 'TradeFilled').args.counterAmount, 10n * USDT);
  // And a seller cannot later give a hash that a buy-offer trade already used.
  await reverts(asQ(seller).addHashlocks.staticCall(sellId, ethers.ZeroHash, [hash]), 'HashTaken');
});

test('cheats with the USDT lock never match the trade: less USDT, a longer deadline, another recipient', async () => {
  const { offerId, secrets } = await postSellOffer(1000n * WEI);
  const h = await ex.nextHashlock(offerId);
  // The deadline the buyer picks must be 2 to 5 hours away, so QU (8 h) always outlives USDT by 3 hours or more.
  await reverts(asQ(buyer).takeSell.staticCall(offerId, 1000n * WEI, buyer.address, h, BigInt(now(Q) + 15 + 5 * HOUR + 1)), 'InvalidTrade');
  await reverts(asQ(buyer).takeSell.staticCall(offerId, 1000n * WEI, buyer.address, h, BigInt(now(Q) + 15 + 2 * HOUR - 1)), 'InvalidTrade');
  const t = await takeSell(buyer, offerId, 1000n * WEI);
  const lockAs = async (amount, timelock, to = seller.address) => event(await B.ok(asB(buyer).lock(to, usdt.target, amount, t.hash, timelock, t.salt)), swapB, 'Locked').args.id;
  const tiny = await lockAs(1n, t.timelock);
  const longer = await lockAs(t.usdtAmount, t.timelock + 12n * BigInt(HOUR));
  const other = await lockAs(t.usdtAmount, t.timelock, mallory.address);
  for (const id of [tiny, longer, other]) assert.notEqual(id, t.counterLockId);
  assert.equal(await sellerMayClaim(t.tradeId), false, 'none of them is the trade\'s lock, so the seller does not reveal the secret');
  // Without the secret the buyer cannot take the QU; it returns to the offer after 8 h and the cheat's USDT returns too.
  await reverts(asQ(buyer).claim.staticCall(t.quLockId, ethers.hexlify(ethers.randomBytes(32))), 'WrongSecret');
  await Q.mine(8 * HOUR);
  await Q.ok(asQ(mallory).refund(t.quLockId));
  assert.equal(await ex.heldOf(offerId), 1000n * WEI);
  // The right lock: the seller's check passes, and the hash is spent, so the secret never opens anything else.
  assert.equal((await ex.getTrade(t.tradeId)).state, State.Failed);
  assert.notEqual(await ex.nextHashlock(offerId), secrets[0].hash);
});

test('the seller\'s app claims only the right lock, and not in its last hour', async () => {
  const { offerId } = await postSellOffer(1000n * WEI);
  const t = await takeSell(buyer, offerId, 1000n * WEI);
  assert.equal(await sellerMayClaim(t.tradeId), false, 'nothing is locked yet');
  await lockUsdt(buyer, t);
  assert.equal(await sellerMayClaim(t.tradeId), true);
  await B.mine(Number(t.timelock) - now(B) - HOUR + 60);
  assert.equal(await sellerMayClaim(t.tradeId), false, 'too close to the end: the claim could miss it and still show the secret');
});

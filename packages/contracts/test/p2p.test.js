// P2P exchange on two real chains: QU on Quinvium for test USDT on a second chain standing in for BNB Chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { ethers } from 'ethers';
import { WEI, artifacts, makeChain } from '../../bridge/test/helpers/chains.js';

const people = Array.from({ length: 4 }, () => ethers.Wallet.createRandom());
const [admin, seller, buyer, mallory] = people;
const Q = makeChain(52411n, 'quinvium', people);
const B = makeChain(52412n, 'bnb', people);
const HOUR = 3600;
const USDT = 10n ** 18n; // USDT on BNB Chain has 18 decimals
const iface = new ethers.Interface([...artifacts.P2PExchange.abi]);
const reverts = (pending, name) => assert.rejects(pending, (e) => { assert.equal(iface.parseError(e.data ?? e.info?.error?.data)?.name, name); return true; });
const State = { None: 0n, Reserved: 1n, Locked: 2n, Filled: 3n, Failed: 4n, Released: 5n };

let ex; let swapB; let usdt;
const secret = () => {
  const s = randomBytes(32);
  return { secret: ethers.hexlify(s), hash: `0x${createHash('sha256').update(s).digest('hex')}` };
};
const now = (side) => side.state.clock;
const event = (receipt, contract, name) => receipt.logs.map((l) => { try { return contract.interface.parseLog(l); } catch { return null; } }).find((e) => e?.name === name);

test.before(async () => {
  await Q.start();
  await B.start();
  ex = await Q.deploy('P2PExchange', admin);
  // Offers hold their QU until they expire, so the seller needs more than one wallet's start.
  await Q.ok(Q.connect(admin).sendTransaction({ to: seller.address, value: 9000n * WEI }));
  await Q.ok(Q.connect(mallory).sendTransaction({ to: seller.address, value: 5000n * WEI }));
  swapB = await B.deploy('AtomicSwap', admin);
  usdt = await B.deploy('StableToken', admin, 'Tether USD', 'USDT', 18, admin.address);
  await B.ok(usdt.configureMinter(admin.address, 10n ** 30n));
  await B.ok(usdt.mint(buyer.address, 1000n * USDT));
  await B.ok(usdt.connect(B.connect(buyer)).approve(swapB.target, ethers.MaxUint256));
});

test.after(async () => { await Q.stop(); await B.stop(); });

const asQ = (w) => ex.connect(Q.connect(w));
const asB = (w) => swapB.connect(B.connect(w));

async function postSellOffer(amount = 1000n * WEI, price = USDT / 200n) {
  const r = await Q.ok(asQ(seller).postSellOffer(amount, 100n * WEI, price, B.id, usdt.target, seller.address, now(Q) + 7 * 24 * HOUR, { value: amount }));
  return event(r, ex, 'OfferPosted').args.id;
}

/** The seller locks the QU of a trade out of the offer; returns the lock id. */
async function lockQu(tradeId, hours = 6) {
  const r = await Q.ok(asQ(seller).lockFromOffer(tradeId, now(Q) + hours * HOUR, ethers.ZeroHash));
  assert.ok(event(r, ex, 'TradeLocked'));
  return event(r, ex, 'Locked').args.id;
}

test('a whole swap: offer, USDT locked, QU locked, both claimed; only now it counts for the chart', async () => {
  const offerId = await postSellOffer();
  const s = secret();
  // 1–2: the buyer takes the offer with the hash of a secret and locks USDT with the longer deadline.
  const taken = await Q.ok(asQ(buyer).take(offerId, 1000n * WEI, buyer.address, s.hash));
  const tradeId = event(taken, ex, 'TradeOpened').args.id;
  const trade = await ex.getTrade(tradeId);
  assert.equal(trade.counterAmount, 5n * USDT);
  assert.equal(trade.state, State.Reserved);
  assert.equal((await ex.getOffer(offerId)).remaining, 0n);
  const usdtLock = await B.ok(asB(buyer).lock(seller.address, usdt.target, trade.counterAmount, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash));
  const usdtId = event(usdtLock, swapB, 'Locked').args.id;
  assert.equal(await usdt.balanceOf(swapB.target), 5n * USDT);

  // 3: the seller checks the USDT lock and locks QU for the buyer with the shorter deadline.
  const l = await swapB.getLock(usdtId);
  assert.equal(l.recipient, seller.address);
  assert.equal(l.hashlock, s.hash);
  assert.equal(await Q.provider.getBalance(ex.target), 1000n * WEI, 'the offer holds its QU from the start');
  await reverts(asQ(mallory).lockFromOffer.staticCall(tradeId, now(Q) + 6 * HOUR, ethers.ZeroHash), 'NotAllowed');
  const quId = await lockQu(tradeId);
  const quLock = await ex.getLock(quId);
  assert.equal(quLock.sender, ex.target);
  assert.equal(quLock.recipient, buyer.address);
  assert.equal(await ex.heldOf(offerId), 0n);
  assert.equal((await ex.getTrade(tradeId)).state, State.Locked);

  // 4: the buyer claims QU with the secret; the secret becomes public and the trade is filled.
  const before = await Q.provider.getBalance(buyer.address);
  const claim = await Q.ok(asQ(mallory).claim(quId, s.secret)); // anyone may send it, the coins go to the buyer
  assert.equal(await Q.provider.getBalance(buyer.address) - before, 1000n * WEI);
  const filled = event(claim, ex, 'TradeFilled');
  assert.equal(filled.args.quAmount, 1000n * WEI);
  assert.equal(filled.args.counterAmount, 5n * USDT);
  assert.equal(filled.args.counterToken, usdt.target);
  assert.equal((await ex.getTrade(tradeId)).state, State.Filled);

  // 5: the seller reads the secret from Quinvium and claims USDT.
  const revealed = event(claim, ex, 'Claimed').args.secret;
  await B.ok(asB(seller).claim(usdtId, revealed));
  assert.equal(await usdt.balanceOf(seller.address), 5n * USDT);
  assert.equal(await usdt.balanceOf(swapB.target), 0n);
  assert.equal(await Q.provider.getBalance(ex.target), 0n, 'nothing is left once the offer is sold');
});

test('the seller never locks QU: the reservation is released and the buyer gets USDT back after 12 h', async () => {
  const offerId = await postSellOffer(2000n * WEI);
  const s = secret();
  const tradeId = event(await Q.ok(asQ(buyer).take(offerId, 2000n * WEI, buyer.address, s.hash)), ex, 'TradeOpened').args.id;
  const usdtId = event(await B.ok(asB(buyer).lock(seller.address, usdt.target, 10n * USDT, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash)), swapB, 'Locked').args.id;

  await reverts(asQ(mallory).release.staticCall(tradeId), 'TooEarly');
  await Q.mine(2 * HOUR);
  await Q.ok(asQ(mallory).release(tradeId));
  assert.equal((await ex.getTrade(tradeId)).state, State.Released);
  assert.equal((await ex.getOffer(offerId)).remaining, 2000n * WEI, 'the offer has its amount back');
  assert.equal(await ex.heldOf(offerId), 2000n * WEI);

  const before = await usdt.balanceOf(buyer.address);
  await reverts(asB(buyer).refund.staticCall(usdtId), 'TooEarly');
  await B.mine(12 * HOUR);
  await reverts(asB(seller).claim.staticCall(usdtId, s.secret), 'Expired');
  await B.ok(asB(mallory).refund(usdtId));
  assert.equal(await usdt.balanceOf(buyer.address) - before, 10n * USDT);
});

test('the buyer never claims QU: the seller gets QU back after 6 h and the trade does not count', async () => {
  const offerId = await postSellOffer(3000n * WEI);
  const s = secret();
  const tradeId = event(await Q.ok(asQ(buyer).take(offerId, 3000n * WEI, buyer.address, s.hash)), ex, 'TradeOpened').args.id;
  const quId = await lockQu(tradeId);
  await reverts(asQ(seller).refund.staticCall(quId), 'TooEarly');
  await reverts(asQ(buyer).claim.staticCall(quId, ethers.hexlify(randomBytes(32))), 'WrongSecret');
  await Q.mine(6 * HOUR);
  const before = await Q.provider.getBalance(seller.address);
  const r = await Q.ok(asQ(mallory).refund(quId));
  assert.ok(event(r, ex, 'TradeFailed'));
  assert.ok(!event(r, ex, 'TradeFilled'));
  assert.equal(await Q.provider.getBalance(seller.address), before, 'the QU goes back to the offer, not to the wallet');
  assert.equal((await ex.getTrade(tradeId)).state, State.Failed);
  assert.equal((await ex.getOffer(offerId)).remaining, 3000n * WEI);
  assert.equal(await ex.heldOf(offerId), 3000n * WEI);
  await reverts(asQ(buyer).claim.staticCall(quId, s.secret), 'WrongState');
});

test('a buy offer: the seller takes it, the maker gives the hash later', async () => {
  await reverts(asQ(buyer).postBuyOffer.staticCall(5000n * WEI, 0n, USDT / 100n, B.id, usdt.target, buyer.address, now(Q) + 24 * HOUR, 0n), 'InvalidOffer');
  const r = await Q.ok(asQ(buyer).postBuyOffer(5000n * WEI, 0n, USDT / 100n, B.id, usdt.target, buyer.address, now(Q) + 24 * HOUR, 7n));
  const offerId = event(r, ex, 'OfferPosted').args.id;
  assert.equal(await ex.counterDepositOf(offerId), 7n);
  await reverts(asQ(buyer).lockFromOffer.staticCall(1n, now(Q) + HOUR, ethers.ZeroHash), 'NotAllowed');
  await reverts(asQ(seller).take.staticCall(offerId, 5000n * WEI, seller.address, secret().hash), 'InvalidTrade');
  const tradeId = event(await Q.ok(asQ(seller).take(offerId, 1000n * WEI, seller.address, ethers.ZeroHash)), ex, 'TradeOpened').args.id;
  const s = secret();
  await reverts(asQ(mallory).commit.staticCall(tradeId, s.hash), 'NotAllowed');
  await Q.ok(asQ(buyer).commit(tradeId, s.hash));
  await reverts(asQ(buyer).commit.staticCall(tradeId, secret().hash), 'InvalidTrade');
  const quId = event(await Q.ok(asQ(seller).lock(buyer.address, ethers.ZeroAddress, 1000n * WEI, s.hash, now(Q) + 6 * HOUR, ethers.ZeroHash, { value: 1000n * WEI })), ex, 'Locked').args.id;
  const claim = await Q.ok(asQ(buyer).claim(quId, s.secret));
  assert.equal(event(claim, ex, 'TradeFilled').args.counterAmount, 10n * USDT);
});

test('a QU lock with the wrong amount or the wrong people is not tied to the trade', async () => {
  const offerId = await postSellOffer(1000n * WEI);
  const s = secret();
  const tradeId = event(await Q.ok(asQ(buyer).take(offerId, 1000n * WEI, buyer.address, s.hash)), ex, 'TradeOpened').args.id;
  const fake = await Q.ok(asQ(mallory).lock(buyer.address, ethers.ZeroAddress, 1000n * WEI, s.hash, now(Q) + HOUR, ethers.ZeroHash, { value: 1000n * WEI }));
  assert.ok(!event(fake, ex, 'TradeLocked'));
  const less = await Q.ok(asQ(seller).lock(buyer.address, ethers.ZeroAddress, 999n * WEI, s.hash, now(Q) + HOUR, ethers.ZeroHash, { value: 999n * WEI }));
  assert.ok(!event(less, ex, 'TradeLocked'));
  // On a sell offer even the seller's own lock from the wallet does not count: the QU has to come out of the offer.
  const wallet = await Q.ok(asQ(seller).lock(buyer.address, ethers.ZeroAddress, 1000n * WEI, s.hash, now(Q) + HOUR, ethers.ZeroHash, { value: 1000n * WEI }));
  assert.ok(!event(wallet, ex, 'TradeLocked'));
  assert.equal((await ex.getTrade(tradeId)).state, State.Reserved);
  // Claiming a lock that is not the trade's does not fill the trade.
  const claim = await Q.ok(asQ(buyer).claim(event(less, ex, 'Locked').args.id, s.secret));
  assert.ok(!event(claim, ex, 'TradeFilled'));
});

test('offers and locks refuse bad input', async () => {
  const t = now(Q);
  const sell = (amount, min, chain, until, value = amount) => asQ(seller).postSellOffer.staticCall(amount, min, 1n, chain, usdt.target, seller.address, until, { value });
  await reverts(sell(0n, 0n, B.id, t + HOUR), 'InvalidOffer');
  await reverts(sell(WEI, 0n, Q.id, t + HOUR), 'InvalidOffer');
  await reverts(sell(WEI, 2n * WEI, B.id, t + HOUR), 'InvalidOffer');
  await reverts(sell(WEI, 0n, B.id, t + 91 * 24 * HOUR), 'InvalidOffer');
  await reverts(sell(WEI, 0n, B.id, t + HOUR, WEI - 1n), 'InvalidOffer');
  await reverts(sell(WEI, 0n, B.id, t + HOUR, 0n), 'InvalidOffer');
  await reverts(Q.connect(seller).call({ to: ex.target, value: WEI }), 'NotAllowed');
  const offerId = await postSellOffer(5000n * WEI);
  await reverts(asQ(seller).take.staticCall(offerId, 1000n * WEI, seller.address, secret().hash), 'InvalidTrade');
  await reverts(asQ(buyer).take.staticCall(offerId, 50n * WEI, buyer.address, secret().hash), 'InvalidTrade');
  await reverts(asQ(buyer).take.staticCall(offerId, 6000n * WEI, buyer.address, secret().hash), 'InvalidTrade');
  await reverts(asQ(buyer).take.staticCall(offerId, 1000n * WEI, buyer.address, ethers.ZeroHash), 'InvalidTrade');
  const used = secret();
  await Q.ok(asQ(buyer).take(offerId, 1000n * WEI, buyer.address, used.hash));
  await reverts(asQ(buyer).take.staticCall(offerId, 1000n * WEI, buyer.address, used.hash), 'HashlockUsed');
  assert.equal(ex.interface.getFunction('cancelOffer'), null, 'an offer cannot be cancelled');
  await reverts(asQ(seller).closeExpired.staticCall(offerId), 'TooEarly');

  const h = secret().hash;
  await reverts(asQ(seller).lock.staticCall(buyer.address, ethers.ZeroAddress, WEI, h, t + 31 * 24 * HOUR, ethers.ZeroHash, { value: WEI }), 'InvalidLock');
  await reverts(asQ(seller).lock.staticCall(buyer.address, ethers.ZeroAddress, WEI, h, t + HOUR, ethers.ZeroHash, { value: WEI - 1n }), 'InvalidLock');
  await reverts(asQ(seller).lock.staticCall(seller.address, ethers.ZeroAddress, WEI, h, t + HOUR, ethers.ZeroHash, { value: WEI }), 'InvalidLock');
  await reverts(asQ(seller).lock.staticCall(buyer.address, ethers.ZeroAddress, WEI, ethers.ZeroHash, t + HOUR, ethers.ZeroHash, { value: WEI }), 'InvalidLock');
  await Q.ok(asQ(seller).lock(buyer.address, ethers.ZeroAddress, WEI, h, t + HOUR, ethers.ZeroHash, { value: WEI }));
  await reverts(asQ(seller).lock.staticCall(buyer.address, ethers.ZeroAddress, WEI, h, t + HOUR, ethers.ZeroHash, { value: WEI }), 'LockExists');
});

test('the open order book is readable in pages and expired offers can be closed by anyone', async () => {
  const before = Number(await ex.openOfferCount());
  const ids = [];
  for (let i = 0; i < 5; i++) ids.push(await postSellOffer(100n * WEI + BigInt(i) * WEI));
  assert.equal(Number(await ex.openOfferCount()), before + 5);
  const [pageIds, list] = await ex.openOffers(before, 3);
  assert.deepEqual(pageIds.map(Number), ids.slice(0, 3).map(Number));
  assert.equal(list[2].remaining, 102n * WEI);
  assert.equal((await ex.openOffers(before + 4, 10))[0].length, 1);
  assert.equal((await ex.openOffers(before + 50, 10))[0].length, 0);

  await reverts(asQ(mallory).closeExpired.staticCall(ids[0]), 'TooEarly');
  await Q.mine(8 * 24 * HOUR);
  const back = await Q.provider.getBalance(seller.address);
  await Q.ok(asQ(mallory).closeExpired(ids[1]));
  assert.equal(await Q.provider.getBalance(seller.address) - back, 101n * WEI, 'the QU nobody took goes back to the maker');
  assert.equal(await ex.heldOf(ids[1]), 0n);
  const all = (await ex.openOffers(0, 1000))[0].map(Number);
  assert.ok(!all.includes(Number(ids[1])) && all.includes(Number(ids[4])), 'the last id moved into the freed slot');
  assert.equal(all.length, before + 4);
  await Q.ok(asQ(mallory).closeExpired(ids[0]));
  await reverts(asQ(mallory).closeExpired.staticCall(ids[0]), 'OfferClosed');
  assert.ok(!(await ex.openOffers(0, 1000))[0].map(Number).includes(Number(ids[0])));
  assert.equal((await ex.getOffer(ids[0])).open, false);
});

test('the buyer reports the lock on the other chain; the seller gets more time and the secret is readable with one call', async () => {
  const offerId = await postSellOffer(1000n * WEI);
  const s = secret();
  const tradeId = event(await Q.ok(asQ(buyer).take(offerId, 1000n * WEI, buyer.address, s.hash)), ex, 'TradeOpened').args.id;
  const usdtId = event(await B.ok(asB(buyer).lock(seller.address, usdt.target, 5n * USDT, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash)), swapB, 'Locked').args.id;
  await reverts(asQ(mallory).reportCounterLock.staticCall(tradeId, usdtId), 'NotAllowed');
  await reverts(asQ(buyer).reportCounterLock.staticCall(tradeId, ethers.ZeroHash), 'InvalidTrade');
  await Q.ok(asQ(buyer).reportCounterLock(tradeId, usdtId));
  assert.equal((await ex.getTrade(tradeId)).counterLockId, usdtId);
  await Q.mine(2 * HOUR + 60);
  await reverts(asQ(mallory).release.staticCall(tradeId), 'TooEarly');
  const quId = await lockQu(tradeId);
  await reverts(asQ(buyer).reportCounterLock.staticCall(tradeId, usdtId), 'InvalidTrade');
  assert.equal(await ex.revealed(s.hash), ethers.ZeroHash);
  await Q.ok(asQ(buyer).claim(quId, s.secret));
  assert.equal(await ex.revealed(s.hash), s.secret);
  await B.ok(asB(seller).claim(usdtId, await ex.revealed(s.hash)));
  assert.equal(await swapB.revealed(s.hash), s.secret);
});

test('each address can read its own offers and trades, newest first', async () => {
  const [before] = await ex.userTrades(seller.address, ethers.MaxUint256, 1000n);
  const offerId = await postSellOffer(1000n * WEI);
  const tradeId = event(await Q.ok(asQ(buyer).take(offerId, 1000n * WEI, buyer.address, secret().hash)), ex, 'TradeOpened').args.id;
  const [ids, total] = await ex.userTrades(seller.address, ethers.MaxUint256, 2n);
  assert.equal(total, BigInt(before.length) + 1n);
  assert.equal(ids[0], tradeId);
  assert.equal((await ex.userTrades(buyer.address, ethers.MaxUint256, 1n))[0][0], tradeId);
  assert.equal((await ex.userOffers(seller.address, ethers.MaxUint256, 1n))[0][0], offerId);
  const [older] = await ex.userTrades(seller.address, total - 1n, 1000n);
  assert.equal(older.length, Number(total) - 1);
  assert.ok(!older.includes(tradeId));
  assert.equal((await ex.userTrades(mallory.address, ethers.MaxUint256, 10n))[1], 0n);
});

// A buyer with no QU signs the Quinvium steps; the seller (or anyone) sends them and gets the signed fee from the buyer's QU.
const TYPES = {
  Take: [
    { name: 'offerId', type: 'uint256' }, { name: 'quAmount', type: 'uint256' }, { name: 'takerCounterAddress', type: 'address' },
    { name: 'hashlock', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' },
  ],
  ReportCounterLock: [
    { name: 'tradeId', type: 'uint256' }, { name: 'counterLockId', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' },
  ],
  Claim: [{ name: 'lockId', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' }],
};
const sign = (w, type, value) => w.signTypedData({ name: 'Quinvium P2P', version: '1', chainId: Q.id, verifyingContract: ex.target }, { [type]: TYPES[type] }, value);

test('a buyer with no QU only signs: the seller sends take, report and claim and gets the fees from the QU', async () => {
  const poor = ethers.Wallet.createRandom();
  await B.ok(B.connect(admin).sendTransaction({ to: poor.address, value: WEI }));
  await B.ok(usdt.mint(poor.address, 100n * USDT));
  await B.ok(usdt.connect(B.connect(poor)).approve(swapB.target, ethers.MaxUint256));
  assert.equal(await Q.provider.getBalance(poor.address), 0n);

  const offerId = await postSellOffer(2000n * WEI); // half stays on offer, so a replayed take fails on the hash, not the amount
  const s = secret();
  const deadline = now(Q) + HOUR;
  const fee = WEI / 100n;
  const take = { offerId, quAmount: 1000n * WEI, takerCounterAddress: poor.address, hashlock: s.hash, fee, deadline };
  const takeSig = await sign(poor, 'Take', take);
  const takeArgs = [poor.address, offerId, take.quAmount, poor.address, s.hash, fee, deadline];

  // Someone else's signature, a changed fee or an old signature do not pass.
  await reverts(asQ(seller).takeFor.staticCall(...takeArgs, await sign(mallory, 'Take', take)), 'BadSignature');
  await reverts(asQ(seller).takeFor.staticCall(poor.address, offerId, take.quAmount, poor.address, s.hash, 2n * fee, deadline, takeSig), 'BadSignature');
  const big = { ...take, fee: 1000n * WEI };
  await reverts(asQ(seller).takeFor.staticCall(poor.address, offerId, take.quAmount, poor.address, s.hash, big.fee, deadline, await sign(poor, 'Take', big)), 'FeeTooHigh');

  const taken = await Q.ok(asQ(seller).takeFor(...takeArgs, takeSig));
  const tradeId = event(taken, ex, 'TradeOpened').args.id;
  assert.equal((await ex.getTrade(tradeId)).taker, poor.address);
  const [sellerSide, buyerSide] = await ex.partiesOf(tradeId);
  assert.equal(sellerSide, seller.address);
  assert.equal(buyerSide, poor.address);
  await reverts(asQ(mallory).takeFor.staticCall(...takeArgs, takeSig), 'HashlockUsed');

  const usdtId = event(await B.ok(asB(poor).lock(seller.address, usdt.target, 5n * USDT, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash)), swapB, 'Locked').args.id;
  const report = { tradeId, counterLockId: usdtId, fee, deadline };
  const reportSig = await sign(poor, 'ReportCounterLock', report);
  await Q.ok(asQ(mallory).reportCounterLockFor(tradeId, usdtId, fee, deadline, reportSig)); // anyone may send it
  assert.equal((await ex.getTrade(tradeId)).counterLockId, usdtId);
  await reverts(asQ(mallory).reportCounterLockFor.staticCall(tradeId, usdtId, fee, deadline, reportSig), 'InvalidTrade');

  const quId = await lockQu(tradeId);
  const claimDeadline = now(Q) + HOUR;
  const claimSig = await sign(poor, "Claim", { lockId: quId, fee, deadline: claimDeadline });
  const sellerBefore = await Q.provider.getBalance(seller.address);
  const malloryBefore = await Q.provider.getBalance(mallory.address);
  const claim = await Q.ok(asQ(seller).claimFor(quId, s.secret, fee, claimDeadline, claimSig));
  assert.ok(event(claim, ex, 'TradeFilled'));
  assert.equal(await Q.provider.getBalance(poor.address), 1000n * WEI - 3n * fee, 'the buyer pays the three fees out of the QU, nothing else');
  assert.equal(await Q.provider.getBalance(mallory.address) - malloryBefore, fee);
  const gas = claim.gasUsed * claim.gasPrice;
  assert.equal(await Q.provider.getBalance(seller.address) - sellerBefore + gas, 2n * fee);
  assert.deepEqual((await ex.relayFeesOf(tradeId)).map((f) => [f.relayer, f.amount]), [[seller.address, fee], [mallory.address, fee], [seller.address, fee]]);

  // The seller claims USDT with the secret revealed on Quinvium.
  await B.ok(asB(seller).claim(usdtId, await ex.revealed(s.hash)));
});

test('a plain claim by anyone still pays the fees of earlier signed steps; expired signatures do not pass', async () => {
  const poor = ethers.Wallet.createRandom();
  const offerId = await postSellOffer(500n * WEI);
  const s = secret();
  const fee = WEI;
  const deadline = now(Q) + HOUR;
  const take = { offerId, quAmount: 500n * WEI, takerCounterAddress: poor.address, hashlock: s.hash, fee, deadline };
  const sig = await sign(poor, 'Take', take);
  const tradeId = event(await Q.ok(asQ(mallory).takeFor(poor.address, offerId, take.quAmount, poor.address, s.hash, fee, deadline, sig)), ex, 'TradeOpened').args.id;

  const late = { tradeId, counterLockId: ethers.id('x'), fee, deadline: now(Q) + 60 };
  const lateSig = await sign(poor, 'ReportCounterLock', late);
  await Q.mine(120);
  await reverts(asQ(seller).reportCounterLockFor.staticCall(tradeId, late.counterLockId, fee, late.deadline, lateSig), 'SignatureExpired');
  // A take signed for a buy offer is refused: there the taker sells QU and has to own it.
  await reverts(asQ(seller).takeFor.staticCall(poor.address, offerId, take.quAmount, poor.address, ethers.ZeroHash, fee, deadline,
    await sign(poor, 'Take', { ...take, hashlock: ethers.ZeroHash })), 'InvalidTrade');

  const quId = await lockQu(tradeId);
  const before = await Q.provider.getBalance(mallory.address);
  await Q.ok(asQ(seller).claim(quId, s.secret));
  assert.equal(await Q.provider.getBalance(poor.address), 499n * WEI);
  assert.equal(await Q.provider.getBalance(mallory.address) - before, fee);
  assert.equal((await ex.getTrade(tradeId)).state, State.Filled);
});

test('nodes carry the signed steps: the buyer hands a call to a node, the seller reads it there and sends it', async () => {
  const poor = ethers.Wallet.createRandom();
  const offerId = await postSellOffer(700n * WEI);
  const s = secret();
  const fee = WEI / 10n;
  const deadline = now(Q) + HOUR;
  const take = { offerId, quAmount: 700n * WEI, takerCounterAddress: poor.address, hashlock: s.hash, fee, deadline };
  const data = ex.interface.encodeFunctionData('takeFor', [poor.address, offerId, take.quAmount, poor.address, s.hash, fee, deadline, await sign(poor, 'Take', take)]);

  // A node refuses what is not one of the three calls or would revert now.
  await assert.rejects(Q.provider.send('quinvium_sendSignedCall', [{ to: ex.target, data: ex.interface.encodeFunctionData('closeExpired', [offerId]) }]));
  const forged = ex.interface.encodeFunctionData('takeFor', [poor.address, offerId, take.quAmount, poor.address, s.hash, fee, deadline, await sign(mallory, 'Take', take)]);
  await assert.rejects(Q.provider.send('quinvium_sendSignedCall', [{ to: ex.target, data: forged }]));

  const key = await Q.provider.send('quinvium_sendSignedCall', [{ to: ex.target, data }]);
  assert.match(key, /^0x[0-9a-f]{64}$/);
  assert.equal(await Q.provider.send('quinvium_sendSignedCall', [{ to: ex.target, data }]), null, 'a known call is not added twice');
  const waiting = await Q.provider.send('quinvium_signedCalls', [ex.target]);
  assert.equal(waiting.length, 1);
  assert.equal(waiting[0].data, data);
  assert.equal(waiting[0].deadline, deadline);

  const r = await Q.ok(Q.connect(seller).sendTransaction({ to: waiting[0].to, data: waiting[0].data }));
  assert.equal((await ex.getTrade(event(r, ex, 'TradeOpened').args.id)).taker, poor.address);
});

test('after an offer closes, what its running trades reserved goes to the maker: a released trade and a refunded lock', async () => {
  const r = await Q.ok(asQ(seller).postSellOffer(600n * WEI, 0n, USDT / 200n, B.id, usdt.target, seller.address, now(Q) + 3 * HOUR, { value: 600n * WEI }));
  const offerId = event(r, ex, 'OfferPosted').args.id;
  const a = secret();
  const b = secret();
  const released = event(await Q.ok(asQ(buyer).take(offerId, 100n * WEI, buyer.address, a.hash)), ex, 'TradeOpened').args.id;
  const refunded = event(await Q.ok(asQ(buyer).take(offerId, 200n * WEI, buyer.address, b.hash)), ex, 'TradeOpened').args.id;
  const lockId = await lockQu(refunded, 4);
  await Q.mine(3 * HOUR);
  const start = await Q.provider.getBalance(seller.address);
  await Q.ok(asQ(mallory).closeExpired(offerId));
  assert.equal(await Q.provider.getBalance(seller.address) - start, 300n * WEI, 'only what nobody took');
  assert.equal(await ex.heldOf(offerId), 100n * WEI, 'the reserved trade keeps its QU');
  await Q.ok(asQ(mallory).release(released));
  assert.equal(await Q.provider.getBalance(seller.address) - start, 400n * WEI);
  await Q.mine(2 * HOUR);
  await Q.ok(asQ(mallory).refund(lockId));
  assert.equal(await Q.provider.getBalance(seller.address) - start, 600n * WEI, 'the refunded lock goes to the maker of the closed offer');
  assert.equal(await ex.heldOf(offerId), 0n);
});

// The other chain: P2PVault is an AtomicSwap with deposits that pay for buy offers.
let vault;
const asV = (w) => vault.connect(B.connect(w));
const vIface = new ethers.Interface(artifacts.P2PVault.abi);
const vReverts = (pending, name) => assert.rejects(pending, (e) => { assert.equal(vIface.parseError(e.data ?? e.info?.error?.data)?.name, name); return true; });

test('a buy offer paid by a deposit in P2PVault: locked until it expires, the swap lock comes out of it, a refund returns to it', async () => {
  vault = await B.deploy('P2PVault', admin);
  await B.ok(usdt.connect(B.connect(buyer)).approve(vault.target, ethers.MaxUint256));
  // In this test the two chains keep separate clocks; for real the deposit unlocks no earlier than the offer expires.
  const until = now(Q) + 24 * HOUR;
  const unlock = now(B) + 24 * HOUR;
  await vReverts(asV(buyer).deposit.staticCall(usdt.target, 0n, now(B) + HOUR), 'InvalidDeposit');
  await vReverts(asV(buyer).deposit.staticCall(usdt.target, USDT, now(B) + 92 * 24 * HOUR), 'InvalidDeposit');
  const d = await B.ok(asV(buyer).deposit(usdt.target, 30n * USDT, unlock));
  const depositId = event(d, vault, 'Deposited').args.id;
  assert.deepEqual([...(await vault.getDeposit(depositId))], [buyer.address, usdt.target, 30n * USDT, BigInt(unlock)]);
  assert.deepEqual((await vault.userDeposits(buyer.address, ethers.MaxUint256, 10n))[0].map(Number), [Number(depositId)]);
  await vReverts(asV(buyer).withdraw.staticCall(depositId), 'TooEarly');
  await vReverts(asV(mallory).withdraw.staticCall(depositId), 'InvalidDeposit');

  // The offer on Quinvium names the deposit; the seller takes it, the maker commits and locks USDT out of the deposit.
  const offerId = event(await Q.ok(asQ(buyer).postBuyOffer(3000n * WEI, 0n, USDT / 100n, B.id, usdt.target, buyer.address, until, depositId)), ex, 'OfferPosted').args.id;
  assert.equal(await ex.counterDepositOf(offerId), depositId);
  const tradeId = event(await Q.ok(asQ(seller).take(offerId, 1000n * WEI, seller.address, ethers.ZeroHash)), ex, 'TradeOpened').args.id;
  const s = secret();
  await Q.ok(asQ(buyer).commit(tradeId, s.hash));
  await vReverts(asV(mallory).lockFromDeposit.staticCall(depositId, seller.address, 10n * USDT, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash), 'InvalidDeposit');
  await vReverts(asV(buyer).lockFromDeposit.staticCall(depositId, seller.address, 31n * USDT, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash), 'InvalidDeposit');
  const l = await B.ok(asV(buyer).lockFromDeposit(depositId, seller.address, 10n * USDT, s.hash, now(B) + 12 * HOUR, ethers.ZeroHash));
  const usdtId = event(l, vault, 'Locked').args.id;
  const lock = await vault.getLock(usdtId);
  assert.equal(lock.sender, vault.target);
  assert.equal(lock.recipient, seller.address);
  assert.equal(lock.amount, 10n * USDT);
  assert.equal((await vault.getDeposit(depositId)).amount, 20n * USDT);

  // The seller locks QU from the wallet, the maker claims it, the seller claims the USDT with the revealed secret.
  await Q.ok(asQ(buyer).reportCounterLock(tradeId, usdtId));
  const quId = event(await Q.ok(asQ(seller).lock(buyer.address, ethers.ZeroAddress, 1000n * WEI, s.hash, now(Q) + 6 * HOUR, ethers.ZeroHash, { value: 1000n * WEI })), ex, 'Locked').args.id;
  await Q.ok(asQ(buyer).claim(quId, s.secret));
  const before = await usdt.balanceOf(seller.address);
  await B.ok(asV(seller).claim(usdtId, await ex.revealed(s.hash)));
  assert.equal(await usdt.balanceOf(seller.address) - before, 10n * USDT);

  // A second swap lock that nobody claims goes back to the deposit, not to the wallet.
  const t = secret();
  const other = event(await B.ok(asV(buyer).lockFromDeposit(depositId, seller.address, 5n * USDT, t.hash, now(B) + HOUR, ethers.ZeroHash)), vault, 'Locked').args.id;
  await B.mine(2 * HOUR);
  const wallet = await usdt.balanceOf(buyer.address);
  await B.ok(asV(mallory).refund(other));
  assert.equal(await usdt.balanceOf(buyer.address), wallet);
  assert.equal((await vault.getDeposit(depositId)).amount, 20n * USDT);

  // After the unlock time the owner takes the rest.
  await B.mine(24 * HOUR);
  await B.ok(asV(buyer).withdraw(depositId));
  assert.equal(await usdt.balanceOf(buyer.address) - wallet, 20n * USDT);
  assert.equal((await vault.getDeposit(depositId)).amount, 0n);
  assert.equal(await usdt.balanceOf(vault.target), 0n);
});

test('P2PVault works as a plain AtomicSwap and holds BNB deposits too; nobody can send it coins outside a deposit', async () => {
  const s = secret();
  const plain = event(await B.ok(usdt.connect(B.connect(buyer)).approve(vault.target, ethers.MaxUint256).then(() => asV(buyer).lock(seller.address, usdt.target, USDT, s.hash, now(B) + HOUR, ethers.ZeroHash))), vault, 'Locked').args.id;
  await B.ok(asV(seller).claim(plain, s.secret));
  const until = now(B) + HOUR;
  await vReverts(asV(buyer).deposit.staticCall(ethers.ZeroAddress, WEI, until, { value: WEI - 1n }), 'InvalidDeposit');
  const id = event(await B.ok(asV(buyer).deposit(ethers.ZeroAddress, WEI, until, { value: WEI })), vault, 'Deposited').args.id;
  const t = secret();
  const lockId = event(await B.ok(asV(buyer).lockFromDeposit(id, seller.address, WEI / 2n, t.hash, now(B) + HOUR / 2, ethers.ZeroHash)), vault, 'Locked').args.id;
  await B.mine(HOUR);
  await B.ok(asV(mallory).refund(lockId));
  assert.equal((await vault.getDeposit(id)).amount, WEI, 'the BNB of the refunded lock is back in the deposit');
  await vReverts(B.connect(buyer).call({ to: vault.target, value: 1n }), 'InvalidDeposit');
  await B.ok(asV(buyer).withdraw(id));
  assert.equal((await vault.getDeposit(id)).amount, 0n);
});

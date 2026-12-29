// A buyer with no QU sends a signed v4 take to a node. A different node checks
// the gossip and serves the call to a relayer. Both chains use disposable dev accounts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { ethers } from 'ethers';
import { AetherNode } from '../../node/src/node.js';
import { makeChain, WEI } from '../../bridge/test/helpers/chains.js';
import { realSale4 } from '../../announcer/src/p2p.js';

const TYPES = { Take: [
  { name: 'offerId', type: 'uint256' }, { name: 'quAmount', type: 'uint256' }, { name: 'takerCounterAddress', type: 'address' },
  { name: 'hashlock', type: 'bytes32' }, { name: 'counterTimelock', type: 'uint64' }, { name: 'fee', type: 'uint256' },
  { name: 'deadline', type: 'uint256' },
] };

async function until(check, label) {
  const end = Date.now() + 30_000;
  while (Date.now() < end) {
    if (await check()) return;
    await sleep(50);
  }
  assert.fail(label);
}

test('a zero-QU buyer completes a v4 sale through signed-call RPC and a second node', async (t) => {
  const [admin, seller, buyer, relayer] = Array.from({ length: 4 }, () => ethers.Wallet.createRandom());
  const p2pExchange4 = ethers.getCreateAddress({ from: admin.address, nonce: 0 });
  const Q = makeChain(52414n, 'qu-dev', [admin, seller, relayer], { p2pExchange4, siteCheck: false });
  const B = makeChain(52415n, 'counter-dev', [admin, seller, buyer], { siteCheck: false });
  await Q.start();
  t.after(() => Q.stop());
  await B.start();
  t.after(() => B.stop());
  const vault = await B.deploy('P2PVault', admin);
  const token = await B.deploy('StableToken', admin, 'Test USD', 'USDT', 18, admin.address);
  const ex = await Q.deploy('P2PExchange4', admin, [B.id], [vault.target]);
  assert.equal(ex.target, p2pExchange4);
  const secret = ethers.randomBytes(32);
  const hashlock = ethers.sha256(secret);
  const qu = 1000n * WEI;
  const usdt = 5n * WEI;
  await B.ok(token.configureMinter(admin.address, usdt));
  await B.ok(token.mint(buyer.address, usdt));
  const posted = await Q.ok(ex.connect(Q.connect(seller)).postSellOffer(
    qu, 0, WEI / 200n, B.id, token.target, seller.address, Q.state.clock + 86400,
    ethers.hexlify(ethers.randomBytes(32)), [hashlock], { value: qu }));
  const { id: offerId } = ex.interface.parseLog(posted.logs.find((l) => l.topics[0] === ex.interface.getEvent('OfferPosted').topicHash)).args;
  assert.equal(await Q.provider.getBalance(buyer.address), 0n);

  // The receiving peer has the same dev genesis, an independent database and no public seeds.
  const peer = new AetherNode({ ...Q.node.opts, dataDir: ':memory:', seeds: [`127.0.0.1:${Q.node.network.port}`] });
  await peer.start();
  t.after(() => peer.stop());
  const rpc = new ethers.JsonRpcProvider(`http://127.0.0.1:${peer.rpc.port}`, undefined, { cacheTimeout: -1 });
  t.after(() => rpc.destroy());
  const synced = () => peer.chain.head.number === Q.node.chain.head.number;
  await until(synced, 'relay peer did not sync the offer');
  const domain = { name: 'Quinvium P2P', version: '2', chainId: Q.id, verifyingContract: ex.target };
  const counterTimelock = Q.state.clock + 4 * 3600;
  const deadline = Q.state.clock + 900;
  const fee = WEI;
  const fields = { offerId, quAmount: qu, takerCounterAddress: buyer.address, hashlock, counterTimelock, fee, deadline };
  const signature = await buyer.signTypedData(domain, TYPES, fields);
  const args = [buyer.address, offerId, qu, buyer.address, hashlock, counterTimelock, fee, deadline];
  const data = ex.interface.encodeFunctionData('takeFor', [...args, signature]);
  const submit = (encoded) => Q.provider.send('quinvium_sendSignedCall', [{ to: ex.target, data: encoded }]);
  const pending = () => rpc.send('quinvium_signedCalls', [ex.target]);
  const oldSignature = await buyer.signTypedData({ ...domain, version: '1' }, TYPES, fields);
  await assert.rejects(submit(ex.interface.encodeFunctionData('takeFor', [...args, oldSignature])), /revert/i);
  assert.deepEqual(await Q.provider.send('quinvium_signedCalls', [ex.target]), []);
  assert.ok(ethers.isHexString(await submit(data), 32));
  assert.equal(await submit(data), null, 'a duplicate is not relayed twice');
  await until(async () => (await pending()).length === 1, 'signed take did not reach the second node');
  const [call] = await pending();
  assert.deepEqual(call, { to: ex.target.toLowerCase(), data, deadline });
  await Q.ok(Q.connect(relayer).sendTransaction({ to: call.to, data: call.data }));
  await until(synced, 'relay peer did not sync the take');
  await peer.signedCalls.recheck();
  assert.deepEqual(await pending(), []);
  const id = await ex.tradeByHashlock(hashlock);
  const trade = await ex.getTrade(id);
  const complete = () => realSale4(
    (method, params) => Q.provider.send(method, params),
    (pair, method, params) => B.provider.send(method, params),
    ex.target, { id, offerId, qu, other: usdt }, { chainId: B.id, token: token.target, swap: vault.target },
  );
  assert.equal(trade.taker, buyer.address);
  assert.equal(trade.state, 2n);
  assert.equal(await Q.provider.getBalance(buyer.address), 0n);
  assert.equal((await vault.getLock(trade.counterLockId)).state, 0n, 'a reserved id is not a USDT payment');
  assert.equal(await complete(), false);
  await B.ok(token.connect(B.connect(buyer)).approve(vault.target, usdt));
  await B.ok(vault.connect(B.connect(buyer)).lock(seller.address, token.target, usdt, hashlock, counterTimelock, ethers.ZeroHash));
  const payment = await vault.getLock(trade.counterLockId);
  assert.equal(payment.state, 1n);
  assert.equal(payment.amount, usdt);
  assert.equal(await complete(), false);
  await B.ok(vault.connect(B.connect(seller)).claim(trade.counterLockId, secret));
  assert.equal(await token.balanceOf(seller.address), usdt);
  assert.equal(await complete(), false);
  const before = await Q.provider.getBalance(relayer.address);
  await Q.ok(ex.connect(Q.connect(seller)).claim(trade.lockId, await vault.revealed(hashlock)));
  assert.equal(await Q.provider.getBalance(buyer.address), qu - fee);
  assert.equal(await Q.provider.getBalance(relayer.address) - before, fee);
  assert.equal((await ex.getTrade(id)).state, 3n);
  assert.equal(await complete(), true);
});

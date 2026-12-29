import assert from 'node:assert/strict';
import test from 'node:test';
import { ethers } from 'ethers';
import { makeChain, WEI } from '../../bridge/test/helpers/chains.js';
import contracts from '../public/contracts.json' with { type: 'json' };
import { localExchange } from '../public/p2p-v4.js';

test('only two loopback development networks are eligible for the v4 lab', async () => {
  const origin = 'http://127.0.0.1:1111';
  const local = { origin, rpc: origin, chainId: 52414, pair: { chainId: 52415, rpc: 'http://localhost:2222' } };
  for (const settings of [
    { ...local, origin: 'https://example.org' }, { ...local, rpc: 'https://example.org' },
    { ...local, chainId: 52401 }, { ...local, pair: { ...local.pair, chainId: 56 } },
    { ...local, pair: { ...local.pair, rpc: 'https://example.org' } },
  ]) await assert.rejects(localExchange(settings), /could not verify/);
});

test('v4 waits for exact payment evidence before letting the seller reveal anything', async (t) => {
  const people = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
  const [admin, seller, buyer] = people;
  const A = makeChain(52414n, 'aether', people);
  const B = makeChain(52415n, 'bnb', people);
  await A.start();
  await B.start();
  t.after(async () => { await A.stop(); await B.stop(); });
  const vault = await B.deploy('P2PVault', admin);
  const token = await B.deploy('StableToken', admin, 'Test USD', 'USDT', 18, admin.address);
  const ex = await A.deploy('P2PExchange4', admin, [B.id], [vault.target]);
  const origin = `http://127.0.0.1:${A.node.rpc.port}`;
  const pair = { chainId: Number(B.id), swap: vault.target, token: token.target, rpc: `http://127.0.0.1:${B.node.rpc.port}` };
  const options = { origin, rpc: origin, chainId: A.id, node: A.provider, contracts, ethers, address: ex.target, pair,
    sha256Hex: async (bytes) => ethers.sha256(bytes).slice(2) };
  await assert.rejects(localExchange({ ...options, pair: { ...pair, swap: token.target } }), /could not verify/);
  const lab = await localExchange(options);
  t.after(() => lab.other.destroy());
  const secret = ethers.hexlify(ethers.randomBytes(32));
  const hash = ethers.sha256(secret);
  await A.ok(ex.connect(A.connect(seller)).postSellOffer(WEI, 0, WEI, B.id, token.target, seller.address,
    A.state.clock + 86400, ethers.ZeroHash, [hash], { value: WEI }));
  const until = A.state.clock + 4 * 3600;
  await A.ok(ex.connect(A.connect(buyer)).takeSell(1, WEI, buyer.address, hash, until));
  const tr = await ex.getTrade(1);
  const view = { id: 1, tr, o: await ex.getOffer(1), lock: await ex.getLock(tr.lockId),
    qNow: A.state.clock, rNow: B.state.clock, iSell: true, counter: await vault.getLock(tr.counterLockId) };
  const action = async (updates) => (await lab.inspect({ ...view, ...updates })).action?.run;
  assert.equal(await action(), undefined);
  assert.equal(await action({ iSell: false }), 'v4Pay');
  assert.equal(await action({ counter: null, iSell: false }), undefined);
  await B.ok(token.configureMinter(admin.address, 100n * WEI));
  await B.ok(token.mint(buyer.address, 10n * WEI));
  await B.ok(token.connect(B.connect(buyer)).approve(vault.target, WEI));
  await B.ok(vault.connect(B.connect(buyer)).lock(seller.address, token.target, WEI, hash, until, ethers.ZeroHash));
  const counter = (await vault.getLock(tr.counterLockId)).toObject();
  view.counter = counter;
  for (const wrong of [{ amount: WEI - 1n }, { sender: seller.address }, { recipient: admin.address },
    { token: admin.address }, { hashlock: ethers.ZeroHash }, { timelock: until - 1 }]) {
    assert.equal(await action({ counter: { ...counter, ...wrong } }), undefined);
  }
  assert.equal(await action(), 'v4Collect');
  assert.equal(await action({ qNow: until - 3600, rNow: until - 3600 }), undefined);
  assert.equal(await action({ iSell: false, qNow: until, rNow: until }), 'v4RefundOther');
  assert.equal(await action({ qNow: Number(view.lock.timelock), counter: null }), 'v4RefundQu');
  await B.ok(vault.connect(B.connect(seller)).claim(tr.counterLockId, secret));
  view.counter = await vault.getLock(tr.counterLockId);
  for (const iSell of [true, false]) assert.equal(await action({ iSell }), 'v4Settle');
  await A.ok(ex.connect(A.connect(seller)).claim(tr.lockId, secret));
  const done = await lab.inspect({ ...view, tr: await ex.getTrade(1), lock: await ex.getLock(tr.lockId) });
  assert.equal(done.tone, 'done');
});

// Pool server with a real share: the share goes through the server to the contract and the Explorer sees it among miners and devices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { ethers } from 'ethers';
import { AetherNode, loadAlloc } from '../src/node.js';
import { NETWORKS, WEI } from '../src/params.js';
import { POW_DIR, seal, tmpData } from './helpers/chain.js';
import { bytesToBigInt } from '../src/crypto/ethash.js';

const artifacts = JSON.parse(readFileSync(new URL('../../contracts/dist/artifacts.json', import.meta.url)));
const FACTORY = '0xae0000000000000000000000000000000000000c';

test("a miner's share passes through the pool server into the contract; the pool shows miners, devices and the operator", async () => {
  const owner = ethers.Wallet.createRandom();
  const payer = ethers.Wallet.createRandom();
  const miner = ethers.Wallet.createRandom().address;
  let clock = Number(NETWORKS.dev.genesisTimestamp);
  const node = new AetherNode({
    network: NETWORKS.dev, dataDir: tmpData(), powDir: POW_DIR, p2pPort: 0, rpcPort: 0, stratumPort: 0, p2pHost: '127.0.0.1', allowPrivate: true,
    alloc: { ...loadAlloc(), [owner.address]: { balance: 100n * WEI }, [payer.address]: { balance: 100n * WEI } }, now: () => clock, log: () => {},
  });
  await node.start();
  const provider = new ethers.JsonRpcProvider(`http://127.0.0.1:${node.rpc.port}`, undefined, { staticNetwork: true, cacheTimeout: -1, pollingInterval: 50 });
  const call = async (method, params = []) => {
    const r = await (await fetch(`http://127.0.0.1:${node.rpc.port}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
    if (r.error) throw new Error(r.error.message);
    return r.result;
  };
  const mine = async () => {
    clock += 15;
    const w = await node.work.getWork(ethers.getBytes(`0x${'bb'.repeat(20)}`));
    const tpl = node.work.templates.get(ethers.hexlify(w.sealHash));
    const sealed = await seal(node.chain, tpl);
    const r = await node.work.submit(sealed.header.nonce, w.sealHash, sealed.header.mixHash);
    assert.ok(r.accepted, r.reason);
    await node.mempool.settled();
  };
  try {
    await mine();   // the pool factory is created by a fork at block 1
    const factory = new ethers.Contract(FACTORY, artifacts.PoolFactory.abi, owner.connect(provider));
    const sent = await factory.createPool('Testovací pool', '', 100, 16, 4);
    await sleep(30);
    await mine();
    const receipt = await provider.getTransactionReceipt(sent.hash);
    assert.equal(receipt.status, 1);
    const pool = (await factory.list(0, 10))[0];
    assert.equal(await call('aether_poolVersion', [pool]), 1);

    await node.startPool(ethers.getBytes(pool), ethers.getBytes(payer.privateKey), { minShareDifficulty: 1n });
    const [sealHash, , target, number] = await call('aether_poolWork', [miner, 'rig1']);
    let found = null;
    for (let i = 0; i < 64 && !found; i++) {
      const nonce = new Uint8Array(randomBytes(8));
      const { mixDigest, result } = await node.chain.pow.compute(ethers.getBytes(sealHash), nonce, BigInt(number));
      if (bytesToBigInt(result) <= BigInt(target)) found = { nonce, mixDigest };
    }
    assert.ok(found, 'podíl s nejnižší obtížností');
    const share = await call('aether_poolSubmit', [ethers.hexlify(found.nonce), sealHash, ethers.hexlify(found.mixDigest)]);
    assert.equal(share.accepted, true, share.reason);
    await node.pool.flush();
    await sleep(30);
    await mine();

    const miners = await call('aether_poolMiners', [pool, 0]);
    assert.deepEqual(miners.items.map((m) => [m.miner.toLowerCase(), m.shares]), [[miner.toLowerCase(), 1]], 'podíl je v kontraktu');
    // Who is mining now: the pool miner has a hashrate from the credit of its share, even without a block of its own.
    const now = await call('aether_minerHashrates', [{ seconds: 3600 }]);
    const me = now.items.find((m) => m.address.toLowerCase() === miner.toLowerCase());
    assert.equal(me.pool.toLowerCase(), pool.toLowerCase());
    assert.deepEqual([me.shares, me.blocks], [1, 0]);
    assert.ok(BigInt(me.work) > 0n && BigInt(me.hashrate) === BigInt(me.work) / 3600n, 'výkon z kreditu podílu');
    assert.ok(!now.items.some((m) => m.address.toLowerCase() === pool.toLowerCase()), 'kontrakt poolu sám mezi těžaři není');
    const info = await call('aether_poolInfo');
    assert.equal(info.address.toLowerCase(), pool.toLowerCase());
    assert.deepEqual(info.devices.map((d) => [d.miner.toLowerCase(), d.worker]), [[miner.toLowerCase(), 'rig1']], 'zařízení je mezi připojenými');
    assert.ok(Number.isInteger(info.devices[0].seen) && info.devices[0].hashrate >= 0);
    assert.deepEqual((await call('aether_poolsOf', [owner.address])).map((p) => p.pool.toLowerCase()), [pool.toLowerCase()], 'tvůrce poolu ho má u sebe');
    assert.deepEqual(await call('aether_poolsOf', [payer.address]), [], 'plátce podílů pool neprovozuje');
    assert.equal(info.deviceCount, 1);
    assert.equal((await call('aether_poolInfo', [{ miner }])).deviceCount, 1, 'zařízení jednoho těžaře');
    assert.deepEqual((await call('aether_poolInfo', [{ miner: payer.address }])).devices, [], 'cizí adresa žádná zařízení nemá');

    // A second pool without blocks and a block whose reward went to the first pool: the ranking sorts them by share of blocks.
    const next = await factory.createPool('Druhý pool', 'http://192.168.1.9:8547', 250, 16, 4);
    await sleep(30);
    await mine();
    assert.equal((await provider.getTransactionReceipt(next.hash)).status, 1);
    const second = (await factory.list(0, 10))[1];
    clock += 15;
    const w = await node.work.getWork(ethers.getBytes(pool));
    const sealed = await seal(node.chain, node.work.templates.get(ethers.hexlify(w.sealHash)));
    assert.ok((await node.work.submit(sealed.header.nonce, w.sealHash, sealed.header.mixHash)).accepted);
    const ranked = await call('aether_pools', [{}]);
    assert.equal(ranked.total, 2);
    // The share with the lowest difficulty could also have mined a block on the development network, hence "at least one".
    assert.deepEqual(ranked.items.map((p) => [p.name, p.blocks > 0]), [['Testovací pool', true], ['Druhý pool', false]], 'pool s bloky je první');
    assert.equal(ranked.items[0].miners, 1, 'těžař v okně poolu');
    assert.ok(ranked.items[0].share > 0 && ranked.items[0].share < 1, 'podíl na všech blocích období');
    assert.deepEqual([ranked.items[1].url, ranked.items[1].feeBps, ranked.items[1].operator.toLowerCase()], ['http://192.168.1.9:8547', 250, owner.address.toLowerCase()]);
    const search = await call('aether_pools', [{ query: 'DRUH' }]);
    assert.deepEqual([search.matched, search.items.map((p) => p.address.toLowerCase())], [1, [second.toLowerCase()]], 'hledání podle jména');
    assert.deepEqual((await call('aether_pools', [{ query: pool.slice(2, 12).toLowerCase() }])).items.map((p) => p.name), ['Testovací pool'], 'hledání podle adresy');
    assert.deepEqual((await call('aether_pools', [{ limit: 1, offset: 1 }])).items.map((p) => p.name), ['Druhý pool'], 'druhá stránka');

    // A failed transaction in a block: the contract rejects a 9 % fee. The node replays it in place and returns the contract error.
    const bad = await factory.createPool('Moc drahý', '', 900, 16, 4, { gasLimit: 900_000 });
    await sleep(30);
    await mine();
    assert.equal((await provider.getTransactionReceipt(bad.hash)).status, 0, 'transakce se vytěžila jako neúspěšná');
    const why = await call('aether_txError', [bad.hash]);
    const errors = new ethers.Interface([...artifacts.PoolFactory.abi, ...artifacts.AetherPool.abi].filter((x) => x.type === 'error'));
    assert.equal(why.error, 'revert');
    assert.equal(errors.parseError(why.data)?.name, 'InvalidSettings', `data revertu ${why.data}`);
    assert.equal(BigInt(why.gasLimit), 900_000n);
    assert.deepEqual(await call('quintium_txError', [bad.hash]), why, 'nový název metody vrací totéž');
    assert.equal(await call('aether_txError', [sent.hash]), null, 'úspěšná transakce žádnou chybu nemá');
  } finally {
    provider.destroy();
    await node.stop();
  }
});

test('pool shares give way when blocks fill up', async () => {
  const { PoolServer } = await import('../src/mining/pool.js');
  const chainWith = (ratio) => {
    const headers = [];
    for (let i = 0; i <= 6; i++) headers.push({ number: BigInt(i), gasLimit: 10_000_000n, gasUsed: BigInt(Math.round(ratio * 10_000_000)), hash: () => Uint8Array.of(i, Math.round(ratio * 100)), parentHash: Uint8Array.of(i - 1) });
    return { head: headers[6], getHeader: (h) => headers[h[0]] ?? null };
  };
  const rate = (ratio) => PoolServer.prototype.sharesPerBlock.call({ chain: chainWith(ratio) });
  assert.equal(rate(0), 24, 'prázdné bloky: plný počet podílů');
  assert.equal(rate(0.5), 24);
  assert.equal(rate(0.75), 15);
  assert.equal(rate(1), 6, 'plné bloky: čtvrtina');
});

test('payouts go to the miners owed the most, so a miner who joined late is paid too', async () => {
  const { PoolServer } = await import('../src/mining/pool.js');
  const COIN = 10n ** 18n;
  const addr = (i) => `0x${i.toString(16).padStart(40, '0')}`;
  // 30 miners in the order they joined: the first 27 are owed a little more than the minimum every round,
  // the last three a lot (the live case of 3 December 2026), one is owed less than the minimum.
  const owed = new Map();
  for (let i = 1; i <= 27; i++) owed.set(addr(i), COIN / 5n);
  owed.set(addr(28), 1005n * COIN);
  owed.set(addr(29), 903n * COIN);
  owed.set(addr(30), COIN / 100n);
  const sent = [];
  const pool = Object.assign(Object.create(PoolServer.prototype), {
    address: new Uint8Array(20).fill(7), sender: new Uint8Array(20).fill(8), stats: { paid: 0 }, log: () => {},
    miners: new Set(owed.keys()),
    call: async ({ data }) => `0x${(owed.get(`0x${data.slice(-40)}`) ?? 0n).toString(16)}`,
    estimate: async () => '0x100000',
    _send: async (data) => { sent.push(data); return '0xtx'; },
  });
  await pool.payout();
  assert.equal(sent.length, 1);
  const hex = sent[0].toString('hex').slice(8);
  const count = Number(BigInt(`0x${hex.slice(64, 128)}`));
  const paid = Array.from({ length: count }, (_, i) => `0x${hex.slice(128 + i * 64 + 24, 128 + (i + 1) * 64)}`);
  assert.equal(count, 24, 'at most MAX_PAYOUT miners in one payout');
  assert.deepEqual(paid.slice(0, 2), [addr(28), addr(29)], 'the largest debts first, although these miners joined last');
  assert.ok(!paid.includes(addr(30)), 'less than the minimum waits');
  assert.equal(pool.stats.paid, 24);
});

test('version 2: a pool from a user-deployed factory with matching code runs, and the pool pays back the server gas', async () => {
  const owner = ethers.Wallet.createRandom();
  const payer = ethers.Wallet.createRandom();
  const miner = ethers.Wallet.createRandom().address;
  const factoryAddress = ethers.getCreateAddress({ from: owner.address, nonce: 0 });
  const fake = ethers.getCreateAddress({ from: owner.address, nonce: 1 });
  let clock = Number(NETWORKS.dev.genesisTimestamp);
  const node = new AetherNode({
    network: NETWORKS.dev, dataDir: tmpData(), powDir: POW_DIR, p2pPort: 0, rpcPort: 0, stratumPort: 0, p2pHost: '127.0.0.1', allowPrivate: true,
    alloc: { ...loadAlloc(), [owner.address]: { balance: 100n * WEI }, [payer.address]: { balance: 100n * WEI } }, now: () => clock, log: () => {},
    poolFactories: [factoryAddress, fake],
  });
  await node.start();
  const provider = new ethers.JsonRpcProvider(`http://127.0.0.1:${node.rpc.port}`, undefined, { staticNetwork: true, cacheTimeout: -1, pollingInterval: 50 });
  const call = async (method, params = []) => {
    const r = await (await fetch(`http://127.0.0.1:${node.rpc.port}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
    if (r.error) throw new Error(r.error.message);
    return r.result;
  };
  const mine = async (to = `0x${'bb'.repeat(20)}`) => {
    clock += 15;
    const w = await node.work.getWork(ethers.getBytes(to));
    const tpl = node.work.templates.get(ethers.hexlify(w.sealHash));
    const sealed = await seal(node.chain, tpl);
    const r = await node.work.submit(sealed.header.nonce, w.sealHash, sealed.header.mixHash);
    assert.ok(r.accepted, r.reason);
    await node.mempool.settled();
  };
  try {
    await mine();
    const signer = owner.connect(provider);
    const factory = await new ethers.ContractFactory(artifacts.PoolFactory2.abi, artifacts.PoolFactory2.bytecode, signer).deploy({ nonce: 0 });
    await sleep(30);
    await mine();
    assert.equal(await factory.getAddress(), factoryAddress);
    // The second listed address holds the old factory's code: it must not count as a version 2 factory.
    await new ethers.ContractFactory(artifacts.PoolFactory.abi, artifacts.PoolFactory.bytecode, signer).deploy({ nonce: 1 });
    await sleep(30);
    await mine();
    const fakeFactory = new ethers.Contract(fake, artifacts.PoolFactory.abi, signer);
    await fakeFactory.createPool('Podvrh', '', 100, 16, 4, { nonce: 2 });
    await factory.createPool('Pool 2', '', 100, 16, 4, payer.address, { nonce: 3 });
    await sleep(30);
    await mine();
    const pool = (await factory.list(0, 10))[0];
    const fakePool = (await fakeFactory.list(0, 10))[0];

    const listed = (await call('aether_pools', [{}])).items.map((p) => [p.address.toLowerCase(), p.version]);
    assert.deepEqual(listed, [[pool.toLowerCase(), 2]], 'only the factory with matching code is trusted');
    assert.deepEqual((await call('aether_poolsOf', [owner.address])).map((p) => p.pool.toLowerCase()), [pool.toLowerCase()]);
    assert.equal(await call('aether_poolVersion', [pool]), 2);
    assert.equal(await call('quinvium_poolVersion', [fakePool]), 0, 'a pool from a factory with other code');
    assert.equal(await call('aether_poolVersion', [payer.address]), 0);
    await assert.rejects(node.startPool(ethers.getBytes(fakePool), ethers.getBytes(payer.privateKey)), /not a pool from the factory/);

    await node.startPool(ethers.getBytes(pool), ethers.getBytes(payer.privateKey), { minShareDifficulty: 1n });
    assert.equal(node.pool.version, 2);
    assert.equal(node.pool.refunded, true);
    for (let i = 0; i < 3; i++) await mine(pool);
    const [sealHash, , target, number] = await call('aether_poolWork', [miner, 'rig1']);
    let found = null;
    for (let i = 0; i < 64 && !found; i++) {
      const nonce = new Uint8Array(randomBytes(8));
      const { mixDigest, result } = await node.chain.pow.compute(ethers.getBytes(sealHash), nonce, BigInt(number));
      if (bytesToBigInt(result) <= BigInt(target)) found = { nonce, mixDigest };
    }
    assert.ok(found);
    const before = await provider.getBalance(payer.address);
    assert.equal((await call('aether_poolSubmit', [ethers.hexlify(found.nonce), sealHash, ethers.hexlify(found.mixDigest)])).accepted, true);
    // With the dev difficulty the share is often a whole block too; the server then sends it at once.
    await node.pool.flush();
    await sleep(30);
    await mine();
    const block = await provider.getBlock('latest', true);
    const sent = block.prefetchedTransactions.find((t) => t.from.toLowerCase() === payer.address.toLowerCase());
    assert.ok(sent, 'the server sent the share');
    const receipt = await provider.getTransactionReceipt(sent.hash);
    assert.equal(receipt.status, 1);
    const iface = new ethers.Interface(artifacts.AetherPool2.abi);
    const refund = receipt.logs.map((l) => { try { return iface.parseLog(l); } catch { return null; } }).find((e) => e?.name === 'GasRefunded')?.args.amount ?? 0n;
    const cost = receipt.gasUsed * receipt.gasPrice;
    assert.ok(refund > 0n, 'the pool paid the gas back');
    assert.equal(await provider.getBalance(payer.address), before - cost + refund);
    assert.ok(refund * 10n > cost * 9n && refund * 10n < cost * 11n, `refund ${refund} covers cost ${cost}`);
  } finally {
    node.pool?.stop();
    provider.destroy();
    await node.stop();
  }
});

test('version 3: the server commits each round once and proves it with sampled shares, even when it crashes before the commit and before the proof', async () => {
  const owner = ethers.Wallet.createRandom();
  const payer = ethers.Wallet.createRandom();
  const miners = [ethers.Wallet.createRandom().address, ethers.Wallet.createRandom().address];
  const factoryAddress = ethers.getCreateAddress({ from: owner.address, nonce: 0 });
  let clock = Number(NETWORKS.dev.genesisTimestamp);
  const node = new AetherNode({
    network: NETWORKS.dev, dataDir: tmpData(), powDir: POW_DIR, p2pPort: 0, rpcPort: 0, stratumPort: 0, p2pHost: '127.0.0.1', allowPrivate: true,
    alloc: { ...loadAlloc(), [owner.address]: { balance: 100n * WEI }, [payer.address]: { balance: 100n * WEI } }, now: () => clock, log: () => {},
    poolFactories: [factoryAddress],
  });
  await node.start();
  const provider = new ethers.JsonRpcProvider(`http://127.0.0.1:${node.rpc.port}`, undefined, { staticNetwork: true, cacheTimeout: -1, pollingInterval: 50 });
  const call = async (method, params = []) => {
    const r = await (await fetch(`http://127.0.0.1:${node.rpc.port}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
    if (r.error) throw new Error(r.error.message);
    return r.result;
  };
  const mine = async (to = `0x${'bb'.repeat(20)}`) => {
    clock += 15;
    const w = await node.work.getWork(ethers.getBytes(to));
    const tpl = node.work.templates.get(ethers.hexlify(w.sealHash));
    const sealed = await seal(node.chain, tpl);
    const r = await node.work.submit(sealed.header.nonce, w.sealHash, sealed.header.mixHash);
    assert.ok(r.accepted, r.reason);
    await node.mempool.settled();
  };
  try {
    await mine();
    const signer = owner.connect(provider);
    const factory = await new ethers.ContractFactory(artifacts.PoolFactory3.abi, artifacts.PoolFactory3.bytecode, signer).deploy({ nonce: 0 });
    await sleep(30);
    await mine();
    await factory.createPool('Pool 3', '', 100, 16, 4, payer.address, WEI, { nonce: 1 });
    await sleep(30);
    await mine();
    const address = (await factory.list(0, 10))[0];
    const pool = new ethers.Contract(address, artifacts.AetherPool3.abi, signer);
    await pool.depositBond({ value: WEI, nonce: 2 });
    await sleep(30);
    await mine();
    assert.deepEqual((await call('aether_pools', [{}])).items.map((p) => [p.address.toLowerCase(), p.version]), [[address.toLowerCase(), 3]]);
    assert.equal(await call('aether_poolVersion', [address]), 3);

    await node.startPool(ethers.getBytes(address), ethers.getBytes(payer.privateKey), { minShareDifficulty: 1n });
    assert.equal(node.pool.version, 3);
    assert.equal(node.pool.roundBlocks, 16n);
    for (let i = 0; i < 3; i++) await mine(address);
    const rounds = new Set();
    let shares = 0;
    for (const miner of miners) {
      for (let k = 0; k < 2; k++) {
        const [sealHash, , target, number] = await call('aether_poolWork', [miner, 'rig1']);
        let found = null;
        for (let i = 0; i < 256 && !found; i++) {
          const nonce = new Uint8Array(randomBytes(8));
          const { mixDigest, result } = await node.chain.pow.compute(ethers.getBytes(sealHash), nonce, BigInt(number));
          if (bytesToBigInt(result) <= BigInt(target)) found = { nonce, mixDigest };
        }
        assert.ok(found);
        assert.equal((await call('aether_poolSubmit', [ethers.hexlify(found.nonce), sealHash, ethers.hexlify(found.mixDigest)])).accepted, true);
        rounds.add(BigInt(number) / 16n);
        shares += 1;
      }
    }
    // A crash: the server is gone without stop() finishing anything and a new one starts from the files of the data folder.
    let counted = 0;
    const crash = async () => {
      const before = [...node.pool.rounds.values()].map((r) => [r.round, r.shares.size]);
      counted += node.pool.stats.sent;
      for (const t of node.pool.timers) clearInterval(t);
      await node.startPool(ethers.getBytes(address), ethers.getBytes(payer.privateKey), { minShareDifficulty: 1n });
      assert.deepEqual([...node.pool.rounds.values()].map((r) => [r.round, r.shares.size]).sort(), before.sort(), 'no round and no share is lost');
    };
    await crash();
    // Blocks go by; the server commits after the round, proves after the seed block and sends nothing per share.
    const iface = new ethers.Interface(artifacts.AetherPool3.abi);
    const sent = [];
    for (let i = 0; i < 80 && node.pool.rounds.size; i++) {
      await node.pool.flush();
      await sleep(10);
      const before = node.chain.head.number;
      await mine();
      const block = await provider.getBlock(Number(before) + 1, true);
      for (const t of block.prefetchedTransactions.filter((t) => t.from.toLowerCase() === payer.address.toLowerCase())) {
        assert.equal((await provider.getTransactionReceipt(t.hash)).status, 1, iface.parseTransaction(t)?.name);
        sent.push(iface.parseTransaction(t).name);
        // Between the commit and its proof: without the shares of the commit the pool would lose its bond here.
        if (sent.at(-1) === 'commitRound') await crash();
      }
    }
    assert.equal(node.pool.rounds.size, 0, 'every round is done');
    assert.ok(!sent.includes('submitShares'), `only summaries: ${sent}`);
    assert.equal(sent.filter((n) => n === 'commitRound').length, rounds.size);
    assert.equal(sent.filter((n) => n === 'proveRound').length, rounds.size);
    for (const miner of miners) {
      let work = 0n;
      for (const r of rounds) work += await pool.workIn(r, miner);
      assert.ok(work > 0n, 'the miner is credited');
    }
    assert.equal(counted + node.pool.stats.sent, shares);
    assert.deepEqual(readdirSync(node.dataDir).filter((f) => f.includes('-round-')), [], 'files of finished rounds are removed');
    assert.equal(await pool.bondHeld(), WEI);
  } finally {
    node.pool?.stop();
    provider.destroy();
    await node.stop();
  }
});

test('round files survive a line cut off by a crash', async () => {
  const { RoundStore } = await import('../src/mining/round-store.js');
  const dir = tmpData();
  const store = new RoundStore(join(dir, 'pool-0xab-round-'));
  store.addShare(7n, '0x01');
  appendFileSync(join(dir, 'pool-0xab-round-7.log'), '\ns 0x02');
  store.addShare(7n, '0x03');
  store.addCommit(7n, ['0xaa', '0xbb']);
  appendFileSync(join(dir, 'pool-0xab-round-7.log'), '\nc 0xaa 0x');
  store.addShare(8n, '0x04');
  appendFileSync(join(dir, 'pool-0xab.json'), '[]');
  assert.deepEqual(store.load().sort((a, b) => Number(a.round - b.round)), [
    { round: 7n, shares: ['0x01', '0x02', '0x03'], commits: [['0xaa', '0xbb']] },
    { round: 8n, shares: ['0x04'], commits: [] },
  ]);
  store.delete(7n);
  store.delete(7n);
  assert.deepEqual(store.load().map((r) => r.round), [8n]);
});

test('the node knows the code of the version 2 factory exactly as built', async () => {
  const { POOL_FACTORY2_SHA256 } = await import('../src/mining/pool-factories.js');
  assert.equal(POOL_FACTORY2_SHA256, artifacts.PoolFactory2.runtimeSha256, 'after a change of PoolFactory2.sol copy the new hash into pool-factories.js');
});

test('the node knows the code of the version 3 factory exactly as built', async () => {
  const { POOL_FACTORY3_SHA256 } = await import('../src/mining/pool-factories.js');
  assert.equal(POOL_FACTORY3_SHA256, artifacts.PoolFactory3.runtimeSha256, 'after a change of PoolFactory3.sol or AetherPool3.sol copy the new hash into pool-factories.js');
});

test('a hidden pool is left out of pool lists and found only by its exact address', async () => {
  const { isHiddenPool, HIDDEN_POOLS } = await import('../src/mining/pool-factories.js');
  const hidden = HIDDEN_POOLS[52401][0];
  assert.equal(isHiddenPool(52401n, hidden.toUpperCase().replace('0X', '0x')), true);
  assert.equal(isHiddenPool(52402n, hidden), false, 'only on its own network');
  assert.equal(isHiddenPool(52401n, '0xd7b63bce0e77e0e53d7309e7e64ca4346e0df5c8'), false, 'the official pool is listed');
});

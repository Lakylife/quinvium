// Pool version 3 on a real node with real Ethash: the server commits a round once and proves 20 sampled shares; invented
// work fails the proof and costs the operator's bond; a miner the server leaves out still gets paid through direct shares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { AetherNode, loadAlloc } from '../../node/src/node.js';
import { Header } from '../../node/src/core/types.js';
import { bytesToBigInt } from '../../node/src/crypto/ethash.js';
import { NETWORKS, WEI } from '../../node/src/params.js';
import { buildRound, encodeCommit, encodeProve, samplePoints } from '../../node/src/mining/pool3-tree.js';
import { POW_DIR, seal, tmpData } from '../../node/test/helpers/chain.js';

const artifacts = JSON.parse(readFileSync(new URL('../dist/artifacts.json', import.meta.url)));
const net = { ...NETWORKS.dev };
const [operator, relayer, alice, bob, stranger] = Array.from({ length: 5 }, () => ethers.Wallet.createRandom());
const TWO_256 = 1n << 256n;
const FEE_BPS = 100n;
const ROUND = 16;
const WINDOW = 2;
const BOND = 2n * WEI;
const COMMIT_WINDOW = 32;
const SEED_DELAY = 2;
const PROVE_WINDOW = 64;
let clock = Number(net.genesisTimestamp);

const alloc = { ...loadAlloc() };
for (const w of [operator, relayer, alice, bob, stranger]) alloc[w.address] = { balance: 10000n * WEI };
const node = new AetherNode({
  network: net, dataDir: tmpData(), powDir: POW_DIR, p2pPort: 0, rpcPort: 0, stratumPort: 0, p2pHost: '127.0.0.1', allowPrivate: true,
  alloc, now: () => clock, log: () => {},
});

let provider;
let factory;
const poolAt = (address, signer = operator) => new ethers.Contract(address, artifacts.AetherPool3.abi, signer.connect(provider));
const height = () => node.chain.head.number;
const OTHER = '0x' + 'bb'.repeat(20);
const G = { gasLimit: 7_000_000n };

async function mineBlock(miner = OTHER) {
  clock += 15;
  const w = await node.work.getWork(ethers.getBytes(miner));
  const tpl = node.work.templates.get(ethers.hexlify(w.sealHash));
  const sealed = await seal(node.chain, tpl);
  const r = await node.work.submit(sealed.header.nonce, w.sealHash, sealed.header.mixHash);
  assert.ok(r.accepted, r.reason);
  await node.mempool.settled();
}
const mineUntil = async (number, miner) => { while (height() < BigInt(number)) await mineBlock(miner); };
async function mined(pending) {
  const tx = await pending;
  await mineBlock();
  return provider.getTransactionReceipt(tx.hash);
}
async function ok(pending) {
  const r = await mined(pending);
  assert.equal(r.status, 1);
  return r;
}
async function fails(pending) {
  const r = await mined(pending);
  assert.equal(r.status, 0);
  return r;
}

const fields = (h) => Object.fromEntries(Object.entries(h).filter(([k]) => !k.startsWith('_')));
const shareExtra = (miner, credit) => ethers.getBytes(ethers.concat([miner, ethers.zeroPadValue(ethers.toBeHex(credit), 12)]));
async function share({ coinbase, miner, credit }) {
  const tpl = await node.chain.buildTemplate({ miner: ethers.getBytes(coinbase), txs: [] });
  const header = new Header({ ...fields(tpl.header), extraData: shareExtra(miner, credit) });
  for (let n = 1n; ; n++) {
    const nonce = ethers.getBytes(ethers.zeroPadValue(ethers.toBeHex(n), 8));
    const { mixDigest, result } = await node.chain.pow.compute(header.sealHash(), nonce, header.number);
    if (TWO_256 / (bytesToBigInt(result) + 1n) >= credit) return new Header({ ...fields(header), mixHash: mixDigest, nonce });
  }
}
/** A share as the pool server keeps it for the tree. */
const leaf = (header, miner, credit) => ({ hash: header.hash(), miner: ethers.getBytes(miner), credit, header: header.encode() });

async function createPool(bond = BOND) {
  const r = await ok(factory.createPool('Test pool 3', 'http://pool.example:8546', FEE_BPS, ROUND, WINDOW, relayer.address, bond));
  const address = factory.interface.parseLog(r.logs.find((l) => l.address.toLowerCase() === factory.target.toLowerCase())).args.pool;
  const pool = poolAt(address);
  await ok(pool.depositBond({ value: bond }));
  return pool;
}

const send = (pool, data, signer = relayer) => signer.connect(provider).sendTransaction({ to: pool.target, data, ...G });
/** The custom error a call stops with. */
async function revertName(pool, data) {
  const e = await provider.call({ to: pool.target, data, from: relayer.address, gasLimit: G.gasLimit }).then(() => null, (err) => err);
  assert.ok(e, 'the call should fail');
  return pool.interface.parseError(e.data)?.name;
}
const roundEnd = (round) => (round + 1n) * BigInt(ROUND);

/** Commits the tree as soon as the round is over; returns the block of the commit. */
async function commit(pool, round, tree, signer = relayer) {
  await mineUntil(roundEnd(round) - 1n);
  const r = await ok(send(pool, encodeCommit(round, tree), signer));
  return BigInt(r.blockNumber);
}
async function points(pool, round, tree, committedAt) {
  await mineUntil(committedAt + BigInt(SEED_DELAY) + 1n);
  const seed = ethers.getBytes((await provider.getBlock(Number(committedAt) + SEED_DELAY)).hash);
  const local = samplePoints(seed, round, tree.total);
  assert.deepEqual([...(await pool.samplePoints(round))], local, 'the server computes the same points as the contract');
  return local;
}

test.before(async () => {
  await node.start();
  provider = new ethers.JsonRpcProvider(`http://127.0.0.1:${node.rpc.port}`, undefined, { pollingInterval: 50, staticNetwork: true, cacheTimeout: -1 });
  await mineBlock();
  factory = await new ethers.ContractFactory(artifacts.PoolFactory3.abi, artifacts.PoolFactory3.bytecode, operator.connect(provider)).deploy();
  await mineBlock();
});

test.after(async () => {
  provider.destroy();
  await node.stop();
});

test('the factory is an ordinary contract whose code apps can check', async () => {
  const code = await provider.getCode(factory.target);
  assert.equal(createHash('sha256').update(ethers.getBytes(code)).digest('hex'), artifacts.PoolFactory3.runtimeSha256);
  const pool = await createPool();
  assert.equal(await factory.isPool(pool.target), true);
  assert.equal(await pool.operator(), operator.address);
  assert.equal(await pool.relayer(), relayer.address);
  assert.equal(await pool.bond(), BOND);
  assert.equal(await pool.bondHeld(), BOND);
  await assert.rejects(factory.createPool('x', '', 100, ROUND, WINDOW, relayer.address, 0), 'a bond is required');
  await assert.rejects(factory.createPool('x', '', 100, 200, WINDOW, relayer.address, 1), 'a round must fit into 256 block hashes');
});

test('an honest round: one commit and one proof credit every miner by their work and pay them', async () => {
  const pool = await createPool();
  const coinbase = pool.target;
  await mineBlock(coinbase);
  const a1 = await share({ coinbase, miner: alice.address, credit: 30n });
  const a2 = await share({ coinbase, miner: alice.address, credit: 10n });
  const b1 = await share({ coinbase, miner: bob.address, credit: 20n });
  const round = a1.number / BigInt(ROUND);
  const tree = buildRound([leaf(a1, alice.address, 30n), leaf(b1, bob.address, 20n), leaf(a2, alice.address, 10n), leaf(a1, alice.address, 30n)]);
  assert.equal(tree.count, 3, 'a repeated share goes into the tree once');
  assert.equal(tree.total, 60n);

  await assert.rejects(pool.connect(stranger.connect(provider)).commitRound.staticCall(round, tree.root, tree.count, tree.total, tree.minersHash), 'only the server commits');
  const committedAt = await commit(pool, round, tree);
  const b = await pool.batches(round);
  assert.equal(b.root, ethers.hexlify(tree.root));
  await fails(send(pool, encodeCommit(round, tree)));

  const p = await points(pool, round, tree, committedAt);
  // A wrong list of miners does not match the commitment.
  const lie = { ...tree, works: [50n, 10n] };
  assert.equal(await revertName(pool, encodeProve(round, lie, p)), 'BadBatch');
  await fails(send(pool, encodeProve(round, lie, p), stranger));
  const r = await ok(send(pool, encodeProve(round, tree, p), stranger));
  assert.ok(r.gasUsed < 3_500_000n, `the proof costs ${r.gasUsed} gas`);
  assert.equal((await pool.batches(round)).proven, true);
  assert.equal(await pool.workIn(round, alice.address), 40n);
  assert.equal(await pool.workIn(round, bob.address), 20n);
  assert.equal(await pool.roundWork(round), 60n);

  await mineUntil(roundEnd(round) + BigInt(COMMIT_WINDOW + PROVE_WINDOW) + 1n, coinbase);
  await ok(pool.connect(stranger.connect(provider)).settle(10));
  const [windowTotal, windowAlice] = await pool.windowWork(alice.address);
  assert.deepEqual([windowTotal, windowAlice], [60n, 40n], 'the Explorer reads the window as for version 2');
  const owedAlice = await pool.pendingOf(alice.address);
  const owedBob = await pool.pendingOf(bob.address);
  assert.ok(owedBob > 0n);
  assert.ok(owedAlice - 2n * owedBob <= 2n && 2n * owedBob - owedAlice <= 2n, `alice ${owedAlice}, bob ${owedBob}`);
  const before = await provider.getBalance(alice.address);
  await ok(pool.connect(stranger.connect(provider)).claim(alice.address));
  assert.equal(await provider.getBalance(alice.address), before + owedAlice);
  assert.equal(await pool.bondHeld(), BOND, 'the bond stays with the operator');
  assert.ok((await provider.getBalance(coinbase)) >= (await pool.reserved()) + (await pool.bondHeld()));
});

test('invented work fails the proof, the round is void and the bond goes to the miners', async () => {
  const pool = await createPool();
  const coinbase = pool.target;
  await mineBlock(coinbase);
  const a = await share({ coinbase, miner: alice.address, credit: 10n });
  const round = a.number / BigInt(ROUND);
  // The server adds 990 units of work for itself that no share backs: every sample is almost surely in it.
  const fake = { hash: ethers.getBytes(ethers.id('fake')), miner: ethers.getBytes(stranger.address), credit: 990n, header: a.encode() };
  const tree = buildRound([leaf(a, alice.address, 10n), fake]);
  const committedAt = await commit(pool, round, tree);
  assert.equal(await pool.openBatches(), 1n);
  await assert.rejects(pool.withdrawBond.staticCall(BOND), 'no bond back while a round waits for its proof');
  const p = await points(pool, round, tree, committedAt);
  assert.equal(await revertName(pool, encodeProve(round, tree, p)), 'BadSample');
  await fails(send(pool, encodeProve(round, tree, p)));

  await assert.rejects(pool.voidRound.staticCall(round), 'not before the proof window ends');
  await mineUntil(committedAt + BigInt(PROVE_WINDOW));
  const income = await pool.unsettled();
  await ok(pool.connect(stranger.connect(provider)).voidRound(round));
  assert.equal(await pool.bondHeld(), 0n);
  assert.equal(await pool.openBatches(), 0n);
  assert.ok((await pool.unsettled()) >= income + BOND, 'the bond is now part of what miners share');
  assert.equal(await pool.workIn(round, stranger.address), 0n);
  // Without a bond the server cannot commit any more.
  const b = await share({ coinbase, miner: alice.address, credit: 10n });
  const next = b.number / BigInt(ROUND);
  await mineUntil(roundEnd(next) - 1n);
  await fails(send(pool, encodeCommit(next, buildRound([leaf(b, alice.address, 10n)]))));
});

test('a miner the server leaves out submits shares directly, and direct work replaces the committed work', async () => {
  const pool = await createPool();
  const coinbase = pool.target;
  await mineBlock(coinbase);
  const a = await share({ coinbase, miner: alice.address, credit: 30n });
  const b = await share({ coinbase, miner: bob.address, credit: 20n });
  const a2 = await share({ coinbase, miner: alice.address, credit: 5n });
  const round = a.number / BigInt(ROUND);
  // The server commits only Alice (and counts her second share too).
  const tree = buildRound([leaf(a, alice.address, 30n), leaf(a2, alice.address, 5n)]);
  await ok(pool.connect(bob.connect(provider)).submitShare(b.encode()));
  await fails(pool.connect(bob.connect(provider)).submitShare(b.encode(), G));
  const committedAt = await commit(pool, round, tree);
  const p = await points(pool, round, tree, committedAt);
  await ok(send(pool, encodeProve(round, tree, p)));
  assert.equal(await pool.workIn(round, alice.address), 35n);
  assert.equal(await pool.workIn(round, bob.address), 20n);
  assert.equal(await pool.roundWork(round), 55n);
  // Alice sending a share directly as well brings her nothing extra: only her direct work counts now.
  await ok(pool.connect(alice.connect(provider)).submitShare(a.encode()));
  assert.equal(await pool.workIn(round, alice.address), 30n);
  assert.equal(await pool.roundWork(round), 50n);
});

test('a commit outside its window is refused and the operator gets the bond back once nothing is open', async () => {
  const pool = await createPool();
  const coinbase = pool.target;
  await mineBlock(coinbase);
  const a = await share({ coinbase, miner: alice.address, credit: 10n });
  const round = a.number / BigInt(ROUND);
  const tree = buildRound([leaf(a, alice.address, 10n)]);
  await fails(send(pool, encodeCommit(round, tree)), 'not before the round ends');
  await mineUntil(roundEnd(round) + BigInt(COMMIT_WINDOW));
  await fails(send(pool, encodeCommit(round, tree)), 'not after the commit window');
  const before = await provider.getBalance(operator.address);
  const r = await ok(pool.withdrawBond(BOND));
  assert.equal(await provider.getBalance(operator.address), before + BOND - r.gasUsed * r.gasPrice);
  assert.equal(await pool.bondHeld(), 0n);
  await assert.rejects(pool.connect(stranger.connect(provider)).withdrawBond.staticCall(0n));
});

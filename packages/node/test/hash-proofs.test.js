import test from 'node:test';
import assert from 'node:assert/strict';
import { bytesToHex } from '@ethereumjs/util';
import { HashProofs, decodeProof, encodeProof } from '../src/mining/hash-proofs.js';
import { WorkManager } from '../src/mining/work.js';
import { createMethods } from '../src/rpc/methods.js';
import { Header } from '../src/core/types.js';
import { bytesToBigInt, targetForDifficulty } from '../src/crypto/ethash.js';
import { mineMany, newChain } from './helpers/chain.js';

const solo = new Uint8Array(20).fill(0x5a);

/** A sealed child of the head whose work meets `credit`, as a solo miner's node would pass it on. */
async function proofHeader(c, credit, miner = solo) {
  const tpl = (await c.buildTemplate({ miner, txs: [], budgetMs: Infinity })).header;
  const f = Object.fromEntries(Object.entries(tpl).filter(([k]) => !k.startsWith('_')));
  for (let n = 1n; ; n++) {
    const nonce = new Uint8Array(Buffer.from(n.toString(16).padStart(16, '0'), 'hex'));
    const { mixDigest, result } = await c.pow.compute(tpl.sealHash(), nonce, tpl.number);
    if (bytesToBigInt(result) <= targetForDifficulty(credit)) return new Header({ ...f, nonce, mixHash: mixDigest });
  }
}

test('a hashrate proof from a peer counts only real work on a recent block, once', async () => {
  const c = await newChain();
  await mineMany(c, 3);
  const proofs = new HashProofs({ chain: c });
  const header = await proofHeader(c, 4n);
  const wire = decodeProof(encodeProof(header, 4n));
  assert.equal(wire.credit, 4n);
  assert.equal(await proofs.add(wire.header, wire.credit), true);
  assert.equal(await proofs.add(header, 4n), false, 'stejný důkaz podruhé nic nepřidá');
  const s = proofs.summary(3600).get(bytesToHex(solo));
  assert.deepEqual([s.work, s.proofs, s.last], [4n, 1, Number(header.number)]);

  // More credit than the parent allows is refused, and so is work that does not meet the claimed credit.
  const other = await proofHeader(c, 1n, new Uint8Array(20).fill(0x77));
  assert.equal(await proofs.add(other, 1_000_000n), false, 'kredit nad obtížnost bloku');
  const weak = await proofHeader(c, 1n, new Uint8Array(20).fill(0x78));
  if (bytesToBigInt((await c.pow.compute(weak.sealHash(), weak.nonce, weak.number)).result) > targetForDifficulty(4n)) {
    assert.equal(await proofs.add(weak, 4n), false, 'práce nesplňuje udaný kredit');
  }
  // A forged mix fails the full Ethash check.
  const f = Object.fromEntries(Object.entries(other).filter(([k]) => !k.startsWith('_')));
  assert.equal(await proofs.add(new Header({ ...f, mixHash: new Uint8Array(32).fill(1) }), 1n), false, 'podvržený mix');

  // A proof on a block that is no longer among the latest is old news.
  const old = await proofHeader(c, 1n, new Uint8Array(20).fill(0x79));
  await mineMany(c, 8);
  assert.equal(await proofs.add(old, 1n), false, 'rodič je moc starý');
  assert.equal(decodeProof([new Uint8Array(3), new Uint8Array(1)]), null, 'rozbitá hlavička');
});

test("a solo miner's solution that is not a block becomes a proof, and the hashrate list shows it", async () => {
  const c = await newChain();
  await mineMany(c, 3);
  const proofs = new HashProofs({ chain: c });
  const work = new WorkManager({ chain: c, mempool: c.mempool, network: null, proofs });
  const sent = [];
  work.on('proof', (h, credit) => sent.push(credit));
  const w = await work.getWork(solo, { proofs: true });
  assert.equal(w.difficulty, (await work.getWork(solo)).difficulty, 'obtížnost bloku zůstává');
  // At difficulty 1 every hash is a block, so here the node is made to see a solution that does not reach the block.
  const quick = c.pow.quickCheck;
  c.pow.quickCheck = () => false;
  try {
    const nonce = new Uint8Array(8).fill(3);
    const { mixDigest } = await c.pow.compute(w.sealHash, nonce, w.number);
    const r = await work.submit(nonce, w.sealHash, mixDigest);
    assert.deepEqual([r.accepted, r.proof], [false, true]);
    assert.equal((await work.submit(nonce, w.sealHash, new Uint8Array(32))).proof, undefined, 'špatný mix důkaz není');
  } finally {
    c.pow.quickCheck = quick;
  }
  assert.equal(sent.length, 1, 'důkaz jde dál do sítě');
  assert.equal(c.head.number, 3n, 'důkaz není blok');
  const { methods } = createMethods({ chain: c, mempool: c.mempool, network: null, work, hashProofs: proofs, version: 'x', sendTx: () => {} });
  const now = await methods.aether_minerHashrates([{ seconds: 600 }]);
  const me = now.items.find((m) => m.address.toLowerCase() === bytesToHex(solo));
  assert.deepEqual([me.proofs, me.pool, me.blocks], [1, null, 0]);
  assert.ok(BigInt(me.work) > 0n);
});

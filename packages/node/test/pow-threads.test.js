// Ethash in threads (sync ahead of execution) must give exactly the result of the main thread, or the network would split.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Pow } from '../src/core/pow.js';
import { powJobs, sharesIn } from '../src/core/pow-jobs.js';
import { encodeBytesArray } from '../src/mining/pool.js';
import { Header } from '../src/core/types.js';
import { POW_DIR } from './helpers/chain.js';

const base = {
  parentHash: new Uint8Array(32).fill(1), miner: new Uint8Array(20).fill(2), stateRoot: new Uint8Array(32).fill(3), txRoot: new Uint8Array(32).fill(4),
  receiptsRoot: new Uint8Array(32).fill(5), logsBloom: new Uint8Array(256), difficulty: 1000n, number: 7n, gasLimit: 10_000_000n, gasUsed: 0n,
  timestamp: 1793404800n, extraData: new Uint8Array(32).fill(6), baseFee: 1_000_000_000n, mixHash: new Uint8Array(32), nonce: new Uint8Array(8),
};

test('threads compute the same Ethash result as the main thread, and remember it', async () => {
  const main = new Pow(POW_DIR);
  const threaded = new Pow(POW_DIR, { threads: 2 });
  try {
    assert.equal(threaded.threads.size, 2);
    const jobs = Array.from({ length: 12 }, (_, i) => ({ sealHash: randomBytes(32), nonce: randomBytes(8), number: BigInt(1 + i * 997) }));
    threaded.prefetch(jobs);
    for (const j of jobs) {
      const a = await main.compute(j.sealHash, j.nonce, j.number);
      const b = await threaded.compute(j.sealHash, j.nonce, j.number);
      assert.deepEqual(b.mixDigest, a.mixDigest);
      assert.deepEqual(b.result, a.result);
    }
    // The prefetched promise is the one execution picks up.
    assert.equal(threaded.compute(jobs[0].sealHash, jobs[0].nonce, jobs[0].number), threaded.compute(jobs[0].sealHash, jobs[0].nonce, jobs[0].number));
  } finally {
    await threaded.stop();
  }
});

test('a failed thread falls back to the main thread', async () => {
  const pow = new Pow(POW_DIR, { threads: 1 });
  const ref = new Pow(POW_DIR);
  await pow.threads.slots[0].worker.terminate();
  const sealHash = randomBytes(32);
  const nonce = randomBytes(8);
  const a = await ref.compute(sealHash, nonce, 5n);
  const b = await pow.compute(sealHash, nonce, 5n);
  assert.deepEqual(b.mixDigest, a.mixDigest);
  await pow.stop();
});

test('pool shares are found in the call data the pool server sends', () => {
  const shares = [3n, 4n, 5n].map((n) => new Header({ ...base, number: n, nonce: randomBytes(8) }));
  const data = encodeBytesArray(Buffer.from('a1b2c3d4', 'hex'), shares.map((h) => h.encode()));
  const found = sharesIn(new Uint8Array(data));
  assert.deepEqual(found.map((h) => h.number), [3n, 4n, 5n]);
  assert.deepEqual(found[1].sealHash(), shares[1].sealHash());
  // Other data is ignored without an error.
  assert.deepEqual(sharesIn(new Uint8Array(0)), []);
  assert.deepEqual(sharesIn(randomBytes(300)), []);
  assert.deepEqual(sharesIn(Buffer.concat([Buffer.alloc(4), Buffer.alloc(31), Buffer.from([32]), Buffer.alloc(31), Buffer.from([200])])), []);
});

test('only shares the precompile accepts are computed ahead, at most a few dozen per block', () => {
  const header = new Header({ ...base, number: 70_000n });
  const ok = new Header({ ...base, number: 65_000n });            // previous epoch
  const old = new Header({ ...base, number: 10n });                // two epochs back: the precompile rejects it
  const future = new Header({ ...base, number: 70_001n });         // above the block
  const tx = { data: new Uint8Array(encodeBytesArray(Buffer.alloc(4), [ok, old, future].map((h) => h.encode()))) };
  const jobs = powJobs({ header, txs: [tx] });
  assert.deepEqual(jobs.map((j) => j.number), [70_000n, 65_000n]);
  const many = { data: new Uint8Array(encodeBytesArray(Buffer.alloc(4), Array.from({ length: 64 }, () => ok.encode()))) };
  assert.ok(powJobs({ header, txs: [many, many, many] }).length <= 66);
});

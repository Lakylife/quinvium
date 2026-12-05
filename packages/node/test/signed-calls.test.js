// Signed P2P steps of buyers without QU: which calls a node accepts, keeps and lets go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { SignedCalls, parseSignedCall } from '../src/watch/signed-calls.js';

const to = new Uint8Array(20).fill(7);
const selector = (sig) => keccak_256(new TextEncoder().encode(sig)).subarray(0, 4);
const word = (n) => { const w = new Uint8Array(32); new DataView(w.buffer).setBigUint64(24, BigInt(n)); return w; };
/** claimFor(lockId, secret, fee, deadline, signature) with a 65-byte signature. */
const claimFor = (deadline, extra = 0) => Buffer.concat([selector('claimFor(bytes32,bytes32,uint256,uint256,bytes)'), word(1), word(2), word(3), word(deadline), word(160), word(65), new Uint8Array(96 + extra)]);

test('only the three signed calls with a readable deadline are recognised', () => {
  assert.equal(parseSignedCall(to, claimFor(1_000)), 1_000);
  assert.equal(parseSignedCall(to, Buffer.concat([selector('cancelOffer(uint256)'), word(1), word(1), word(1), word(1), word(1)])), null);
  assert.equal(parseSignedCall(new Uint8Array(19), claimFor(1_000)), null);
  assert.equal(parseSignedCall(to, claimFor(1_000, 2_000)), null, 'too large');
  const huge = claimFor(1);
  huge[4 + 32 * 3] = 1;
  assert.equal(parseSignedCall(to, huge), null, 'a deadline beyond 64 bits');
});

test('a call is kept until its deadline, only once, and leaves when it starts to revert', async () => {
  let clock = 1_000_000_000;
  let reverts = false;
  const pool = new SignedCalls({ now: () => clock, simulate: async () => { if (reverts) throw new Error('execution reverted'); } });
  try {
    const nowS = clock / 1000;
    await assert.rejects(pool.add(to, claimFor(nowS - 1)), /expired/);
    await assert.rejects(pool.add(to, claimFor(nowS + 2 * 86400)), /too far/);
    reverts = true;
    await assert.rejects(pool.add(to, claimFor(nowS + 60)), /reverted/);
    reverts = false;
    const key = await pool.add(to, claimFor(nowS + 60));
    assert.ok(key);
    assert.equal(await pool.add(to, claimFor(nowS + 60)), null);
    assert.equal(pool.list(to).length, 1);
    assert.equal(pool.list(new Uint8Array(20)).length, 0);
    await pool.add(to, claimFor(nowS + 600));
    reverts = true;
    await pool.recheck();
    assert.equal(pool.list().length, 0, 'calls that no longer pass are dropped');
    reverts = false;
    await pool.add(to, claimFor(nowS + 60));
    clock += 61_000;
    assert.equal(pool.list().length, 0, 'an expired call is not listed');
  } finally { pool.stop(); }
});

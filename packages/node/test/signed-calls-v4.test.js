// The v4 take has a uint64 counterTimelock before the fee. Its deadline moved by one ABI word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface, ZeroAddress, ZeroHash, getBytes, hexlify } from 'ethers';
import { AetherNode } from '../src/node.js';
import { SignedCalls } from '../src/watch/signed-calls.js';

const legacy = new Interface(['function takeFor(address,uint256,uint256,address,bytes32,uint256,uint256,bytes)']);
const v4 = new Interface(['function takeFor(address,uint256,uint256,address,bytes32,uint64,uint256,uint256,bytes)']);
const common = new Interface([
  'function reportCounterLockFor(uint256,bytes32,uint256,uint256,bytes)',
  'function claimFor(bytes32,bytes32,uint256,uint256,bytes)',
]);
const old = new Uint8Array(20).fill(1);
const current = new Uint8Array(20).fill(0xab);
const address = hexlify(current);
const args = [address, 123, 900, address, ZeroHash];
const now = 1_000_000;
const deadline = now + 900;
const sig = new Uint8Array(65);
const take = getBytes(legacy.encodeFunctionData('takeFor', [...args, 3, deadline, sig]));
const takeV4 = (expiry = deadline) => getBytes(v4.encodeFunctionData('takeFor', [...args, now + 14400, 3, expiry, sig]));

test('the v4 take is disabled by default and scoped to one address when configured', async (t) => {
  let runs = 0;
  const options = { simulate: async () => { runs++; return '0x' + '1'.repeat(64); }, now: () => now * 1000 };
  for (const exchange4 of [ZeroAddress, '0x1234', {}, 'zz'.repeat(20)]) {
    assert.throws(() => new SignedCalls({ ...options, exchange4 }), /Invalid P2PExchange4/);
  }
  const base = new SignedCalls(options);
  const both = new SignedCalls({ ...options, exchange4: address.toUpperCase() });
  t.after(() => { base.stop(); both.stop(); });
  await assert.rejects(base.add(current, takeV4()), /not a signed P2P call/);
  await assert.rejects(both.add(old, takeV4()), /not a signed P2P call/);
  await assert.rejects(both.add(current, take), /not a signed P2P call/);
  await assert.rejects(both.add(current, takeV4().slice(0, 4 + 7 * 32)), /not a signed P2P call/);
  await assert.rejects(both.add(current, takeV4(now)), /expired/);
  await assert.rejects(both.add(current, takeV4(now + 86401)), /too far/);
  assert.equal(runs, 0);
  assert.ok(await base.add(old, take));
  assert.ok(await both.add(old, take));
  assert.ok(await both.add(current, takeV4()));
  assert.equal(await both.add(current, takeV4()), null);
  assert.equal(runs, 3);
  assert.equal(both.list(current)[0].deadline, deadline);
  assert.equal(both.list(old)[0].deadline, deadline);
  for (const to of [old, current]) {
    assert.ok(await both.add(to, getBytes(common.encodeFunctionData('reportCounterLockFor', [1, ZeroHash, 1, deadline, sig]))));
    assert.ok(await both.add(to, getBytes(common.encodeFunctionData('claimFor', [ZeroHash, ZeroHash, 1, deadline, sig]))));
  }
  assert.equal(both.list().length, 6);
});

test('a v4 relay requires local chain 52414 and a simulated trade id', async (t) => {
  const wrongChain = new AetherNode({ network: 'dev', dataDir: ':memory:', p2pExchange4: address });
  await assert.rejects(wrongChain.start(), /requires local chain 52414/);
  let result;
  const pool = new SignedCalls({ exchange4: address, simulate: async () => result, now: () => now * 1000 });
  t.after(() => pool.stop());
  for (result of ['0x', ZeroHash, '0x01', undefined]) {
    await assert.rejects(pool.add(current, takeV4()), /Missing P2PExchange4 trade id/);
  }
  assert.equal(pool.list().length, 0);
});

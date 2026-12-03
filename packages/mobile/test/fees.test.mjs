import test from 'node:test';
import assert from 'node:assert/strict';
import { RpcError } from '../src/core/jsonrpc.js';
import { feeEstimates, tierCost } from '../src/core/fees.js';

const GWEI = 10n ** 9n;

test('the node\'s recommendation is used as it is', async () => {
  const e = { baseFee: '1000000000', blockTime: 15, tiers: { slow: { tip: '1', maxFee: '2', blocks: 5, seconds: 75 }, normal: { tip: '2', maxFee: '3', blocks: 2, seconds: 30 }, fast: { tip: '3', maxFee: '4', blocks: 1, seconds: 15 } } };
  assert.deepEqual(await feeEstimates(async () => e), e);
});

test('a node without aether_feeEstimates: standard methods, the same tiers as the desktop wallet', async () => {
  const call = async (m) => {
    if (m === 'aether_feeEstimates') throw new RpcError('the method does not exist', -32601);
    if (m === 'eth_maxPriorityFeePerGas') return `0x${GWEI.toString(16)}`;
    if (m === 'eth_feeHistory') return { baseFeePerGas: ['0x1', `0x${(10n * GWEI).toString(16)}`] };
    throw new Error(m);
  };
  const e = await feeEstimates(call);
  assert.equal(e.tiers.normal.tip, GWEI.toString());
  assert.equal(e.tiers.normal.maxFee, (15n * GWEI + GWEI).toString());
  assert.equal(e.tiers.slow.maxFee, ((125n * GWEI) / 10n + GWEI / 2n).toString());
  assert.equal(e.tiers.fast.maxFee, (20n * GWEI + 2n * GWEI).toString());
  assert.deepEqual([e.tiers.slow.seconds, e.tiers.normal.seconds, e.tiers.fast.seconds], [75, 30, 15]);
});

test('a node that does not answer is not mistaken for one without the method', async () => {
  const down = Object.assign(new Error('timeout'), { down: true });
  await assert.rejects(feeEstimates(async () => { throw down; }), /timeout/);
});

test('the cost of a tier: the most it can cost and what it likely costs', () => {
  const fees = { baseFee: (10n * GWEI).toString(), tiers: { normal: { tip: GWEI.toString(), maxFee: (16n * GWEI).toString(), blocks: 2, seconds: 30 } } };
  const c = tierCost(fees, 'normal', 21000n);
  assert.equal(c.max, 21000n * 16n * GWEI);
  assert.equal(c.likely, 21000n * 11n * GWEI);
  assert.equal(c.seconds, 30);
});

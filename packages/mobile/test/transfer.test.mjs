import test from 'node:test';
import assert from 'node:assert/strict';
import { Transaction } from 'ethers';
import { RpcError } from '../src/core/jsonrpc.js';
import { broadcast, checkRecipient, estimateGas, maxSendable, prepareTransfer, record, replacement, signTransfer } from '../src/core/transfer.js';

const KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const FROM = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
const TO = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const GWEI = 10n ** 9n;
const QU = 10n ** 18n;
const fees = { baseFee: (10n * GWEI).toString(), tiers: {
  slow: { tip: (GWEI / 2n).toString(), maxFee: (13n * GWEI).toString(), blocks: 5, seconds: 75 },
  normal: { tip: GWEI.toString(), maxFee: (16n * GWEI).toString(), blocks: 2, seconds: 30 },
  fast: { tip: (2n * GWEI).toString(), maxFee: (22n * GWEI).toString(), blocks: 1, seconds: 15 },
} };

test('the recipient: checksum, typos and the zero address', () => {
  assert.equal(checkRecipient(TO.toLowerCase()), TO);
  assert.equal(checkRecipient(` ${TO} `), TO);
  assert.throws(() => checkRecipient(TO.replace('C51812', 'c51812')), (e) => e.reason === 'checksum');
  assert.throws(() => checkRecipient('0x1234'), (e) => e.reason === 'invalid');
  assert.throws(() => checkRecipient('vitalik.eth'), (e) => e.reason === 'invalid');
  assert.throws(() => checkRecipient(`0x${'0'.repeat(40)}`), (e) => e.reason === 'zero');
});

test('gas: exactly 21,000 for an account, headroom for a contract', async () => {
  assert.equal(await estimateGas(async () => '0x5208', FROM, TO, QU), 21000n);
  assert.equal(await estimateGas(async () => '0xc350', FROM, TO, QU), 60000n);
  // not enough coins for the amount yet: the estimate is asked without it
  const seen = [];
  const call = async (m, [tx]) => { seen.push(tx.value); if (tx.value !== '0x0') throw new RpcError('insufficient funds'); return '0x5208'; };
  assert.equal(await estimateGas(call, FROM, TO, 5n * QU), 21000n);
  assert.deepEqual(seen, ['0x4563918244f40000', '0x0']);
});

test('the most that can be sent leaves the highest fee of the tier', () => {
  assert.equal(maxSendable(QU, fees, 'normal', 21000n), QU - 21000n * 16n * GWEI);
  assert.equal(maxSendable(1000n, fees, 'fast', 21000n), 0n);
});

test('a transfer is prepared, signed on the phone for this chain only, and recorded', async () => {
  const call = async (m, p) => {
    assert.equal(m, 'eth_getTransactionCount');
    assert.deepEqual(p, [FROM, 'pending']);
    return '0x7';
  };
  const tx = await prepareTransfer(call, { chainId: 52401, from: FROM, to: TO, value: 25n * QU, gas: 21000n, fees, tier: 'fast' });
  assert.deepEqual(tx, { type: 2, chainId: 52401, nonce: 7, to: TO, value: '0x15af1d78b58c40000', data: '0x', gasLimit: '0x5208', maxFeePerGas: `0x${(22n * GWEI).toString(16)}`, maxPriorityFeePerGas: `0x${(2n * GWEI).toString(16)}` });
  const { raw, hash } = await signTransfer(KEY, tx);
  const parsed = Transaction.from(raw);
  assert.equal(parsed.from, FROM);
  assert.equal(parsed.chainId, 52401n);
  assert.equal(parsed.hash, hash);
  assert.equal(parsed.value, 25n * QU);
  const r = record(tx, hash, raw, { from: FROM, at: 5 });
  assert.equal(r.value, (25n * QU).toString());
  assert.equal(r.nonce, 7);
  assert.equal(r.raw, raw);
});

test('a node that already has the transaction counts as a success', async () => {
  assert.equal(await broadcast(async () => '0xabc', '0x02', '0xabc'), '0xabc');
  assert.equal(await broadcast(async () => { throw new RpcError('already known'); }, '0x02', '0xdef'), '0xdef');
  await assert.rejects(broadcast(async () => { throw new RpcError('insufficient funds for gas * price + value'); }, '0x02', '0xdef'), /insufficient/);
});

test('speeding up pays at least 10 % more and at least the fast tier; cancelling pays oneself nothing', () => {
  const old = { from: FROM, to: TO, value: (25n * QU).toString(), data: '0x', gasLimit: '0x5208', nonce: 7, chainId: 52401, maxFeePerGas: `0x${(30n * GWEI).toString(16)}`, maxPriorityFeePerGas: `0x${(1n * GWEI).toString(16)}` };
  const up = replacement(old, fees);
  assert.equal(up.nonce, 7);
  assert.equal(BigInt(up.maxFeePerGas), 33n * GWEI);   // 30 + 10 %
  assert.equal(BigInt(up.maxPriorityFeePerGas), 2n * GWEI);   // the fast tier is more than 1.1 gwei
  assert.equal(BigInt(up.value), 25n * QU);
  const cancel = replacement(old, fees, { cancel: true });
  assert.equal(cancel.to, FROM);
  assert.equal(cancel.value, '0x0');
  assert.equal(cancel.gasLimit, '0x5208');
});

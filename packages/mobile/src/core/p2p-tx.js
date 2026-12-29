// Transactions of the P2P market, signed on the phone: on Quinvium with the wallet's EIP-1559 fees, on BNB Chain with
// its gas price. The chain ID always comes from the wallet's own settings, never from a node.
import { Transaction, Wallet } from 'ethers';
import { feeEstimates } from './fees.js';
import { broadcast } from './transfer.js';

const hex = (v) => `0x${BigInt(v).toString(16)}`;

/** A step that cannot be paid for: the wallet lacks the coin for the fee (and the value) on that chain. */
export class LowFunds extends Error {
  constructor(need, have) {
    super('Not enough coins for the network fee');
    this.reason = 'lowGas';
    this.need = need;
    this.have = have;
  }
}

/** Gas for a call with a quarter of headroom: contract calls may take a little more when the state changes meanwhile. */
export async function estimate(call, { from, to, data, value = 0n }) {
  const gas = BigInt(await call('eth_estimateGas', [{ from, to, data, value: hex(value) }]));
  return (gas * 125n) / 100n;
}

/**
 * Prepares, signs and hands over one call. `legacy` uses eth_gasPrice (BNB Chain); otherwise the normal tier of the
 * Quinvium fee estimate. Returns the transaction hash. `gas` skips the estimate (tests, or a known step).
 */
export async function sendCall(call, { chainId, privateKey, from, to, data, value = 0n, gas, legacy = false, beforeSend }) {
  const limit = gas ?? (await estimate(call, { from, to, data, value }));
  let fee;
  if (legacy) {
    const price = BigInt(await call('eth_gasPrice', []));
    fee = { type: 0, gasPrice: hex(price), max: price };
  } else {
    const t = (await feeEstimates(call)).tiers.normal;
    fee = { type: 2, maxFeePerGas: hex(t.maxFee), maxPriorityFeePerGas: hex(t.tip), max: BigInt(t.maxFee) };
  }
  const [balance, nonce] = await Promise.all([
    call('eth_getBalance', [from, 'latest']).then(BigInt),
    call('eth_getTransactionCount', [from, 'pending']).then((n) => Number(BigInt(n))),
  ]);
  const need = limit * fee.max + BigInt(value);
  if (balance < need) throw new LowFunds(need, balance);
  const { max, ...priced } = fee;
  const tx = { ...priced, chainId, nonce, to, value: hex(value), data, gasLimit: hex(limit) };
  const raw = await new Wallet(privateKey).signTransaction(tx);
  const hash = Transaction.from(raw).hash;
  // Persist only the public id before the RPC request. A timeout does not imply the transaction was rejected.
  await beforeSend?.(hash);
  await broadcast(call, raw, hash);
  return hash;
}

/** Incomplete or unrelated receipts prove neither success nor failure. */
export function receiptStatus(receipt, hash) {
  if (typeof receipt?.transactionHash !== 'string' || receipt.transactionHash.toLowerCase() !== String(hash).toLowerCase()) return 'waiting';
  const status = receipt?.status;
  if (status === '0x1' || status === 1 || status === '1') return 'confirmed';
  if (status === '0x0' || status === 0 || status === '0') return 'failed';
  return 'waiting';
}

/** Waits until the transaction is in a block. A reverted one throws with reason `failed`. */
export async function waitReceipt(call, hash, { timeoutMs = 10 * 60_000, everyMs = 2500, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const r = await call('eth_getTransactionReceipt', [hash]).catch((e) => {
      if (e?.answered) throw e;
      return null;
    });
    const status = receiptStatus(r, hash);
    if (status === 'failed') throw Object.assign(new Error('The transaction failed'), { reason: 'failed', hash });
    if (status === 'confirmed') return r;
    if (Date.now() > until) throw Object.assign(new Error('The transaction is not in a block yet'), { reason: 'slow', hash });
    await sleep(everyMs);
  }
}

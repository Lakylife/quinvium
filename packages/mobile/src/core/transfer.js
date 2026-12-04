// Sending coins: checking the recipient, preparing an EIP-1559 transaction, signing it on the phone and handing it to a
// node. The chain ID comes from the wallet's own network list, never from the node, so a signature is valid only here.
import { Transaction, Wallet, getAddress, isAddress } from 'ethers';
import { tierCost } from './fees.js';

/** A JSON-RPC quantity: hex without leading zeros. */
const hex = (v) => `0x${BigInt(v).toString(16)}`;

/**
 * The recipient as a checksummed address. Errors: `invalid`, `checksum` (a typo in a mixed-case address),
 * `zero` (coins sent there are lost for good).
 */
export function checkRecipient(text) {
  const t = String(text ?? '').trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(t)) throw Object.assign(new Error('Invalid address'), { reason: 'invalid' });
  if (!isAddress(t)) throw Object.assign(new Error('Check the address: one character looks wrong'), { reason: 'checksum' });
  const address = getAddress(t);
  if (BigInt(address) === 0n) throw Object.assign(new Error('Coins sent to the zero address are lost for good'), { reason: 'zero' });
  return address;
}

export const GAS_TRANSFER = 21_000n;

/** Gas for a transfer, with headroom like the desktop wallet. A plain account needs exactly 21,000. */
export async function estimateGas(call, from, to, value) {
  const ask = (v) => call('eth_estimateGas', [{ from, to, value: hex(v), data: '0x' }]);
  let gas;
  try {
    gas = BigInt(await ask(value));
  } catch (e) {
    if (!e?.answered) throw e;
    gas = BigInt(await ask(0n));   // not enough coins for this amount yet; the gas does not depend on it
  }
  return gas <= GAS_TRANSFER ? GAS_TRANSFER : (gas * 12n) / 10n;
}

/** The most that can be sent: the balance minus the highest fee of the tier. */
export function maxSendable(balance, fees, tier, gas) {
  const left = BigInt(balance) - tierCost(fees, tier, gas).max;
  return left > 0n ? left : 0n;
}

/** An unsigned EIP-1559 transaction. */
export async function prepareTransfer(call, { chainId, from, to, value, gas, fees, tier }) {
  const nonce = Number(BigInt(await call('eth_getTransactionCount', [from, 'pending'])));
  const cost = tierCost(fees, tier, gas);
  return {
    type: 2, chainId, nonce, to, value: hex(value), data: '0x', gasLimit: hex(gas),
    maxFeePerGas: hex(cost.maxFeePerGas), maxPriorityFeePerGas: hex(cost.tip),
  };
}

/** Signs on the phone. Returns the raw transaction and its hash. */
export async function signTransfer(privateKey, tx) {
  const raw = await new Wallet(privateKey).signTransaction(tx);
  return { raw, hash: Transaction.from(raw).hash };
}

/**
 * Hands the signed transaction to the node. When the node already has it (for example after a retry on another node),
 * that is a success too: the hash is the same.
 */
export async function broadcast(call, raw, hash) {
  try {
    const sent = await call('eth_sendRawTransaction', [raw]);
    return String(sent ?? hash);
  } catch (e) {
    if (e?.answered && /already known|known transaction|already imported/i.test(e.message ?? '')) return hash;
    throw e;
  }
}

/** What the wallet remembers about a transaction it sent: enough to follow it, resend it, speed it up or cancel it. */
export function record(tx, hash, raw, extra = {}) {
  return {
    hash, from: extra.from, to: tx.to, value: BigInt(tx.value).toString(), data: tx.data, gasLimit: tx.gasLimit,
    nonce: tx.nonce, maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas, chainId: tx.chainId,
    at: extra.at ?? Date.now(), raw: raw.length <= 32 * 1024 ? raw : undefined,
  };
}

/**
 * A stuck transaction again with the same nonce and a higher fee: at least 10 % more (the node's rule) and at least the
 * fast tier. A cancellation is an empty payment to oneself.
 */
export function replacement(old, fees, { cancel = false } = {}) {
  const fast = fees.tiers.fast;
  const atLeast = (a, b) => (a > b ? a : b);
  const bump = (v) => (BigInt(v) * 11n + 9n) / 10n;
  const tip = atLeast(bump(old.maxPriorityFeePerGas), BigInt(fast.tip));
  const maxFee = atLeast(atLeast(bump(old.maxFeePerGas), BigInt(fast.maxFee)), tip);
  const body = cancel
    ? { to: old.from, value: '0x0', data: '0x', gasLimit: hex(GAS_TRANSFER) }
    : { to: old.to, value: hex(old.value), data: old.data ?? '0x', gasLimit: old.gasLimit };
  return { type: 2, chainId: old.chainId, nonce: old.nonce, ...body, maxFeePerGas: hex(maxFee), maxPriorityFeePerGas: hex(tip) };
}

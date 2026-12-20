// The buyer's secret of a P2P trade. Its sha256 hash locks both sides of the swap; whoever knows the secret before the
// buyer claims the QU could take the buyer's USDT, so it never leaves the phone until the claim reveals it on chain.
//
// The phone derives each secret from the account's private key (HMAC-SHA256 with the network, the exchange and a
// counter) and also keeps it in secure storage (the iOS Keychain or the Android Keystore). Secure storage is the copy the
// wallet uses; the derivation means that a wallet restored from the same phrase on a new phone finds the secret of a
// running trade again, so locked coins are never lost with the phone. The Explorer and the desktop app make random
// secrets instead, which only the browser that made them knows.
import { computeHmac, concat, getBytes, sha256, toUtf8Bytes, zeroPadValue, toBeHex } from 'ethers';

const DOMAIN = toUtf8Bytes('Quinvium P2P secret v1');
/** How many secrets of an account are tried when one is missing from secure storage. */
export const SEARCH = 256;

/** The secret number `index` of an account on an exchange. */
export function deriveSecret(privateKey, chainId, exchange, index) {
  const data = concat([DOMAIN, zeroPadValue(toBeHex(chainId), 32), getBytes(exchange), zeroPadValue(toBeHex(index), 32)]);
  return computeHmac('sha256', getBytes(privateKey), data);
}

/** The hash both locks of a trade use (AtomicSwap checks sha256(secret)). */
export const hashOf = (secret) => sha256(secret);

/**
 * The first secret from `start` on whose hash the exchange does not know yet (tradeByHashlock is 0): a hash can serve
 * one trade only. `used(hash)` answers that question. Returns { secret, hash, index }.
 */
export async function freshSecret(privateKey, chainId, exchange, start, used) {
  for (let index = start; index < start + SEARCH; index++) {
    const secret = deriveSecret(privateKey, chainId, exchange, index);
    const hash = hashOf(secret);
    if (!(await used(hash))) return { secret, hash, index };
  }
  throw new Error('No unused secret found');
}

/** Finds the secret of a hash among the first secrets of an account, or null (a trade started elsewhere). */
export function findSecret(privateKey, chainId, exchange, hash, upTo = SEARCH) {
  const want = String(hash).toLowerCase();
  for (let index = 0; index < upTo; index++) {
    const secret = deriveSecret(privateKey, chainId, exchange, index);
    if (hashOf(secret).toLowerCase() === want) return { secret, index };
  }
  return null;
}

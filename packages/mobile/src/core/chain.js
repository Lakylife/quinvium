// Reading the chain for the home screen: the latest blocks and the tokens an address holds.
import { AbiCoder } from 'ethers';

const coder = AbiCoder.defaultAbiCoder();

/** The latest blocks with their number of transactions. A node without aether_recentBlocks is read block by block. */
export async function recentBlocks(call, count = 5) {
  try {
    const list = await call('aether_recentBlocks', [count, 0]);
    if (Array.isArray(list)) return list.slice(0, count).map((b) => ({ number: Number(b.number), txs: Number(b.txCount ?? 0), time: Number(b.timestamp) * 1000, hash: b.hash }));
  } catch (e) {
    if (!e?.answered) throw e;
  }
  const head = Number(BigInt(await call('eth_blockNumber', [])));
  const blocks = await Promise.all(Array.from({ length: Math.min(count, head + 1) }, (_, i) => call('eth_getBlockByNumber', [`0x${(head - i).toString(16)}`, false])));
  return blocks.filter(Boolean).map((b) => ({ number: Number(BigInt(b.number)), txs: (b.transactions ?? []).length, time: Number(BigInt(b.timestamp ?? 0)) * 1000, hash: b.hash }));
}

/**
 * Tokens the address holds, from the node's index (aether_addressInfo). Anyone can create a token with any name, so
 * the wallet shows the contract address with it. A node without the index returns no tokens.
 */
export async function tokenBalances(call, address) {
  const info = await call('aether_addressInfo', [address]).catch(() => null);
  const read = (to, data) => call('eth_call', [{ to, data }, 'latest']);
  const owner = coder.encode(['address'], [address]).slice(2);
  const rows = await Promise.all((info?.tokens ?? []).slice(0, 30).map(async (token) => {
    try {
      const [symbol, decimals, balance] = await Promise.all([read(token, '0x95d89b41'), read(token, '0x313ce567'), read(token, `0x70a08231${owner}`)]);
      return { token, symbol: String(coder.decode(['string'], symbol)[0]).slice(0, 12), decimals: Number(BigInt(decimals)), balance: BigInt(balance).toString() };
    } catch {
      return null;
    }
  }));
  return rows.filter((r) => r && r.balance !== '0');
}

/** Accounts of a restored phrase that were used before: the first ones with coins or transactions, with a gap of 3. */
export async function usedAccounts(call, addressAt, { from = 1, gap = 3, max = 20 } = {}) {
  let last = from - 1;
  for (let i = from; i < max && i - last <= gap; i++) {
    const a = addressAt(i);
    const [nonce, balance] = await Promise.all([call('eth_getTransactionCount', [a, 'latest']), call('eth_getBalance', [a, 'latest'])]);
    if (BigInt(nonce) > 0n || BigInt(balance) > 0n) last = i;
  }
  return last;
}

// Reading the chain: the latest blocks and one block with its transactions, the tokens an address holds, and what the
// node's index knows about an address.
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

const hex = (n) => `0x${Number(n).toString(16)}`;
/**
 * A whole number of wei from the node's index, which sums amounts as floating point: close enough to show, never to pay.
 * It keeps 15 significant digits, so a sum of 1561.25 QU shows as 1561.25 and not as 1561.2499.
 */
const approxWei = (v) => {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n <= 0) return 0n;
  const [digits, exp] = n.toExponential(14).split('e');
  const shift = Number(exp) - 14;
  return shift >= 0 ? BigInt(digits.replace('.', '')) * 10n ** BigInt(shift) : BigInt(Math.round(n));
};

/**
 * One block: time, miner, the miner's income and how full it is. null when the chain has no such block yet.
 * The income comes from the node's aether_blockIncome; without it, reward and fees are null.
 */
export async function blockDetail(call, number) {
  const tag = hex(number);
  const [b, income] = await Promise.all([
    call('eth_getBlockByNumber', [tag, false]),
    call('aether_blockIncome', [tag]).catch((e) => {
      if (!e?.answered) throw e;
      return null;
    }),
  ]);
  if (!b) return null;
  return {
    number: Number(BigInt(b.number)), hash: b.hash, parentHash: b.parentHash, miner: b.miner,
    time: Number(BigInt(b.timestamp ?? 0)) * 1000, txCount: (b.transactions ?? []).length,
    gasUsed: BigInt(b.gasUsed ?? 0), gasLimit: BigInt(b.gasLimit ?? 0), baseFee: BigInt(b.baseFeePerGas ?? 0), difficulty: BigInt(b.difficulty ?? 0),
    reward: income ? BigInt(income.reward) : null,
    fees: income ? BigInt(income.baseFees) + BigInt(income.tips) : null,
  };
}

/**
 * Transactions of a block, a page at a time: from the node's index (with their result), or from the block itself on a
 * node without the index (the result is not known then).
 * @returns {Promise<{ total: number, items: { hash: string, from: string, to: string|null, value: string, ok: boolean|null }[] }>}
 */
export async function blockTxs(call, number, { limit = 25, offset = 0 } = {}) {
  try {
    const r = await call('aether_txs', [{ fromBlock: number, toBlock: number, order: 'asc', limit, offset }]);
    if (r && Array.isArray(r.items)) {
      return {
        total: Number(r.total ?? r.items.length),
        items: r.items.map((x) => ({ hash: x.hash, from: x.from, to: x.to ?? null, value: BigInt(x.value ?? 0).toString(), ok: x.status === undefined ? null : Number(x.status) === 1 })),
      };
    }
  } catch (e) {
    if (!e?.answered) throw e;
  }
  const b = await call('eth_getBlockByNumber', [hex(number), true]);
  const all = (b?.transactions ?? []).filter((x) => x && typeof x === 'object');
  return {
    total: all.length,
    items: all.slice(offset, offset + limit).map((x) => ({ hash: x.hash, from: x.from, to: x.to ?? null, value: BigInt(x.value ?? 0).toString(), ok: null })),
  };
}

/** A token's symbol, name, decimals and the balance of `owner`. Fields the contract does not answer stay null. */
export async function tokenInfo(call, token, owner) {
  const read = (data) => call('eth_call', [{ to: token, data }, 'latest']);
  const text = (raw) => {
    try {
      return String(coder.decode(['string'], raw)[0]).slice(0, 40) || null;
    } catch {
      return null;
    }
  };
  const [symbol, name, decimals, balance] = await Promise.all([
    read('0x95d89b41').then(text, () => null),
    read('0x06fdde03').then(text, () => null),
    read('0x313ce567').then((v) => Number(BigInt(v)), () => null),
    owner ? read(`0x70a08231${coder.encode(['address'], [owner]).slice(2)}`).then((v) => BigInt(v).toString(), () => null) : null,
  ]);
  return { token, symbol: symbol?.slice(0, 12) ?? null, name, decimals: decimals !== null && decimals <= 36 ? decimals : null, balance };
}

/**
 * What the node's index knows about an address: received and sent (with fees), mined blocks and pool payouts. null on
 * a node without the index. Sums are approximate (see approxWei).
 */
export async function addressSummary(call, address) {
  const [info, payouts] = await Promise.all([
    call('aether_addressInfo', [address]).catch((e) => {
      if (!e?.answered) throw e;
      return null;
    }),
    call('aether_poolPayouts', [address, 1, 0]).catch(() => null),
  ]);
  if (!info?.sent) return null;
  return {
    received: { count: Number(info.received?.count ?? 0), value: approxWei(info.received?.value) },
    sent: { count: Number(info.sent.count ?? 0), value: approxWei(info.sent.value), fees: approxWei(info.sent.fees) },
    mined: { blocks: Number(info.mined?.blocks ?? 0), income: approxWei(info.mined?.income) },
    payouts: { count: Number(payouts?.total ?? info.poolPayouts ?? 0), sum: payouts?.sum !== undefined ? BigInt(payouts.sum) : null },
  };
}

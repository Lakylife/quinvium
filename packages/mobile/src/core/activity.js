// Account activity, easy to read: payments sent from this phone (also while pending), received payments, token transfers,
// pool payouts and mining rewards per day. The node's index (aether_txs and friends) provides what happened on the chain;
// a node without the index returns only what this phone sent. Ported from the browser extension's activityFeed.
import { AbiCoder, getAddress, id } from 'ethers';

const DROP_DEPTH = 3;   // nonces used this deep in the chain can no longer be undone by a reorganisation
const FEED = { local: 25, txs: 30, transfers: 40, payouts: 20, days: 7, rows: 40, receipts: 15 };
const WRAPPED_COIN = '0xae0000000000000000000000000000000000000a';
const WITHDRAWAL_TOPIC = id('Withdrawal(address,uint256)');
const NATIVE_BACK = new Set([
  'swapExactTokensForNative(uint256,uint256,address[],address,uint256)',
  'removeLiquidityNative(address,uint256,uint256,uint256,address,uint256)',
  'withdraw(uint256)',
].map((sig) => id(sig).slice(0, 10)));
const hex = (v) => `0x${BigInt(v).toString(16)}`;
const coder = AbiCoder.defaultAbiCoder();

/**
 * Finds out what happened to transactions sent from this phone. A pending one ends in one of three ways: it gets mined;
 * its nonce is used by another transaction (then it never happens and nothing leaves the account); or the node forgot it,
 * for example after an outage. The signed transaction is still valid then, so it is sent again, the same one.
 */
export async function withStatus(call, list) {
  let head = null;
  const used = new Map();
  const usedNonce = (from) => {
    if (!used.has(from)) {
      used.set(from, (async () => {
        head ??= Number(BigInt(await call('eth_blockNumber', [])));
        return Number(BigInt(await call('eth_getTransactionCount', [from, hex(Math.max(0, head - DROP_DEPTH))])));
      })().catch(() => null));
    }
    return used.get(from);
  };
  return Promise.all(list.map(async (a) => {
    if (a.done) return a;
    const receipt = await call('eth_getTransactionReceipt', [a.hash]).catch(() => undefined);
    if (receipt === undefined) return a;
    if (receipt) return { ...a, done: true, pending: false, failed: Number(receipt.status) !== 1 };
    if (a.nonce === undefined) return { ...a, pending: true };
    const nonce = await usedNonce(a.from);
    if (nonce !== null && nonce > Number(a.nonce)) {
      const again = await call('eth_getTransactionReceipt', [a.hash]).catch(() => undefined);
      if (again === undefined) return a;
      return again ? { ...a, done: true, pending: false, failed: Number(again.status) !== 1 } : { ...a, done: true, pending: false, dropped: true };
    }
    // A replaced one is not sent again: it would bring back a cancelled payment.
    if (a.raw && !a.replacedBy) {
      const known = await call('eth_getTransactionByHash', [a.hash]).catch(() => undefined);
      if (known === null) await call('eth_sendRawTransaction', [a.raw]).catch(() => {});
    }
    return { ...a, pending: true };
  }));
}

const metaCache = new Map();
/** Token symbol and decimals, or null for anything that is not a token. */
export function tokenMeta(call, chainId, token) {
  const key = `${chainId}:${token.toLowerCase()}`;
  if (!metaCache.has(key)) {
    const read = (data) => call('eth_call', [{ to: token, data }, 'latest']);
    metaCache.set(key, Promise.all([read('0x95d89b41'), read('0x313ce567')])
      .then(([symbol, decimals]) => ({ symbol: String(coder.decode(['string'], symbol)[0]).slice(0, 12), decimals: Number(BigInt(decimals)) }))
      .catch(() => {
        metaCache.delete(key);
        return null;
      }));
  }
  return metaCache.get(key);
}

const poolCache = new Map();
function poolName(call, chainId, pool) {
  const key = `${chainId}:${pool.toLowerCase()}`;
  if (!poolCache.has(key)) poolCache.set(key, call('aether_pools', [{ query: pool.toLowerCase(), limit: 1 }]).then((r) => r?.items?.[0]?.name ?? null, () => null));
  return poolCache.get(key);
}

/**
 * @param {object} o
 * @param {(method: string, params: unknown[]) => Promise<any>} o.call
 * @param {{ chainId: number, symbol: string }} o.net
 * @param {string} o.address
 * @param {object[]} o.sent transactions this phone sent (newest first)
 * @param {number} [o.tz] the phone's offset from UTC in seconds, for mining rewards per day
 * @returns {Promise<{ items: object[], indexed: boolean, sent: object[] }>} `sent` with updated status, to be stored
 */
export async function activityFeed({ call, net, address, sent, tz = 0 }) {
  const me = address.toLowerCase();
  const { symbol, chainId } = net;
  const mine = sent.filter((a) => a.chainId === chainId && a.from?.toLowerCase() === me).slice(0, FEED.local);
  const [own, txs, transfers, payouts, mined] = await Promise.all([
    withStatus(call, mine).catch(() => mine),
    call('aether_txs', [{ address, limit: FEED.txs }]).catch(() => null),
    call('aether_addressTransfers', [address, FEED.transfers, 0]).catch(() => null),
    call('aether_poolPayouts', [address, FEED.payouts, 0]).catch(() => null),
    call('aether_minedByDay', [address, { days: FEED.days, tz }]).catch(() => null),
  ]);
  const rows = new Map();
  const row = (hash) => {
    if (!rows.has(hash)) rows.set(hash, { id: hash, hash, kind: 'tx', legs: [] });
    return rows.get(hash);
  };
  const sum = (a) => (a ? getAddress(a) : null);
  const coin = (value, sign) => ({ value: BigInt(value).toString(), decimals: 18, symbol, sign });
  for (const tx of txs?.items ?? []) {
    const r = row(tx.hash);
    const out = tx.from?.toLowerCase() === me;
    const inn = tx.to?.toLowerCase() === me;
    const value = BigInt(tx.value ?? 0);
    Object.assign(r, {
      time: Number(tx.timestamp) * 1000, status: Number(tx.status) === 1 ? 'ok' : 'failed', from: sum(tx.from), to: sum(tx.to), value: value.toString(),
      data: (tx.input ?? '0x').slice(0, 10), out, in: inn, block: Number(tx.blockNumber), nonce: Number(tx.nonce),
      fee: out ? (BigInt(tx.gasUsed ?? 0) * BigInt(tx.effectiveGasPrice ?? tx.gasPrice ?? 0)).toString() : null,
    });
    if (value > 0n && !(out && inn)) r.legs.push(coin(value, out ? -1 : 1));
  }
  const tokens = [...new Set((transfers?.items ?? []).map((x) => x.token.toLowerCase()))];
  const metas = new Map(await Promise.all(tokens.map(async (t) => [t, t === WRAPPED_COIN ? { symbol: `W${symbol}`, decimals: 18 } : await tokenMeta(call, chainId, t)])));
  for (const x of transfers?.items ?? []) {
    const [from, to] = [x.from.toLowerCase(), x.to.toLowerCase()];
    if (from === me && to === me) continue;
    const r = row(x.hash);
    const meta = metas.get(x.token.toLowerCase());
    const sign = to === me ? 1 : -1;
    r.legs.push(x.tokenId !== undefined
      ? { nft: String(x.tokenId), symbol: meta?.symbol ?? 'NFT', sign, token: x.token }
      : { value: String(x.value), decimals: meta?.decimals ?? 18, symbol: meta?.symbol ?? `${x.token.slice(0, 6)}…`, sign, token: x.token });
    r.time ??= Number(x.timestamp) * 1000;
    r.block ??= Number(x.number);
    r.status ??= 'ok';
    r.from ??= sum(x.from);
    r.to ??= sum(x.to);
    if (sign === 1) r.in = true;
    else r.out = true;
  }
  const pools = [...new Set((payouts?.items ?? []).map((p) => p.pool.toLowerCase()))];
  const names = new Map(await Promise.all(pools.map(async (p) => [p, await poolName(call, chainId, p)])));
  for (const p of payouts?.items ?? []) {
    const rid = `payout:${p.hash}:${p.pool.toLowerCase()}`;
    rows.set(rid, {
      id: rid, hash: p.hash, kind: 'payout', time: Number(p.timestamp) * 1000, status: 'ok', block: Number(p.number),
      pool: sum(p.pool), poolName: names.get(p.pool.toLowerCase()) ?? null, in: true, legs: [coin(p.amount, 1)],
    });
  }
  for (const d of mined?.items ?? []) {
    const rid = `mined:${d.start}`;
    rows.set(rid, {
      id: rid, kind: 'mining', time: Number(d.time) * 1000, day: Number(d.start) * 1000, status: 'ok', blocks: Number(d.blocks),
      first: d.first, last: d.last, in: true, legs: [coin(d.income, 1)],
    });
  }
  for (const a of own) {
    const known = rows.get(a.hash);
    if (known) {
      known.local = a;
      continue;
    }
    // Not in the node's index: pending, failed, replaced, dropped, or older than the first page of the index.
    const value = BigInt(a.value ?? 0);
    rows.set(a.hash, {
      id: a.hash, hash: a.hash, kind: 'tx', time: a.at,
      status: a.dropped ? 'dropped' : a.failed ? 'failed' : a.pending || !a.done ? (a.replacedBy ? 'replaced' : 'pending') : 'ok',
      from: a.from, to: a.to ?? null, value: value.toString(), data: (a.data ?? '0x').slice(0, 10), out: true, nonce: a.nonce,
      legs: value > 0n ? [coin(value, -1)] : [], local: a,
    });
  }
  const items = [...rows.values()].filter((r) => r.time).sort((x, y) => y.time - x.time).slice(0, FEED.rows);
  // The coin came back through an internal transfer (a swap to the coin, unwrapping): the Withdrawal event has the amount.
  const back = items.filter((r) => r.out && r.status === 'ok' && NATIVE_BACK.has(r.data) && !r.legs.some((l) => l.sign === 1 && !l.token)).slice(0, FEED.receipts);
  await Promise.all(back.map(async (r) => {
    const rc = await call('eth_getTransactionReceipt', [r.hash]).catch(() => null);
    const got = (rc?.logs ?? []).filter((l) => l.address?.toLowerCase() === WRAPPED_COIN && l.topics?.[0] === WITHDRAWAL_TOPIC)
      .reduce((s, l) => s + BigInt(l.data), 0n);
    if (got > 0n) r.legs.push(coin(got, 1));
  }));
  const changed = new Map(own.filter((a) => a.done).map((a) => [a.hash, a]));
  return { items, indexed: !!txs, sent: sent.map((a) => changed.get(a.hash) ?? a) };
}

/** Recipients this account sent coins to, newest first: for the chips under the address field. */
export function recentRecipients(items, sent, address, limit = 3) {
  const me = address.toLowerCase();
  const out = [];
  const add = (a) => {
    if (!a) return;
    const c = getAddress(a);
    if (c.toLowerCase() !== me && !out.includes(c)) out.push(c);
  };
  for (const a of sent) if (a.from?.toLowerCase() === me && BigInt(a.value ?? 0) > 0n) add(a.to);
  for (const r of items) if (r.kind === 'tx' && r.out && r.legs.some((l) => l.sign === -1 && !l.token)) add(r.to);
  return out.slice(0, limit);
}

/** How a row is shown: in, out, pending or failed. */
export function rowKind(r) {
  if (r.status === 'pending') return 'pending';
  if (r.status === 'failed' || r.status === 'dropped' || r.status === 'replaced') return 'failed';
  const plus = r.legs.some((l) => l.sign === 1);
  const minus = r.legs.some((l) => l.sign === -1);
  if (plus && !minus) return 'in';
  if (minus && !plus) return 'out';
  return r.out ? 'out' : 'in';
}

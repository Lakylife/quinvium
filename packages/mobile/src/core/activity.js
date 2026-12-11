// Account activity, easy to read: payments sent from this phone (also while pending), received payments, token transfers,
// pool payouts and mining rewards per day. The node's index (aether_txs and friends) provides what happened on the chain;
// a node without the index returns only what this phone sent. Ported from the browser extension's activityFeed, with
// pages: the list shows the newest rows and reads older ones when asked.
import { AbiCoder, getAddress, id } from 'ethers';
import { isPoisonRow } from './safety.js';

const DROP_DEPTH = 3;   // nonces used this deep in the chain can no longer be undone by a reorganisation
const LOCAL = 25;       // payments sent from this phone that are checked
const RECEIPTS = 15;    // receipts read per update to find coins that came back through an internal transfer
// Rows per call to the node's index (at most 100). "Show more" reads the next page of each source.
const PAGE = { txs: 30, transfers: 40, payouts: 20 };
const SOURCES = ['txs', 'transfers', 'payouts'];
// Mining rewards are summed per day by the node, for at most the last 31 days.
const MINED_DAYS = { first: 7, step: 7, max: 31 };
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
/** The name of a mining pool registered on the chain, or null. */
export function poolName(call, chainId, pool) {
  const key = `${chainId}:${pool.toLowerCase()}`;
  if (!poolCache.has(key)) poolCache.set(key, call('aether_pools', [{ query: pool.toLowerCase(), limit: 1 }]).then((r) => r?.items?.[0]?.name ?? null, () => null));
  return poolCache.get(key);
}

// ---- pages ---------------------------------------------------------------------------
// What the node's index returned is kept per source, newest first, as one unbroken run from the newest item. The list
// shown is complete down to the oldest time every source still covers (the frontier); older rows wait for "Show more".

/** Nothing read yet. */
export function emptyPages() {
  return { txs: [], transfers: [], payouts: [], mined: [], days: MINED_DAYS.first, done: { txs: false, transfers: false, payouts: false }, indexed: null };
}

const KEY = {
  txs: (x) => String(x.hash).toLowerCase(),
  transfers: (x) => [x.hash, x.token, x.from, x.to, x.value ?? `#${x.tokenId}`].join('|').toLowerCase(),
  payouts: (x) => `${x.hash}|${x.pool}`.toLowerCase(),
};
const seconds = (x) => Number(x.timestamp);
const height = (x) => Number(x.blockNumber ?? x.number ?? 0);

function merge(source, held, fresh) {
  const map = new Map(held.map((x) => [KEY[source](x), x]));
  for (const x of fresh) map.set(KEY[source](x), x);
  return [...map.values()].sort((a, b) => seconds(b) - seconds(a) || height(b) - height(a));
}

const READ = {
  txs: (call, address, limit, offset) => call('aether_txs', [{ address, limit, offset }]),
  transfers: (call, address, limit, offset) => call('aether_addressTransfers', [address, limit, offset]),
  payouts: (call, address, limit, offset) => call('aether_poolPayouts', [address, limit, offset]),
};

/** One page of a source, or null when the node cannot answer it. `full` means there may be more after it. */
async function readPage(call, address, source, offset) {
  const limit = PAGE[source];
  const r = await READ[source](call, address, limit, offset).catch(() => null);
  if (!r) return null;
  const items = Array.isArray(r.items) ? r.items : [];
  const total = r.total === undefined || r.total === null ? null : Number(r.total);
  return { items, full: items.length >= limit && (total === null || offset + items.length < total) };
}

/** The newest page of every source, merged with the older pages read before. */
export async function refreshPages(call, address, pages, { tz = 0 } = {}) {
  const [results, mined] = await Promise.all([
    Promise.all(SOURCES.map((s) => readPage(call, address, s, 0))),
    call('aether_minedByDay', [address, { days: pages.days, tz }]).catch(() => null),
  ]);
  const next = { ...pages, done: { ...pages.done } };
  SOURCES.forEach((s, i) => {
    const r = results[i];
    if (!r) {
      // A node without this index: there is nothing to read further.
      if (!pages[s].length) next.done[s] = true;
      return;
    }
    const held = pages[s];
    const overlap = r.items.some((x) => held.some((h) => KEY[s](h) === KEY[s](x)));
    if (!held.length || (r.full && !overlap)) {
      // The first read, or so much happened meanwhile that the new page does not reach what was read before: start again
      // from this page, so no rows are missing in between.
      next[s] = merge(s, [], r.items);
      next.done[s] = !r.full;
    } else {
      next[s] = merge(s, held, r.items);
    }
  });
  if (results[0]) next.indexed = true;
  else next.indexed = pages.indexed === true;
  if (mined) next.mined = mined.items ?? [];
  return next;
}

/** The next page of every source that may have more ("Show more"), and more days of mining rewards for a miner. */
export async function morePages(call, address, pages, { tz = 0 } = {}) {
  const open = SOURCES.filter((s) => !pages.done[s]);
  const miner = pages.mined.length > 0 && pages.days < MINED_DAYS.max;
  const days = miner ? Math.min(MINED_DAYS.max, pages.days + MINED_DAYS.step) : pages.days;
  const [results, mined] = await Promise.all([
    Promise.all(open.map((s) => readPage(call, address, s, pages[s].length))),
    miner ? call('aether_minedByDay', [address, { days, tz }]).catch(() => null) : null,
  ]);
  const next = { ...pages, done: { ...pages.done } };
  open.forEach((s, i) => {
    const r = results[i];
    if (!r) return;   // tried again the next time
    next[s] = merge(s, pages[s], r.items);
    next.done[s] = !r.full;
  });
  if (mined) {
    next.mined = mined.items ?? [];
    next.days = days;
  }
  return next;
}

/** Whether "Show more" can find older rows. */
export function hasMore(pages) {
  return SOURCES.some((s) => !pages.done[s]) || (pages.mined.length > 0 && pages.days < MINED_DAYS.max);
}

/**
 * The time in seconds down to which the rows read so far are complete. Mining rewards per day do not limit it: older days
 * join the list in their place when "Show more" reads them.
 */
export function frontier(pages) {
  let edge = -Infinity;
  for (const s of SOURCES) if (!pages.done[s] && pages[s].length) edge = Math.max(edge, seconds(pages[s].at(-1)));
  return edge;
}

const backCache = new Map();   // hash -> coins that came back through an internal transfer

/**
 * The rows of the list from the pages read and the payments sent from this phone (`own`, with their status).
 * @returns {Promise<{ items: object[], indexed: boolean, more: boolean }>}
 */
export async function buildFeed({ call, net, address, pages, own }) {
  const me = address.toLowerCase();
  const { symbol, chainId } = net;
  const rows = new Map();
  const row = (hash) => {
    if (!rows.has(hash)) rows.set(hash, { id: hash, hash, kind: 'tx', legs: [] });
    return rows.get(hash);
  };
  const sum = (a) => (a ? getAddress(a) : null);
  const coin = (value, sign) => ({ value: BigInt(value).toString(), decimals: 18, symbol, sign });
  for (const tx of pages.txs) {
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
  const tokens = [...new Set(pages.transfers.map((x) => x.token.toLowerCase()))];
  const metas = new Map(await Promise.all(tokens.map(async (t) => [t, t === WRAPPED_COIN ? { symbol: `W${symbol}`, decimals: 18 } : await tokenMeta(call, chainId, t)])));
  for (const x of pages.transfers) {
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
  const pools = [...new Set(pages.payouts.map((p) => p.pool.toLowerCase()))];
  const names = new Map(await Promise.all(pools.map(async (p) => [p, await poolName(call, chainId, p)])));
  for (const p of pages.payouts) {
    const rid = `payout:${p.hash}:${p.pool.toLowerCase()}`;
    rows.set(rid, {
      id: rid, hash: p.hash, kind: 'payout', time: Number(p.timestamp) * 1000, status: 'ok', block: Number(p.number),
      pool: sum(p.pool), poolName: names.get(p.pool.toLowerCase()) ?? null, in: true, legs: [coin(p.amount, 1)],
    });
  }
  for (const d of pages.mined) {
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
    // Not in the node's index: pending, failed, replaced, dropped, or older than the pages read so far.
    const value = BigInt(a.value ?? 0);
    rows.set(a.hash, {
      id: a.hash, hash: a.hash, kind: 'tx', time: a.at,
      status: a.dropped ? 'dropped' : a.failed ? 'failed' : a.pending || !a.done ? (a.replacedBy ? 'replaced' : 'pending') : 'ok',
      from: a.from, to: a.to ?? null, value: value.toString(), data: (a.data ?? '0x').slice(0, 10), out: true, nonce: a.nonce,
      legs: value > 0n ? [coin(value, -1)] : [], local: a,
    });
  }
  const edge = frontier(pages) * 1000;
  // Zero-value token transfers the wallet did not send only plant look-alike addresses in the history.
  const items = [...rows.values()].filter((r) => r.time && r.time >= edge && !isPoisonRow(r)).sort((x, y) => y.time - x.time);
  // The coin came back through an internal transfer (a swap to the coin, unwrapping): the Withdrawal event has the amount.
  const back = items.filter((r) => r.out && r.status === 'ok' && NATIVE_BACK.has(r.data) && !r.legs.some((l) => l.sign === 1 && !l.token));
  let reads = 0;
  await Promise.all(back.map(async (r) => {
    if (!backCache.has(r.hash)) {
      if (reads++ >= RECEIPTS) return;
      const rc = await call('eth_getTransactionReceipt', [r.hash]).catch(() => null);
      if (!rc) return;
      backCache.set(r.hash, (rc.logs ?? []).filter((l) => l.address?.toLowerCase() === WRAPPED_COIN && l.topics?.[0] === WITHDRAWAL_TOPIC)
        .reduce((s, l) => s + BigInt(l.data), 0n));
    }
    const got = backCache.get(r.hash);
    if (got > 0n) r.legs.push(coin(got, 1));
  }));
  return { items, indexed: !!pages.indexed, more: !!pages.indexed && hasMore(pages) };
}

/** Payments sent from this phone on this network and account, with their status checked. */
async function ownPayments(call, net, address, sent) {
  const me = address.toLowerCase();
  const mine = sent.filter((a) => a.chainId === net.chainId && a.from?.toLowerCase() === me).slice(0, LOCAL);
  return withStatus(call, mine).catch(() => mine);
}

function sentWith(sent, own) {
  const changed = new Map(own.filter((a) => a.done).map((a) => [a.hash, a]));
  return sent.map((a) => changed.get(a.hash) ?? a);
}

/**
 * The newest activity, merged with older pages read before (`pages`, from the previous result).
 * @param {object} o
 * @param {(method: string, params: unknown[]) => Promise<any>} o.call
 * @param {{ chainId: number, symbol: string }} o.net
 * @param {string} o.address
 * @param {object[]} o.sent transactions this phone sent (newest first)
 * @param {number} [o.tz] the phone's offset from UTC in seconds, for mining rewards per day
 * @param {object} [o.pages] pages read before
 * @returns {Promise<{ items: object[], indexed: boolean, more: boolean, pages: object, sent: object[] }>} `sent` with updated status, to be stored
 */
export async function activityFeed({ call, net, address, sent, tz = 0, pages = emptyPages() }) {
  const [own, read] = await Promise.all([ownPayments(call, net, address, sent), refreshPages(call, address, pages, { tz })]);
  const feed = await buildFeed({ call, net, address, pages: read, own });
  return { ...feed, pages: read, sent: sentWith(sent, own) };
}

/** Older activity: the next pages after `pages`. */
export async function moreActivity({ call, net, address, sent, tz = 0, pages }) {
  const [own, read] = await Promise.all([ownPayments(call, net, address, sent), morePages(call, address, pages, { tz })]);
  const feed = await buildFeed({ call, net, address, pages: read, own });
  return { ...feed, pages: read, sent: sentWith(sent, own) };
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

// The P2P market (P2PExchange on Quinvium, https://explorer.quinvium.com/p2p) for the community group's P2P topic.
// New offers (sell or buy QU) and completed trades are read from the contract's logs and go only to the topic an admin
// linked with `/topic p2p`; without that topic nothing is posted. They have their own budget, separate from the
// announcements: the first event goes out at once, the next ones within P2P_EVERY wait and go out as one message,
// and at most P2P_PER_DAY P2P messages a day. Nothing here talks to the network except readP2P.

/** P2PExchange on mainnet (deployments.json "p2pExchange"); P2P_EXCHANGE overrides it, P2P_EXCHANGE=off turns the feed off. */
export const P2P_EXCHANGE = '0x732697d57E420d1e5D19cAA4650b8a6A95504e60';
/** keccak256 of the event signatures in packages/contracts/src/P2PExchange.sol. */
export const OFFER_POSTED = '0xd10a42efcd6a199171d7a28f3bef512472ec63a344a7bcc682ad6746f89996fc';
export const TRADE_FILLED = '0x6799cf1b406eef2d2625255836f27b7d590d61da3b04d637d3d214f243a08efe';
/**
 * The other coins the Explorer trades (deployments.json "p2pPairs"). An offer for any other token is never posted:
 * anyone can make a token called USDT, and the bot must not advertise it.
 */
export const PAIRS = [
  { chainId: 56, token: '0x55d398326f99059ff775485246999027b3197955', symbol: 'USDT', decimals: 18, network: 'BNB Chain',
    swap: '0x732697d57e420d1e5d19caa4650b8a6a95504e60', rpc: 'https://bsc-dataseed1.binance.org' },
];
/** Selectors of P2PExchange.getTrade(uint256), getOffer(uint256) and AtomicSwap.getLock(bytes32). */
const GET_TRADE = '0x2db25e05';
const GET_OFFER = '0x4579268a';
const GET_LOCK = '0xd6f27b58';
const LOCK_OPEN = 1n;
const LOCK_CLAIMED = 2n;
const ZERO_WORD = `0x${'0'.repeat(64)}`;
/** Logs read per round; more new ones than this between two rounds are only counted. */
export const P2P_PAGE = 50;
/** Events that come within this time of the last P2P message wait and go out together. */
export const P2P_EVERY = 15 * 60;
/** P2P messages a day at most (their own budget, the announcements keep their 20). */
export const P2P_PER_DAY = 30;
/** Lines in one combined message; the rest is counted. */
export const P2P_LINES = 10;
export const P2P_KINDS = new Set(['p2p-offer', 'p2p-trade', 'p2p-digest']);

const word = (data, i) => BigInt(`0x${data.slice(2 + i * 64, 2 + (i + 1) * 64)}`);
const addr = (w) => `0x${w.toString(16).padStart(40, '0')}`;
const pairOf = (chainId, token) => PAIRS.find((p) => p.chainId === Number(chainId) && p.token === token.toLowerCase()) ?? null;

/** One OfferPosted or TradeFilled log (as aether_contractLogs returns it) in a plain form, or null for an unknown pair. */
export function parseLog(l) {
  const topic = l.topics?.[0]?.toLowerCase();
  if (topic === OFFER_POSTED) {
    const pair = pairOf(word(l.data, 3), addr(word(l.data, 4)));
    if (!pair) return null;
    return {
      kind: 'p2p-offer', id: Number(BigInt(l.topics[1])), maker: addr(BigInt(l.topics[2])), sells: word(l.data, 0) !== 0n,
      qu: word(l.data, 1).toString(), price: word(l.data, 2).toString(), expiresAt: Number(word(l.data, 5)),
      symbol: pair.symbol, decimals: pair.decimals, network: pair.network, hash: l.hash, number: l.number,
    };
  }
  if (topic === TRADE_FILLED) {
    const pair = pairOf(word(l.data, 0), addr(word(l.data, 1)));
    if (!pair) return null;
    return {
      kind: 'p2p-trade', id: Number(BigInt(l.topics[1])), offerId: Number(BigInt(l.topics[2])),
      qu: word(l.data, 2).toString(), other: word(l.data, 3).toString(),
      symbol: pair.symbol, decimals: pair.decimals, network: pair.network, hash: l.hash, number: l.number,
      ...(Number.isFinite(Number(l.timestamp)) && l.timestamp != null ? { time: Number(l.timestamp) } : {}),
    };
  }
  return null;
}

/**
 * The newest offers and trades with the total count of each, for detectP2P. A node without aether_contractLogs
 * (older than 2.17) gives null and the feed waits for the next round.
 */
export async function readP2P(rpc, exchange = P2P_EXCHANGE) {
  const [offers, trades] = await Promise.all([OFFER_POSTED, TRADE_FILLED].map((t) => rpc('aether_contractLogs', [exchange, t, P2P_PAGE, 0])));
  if (!Number.isInteger(offers?.total) || !Number.isInteger(trades?.total)) return null;
  return { exchange: exchange.toLowerCase(), offers: { total: offers.total, items: offers.items ?? [] }, trades: { total: trades.total, items: trades.items ?? [] } };
}

/**
 * New P2P events since the last round. The first round only remembers the counts, so the history is not posted.
 * Items come newest first; only the ones beyond the remembered count are new.
 * The counts belong to one exchange: when the exchange changes (a new P2PExchange starts again from zero), the counts
 * of the old one would hide every new offer until the new one had more, so they start over like a first round.
 */
export function detectP2P(state, p2p) {
  const s = structuredClone(state);
  const events = [];
  if (!p2p) return { events, state: s };
  const exchange = p2p.exchange ?? null;
  if (!s.p2p || (s.p2p.exchange ?? null) !== exchange) {
    s.p2p = { exchange, offers: p2p.offers.total, trades: p2p.trades.total };
    return { events, state: s };
  }
  for (const [name, kind] of [['offers', 'p2p-offer'], ['trades', 'p2p-trade']]) {
    const fresh = p2p[name].total - (s.p2p[name] ?? 0);
    if (fresh <= 0) { s.p2p[name] = Math.max(s.p2p[name] ?? 0, p2p[name].total); continue; }
    const items = p2p[name].items.slice(0, fresh).map(parseLog).filter((e) => e?.kind === kind).reverse();   // oldest first
    for (const e of items) events.push({ key: `${kind}:${e.id}`, kind, data: e, channels: ['telegram'] });
    s.p2p[name] = p2p[name].total;
  }
  return { events, state: s };
}

/**
 * Marks what may go out now with `due`: nothing while the last P2P message is younger than P2P_EVERY, then one event
 * as itself, or several as one combined message. At most P2P_PER_DAY a day; over it they wait for the next day.
 */
export function batchP2P(state, now) {
  state.queue ??= [];
  state.sent ??= {};
  const waiting = state.queue.filter((q) => P2P_KINDS.has(q.kind) && !q.done.includes('telegram'));
  if (!waiting.length || waiting.some((q) => q.due)) return;
  if (now - (state.lastP2P ?? 0) < P2P_EVERY) return;
  const day = new Date(now * 1000).toISOString().slice(0, 10);
  if (state.p2pDay?.day === day && state.p2pDay.n >= P2P_PER_DAY) return;
  state.lastP2P = now;
  state.p2pDay = { day, n: (state.p2pDay?.day === day ? state.p2pDay.n : 0) + 1 };
  if (waiting.length === 1) { waiting[0].due = true; return; }
  for (const q of waiting) state.sent[q.key] = now;
  state.queue = state.queue.filter((q) => !waiting.includes(q));
  const items = waiting.flatMap((q) => (q.kind === 'p2p-digest' ? q.data.items : [{ kind: q.kind, data: q.data }]));
  state.queue.push({ key: `p2p-digest:${now}:${items.length}`, kind: 'p2p-digest', data: { items }, channels: ['telegram'], at: now, done: [], due: true });
}

/**
 * Whether the other coin of a completed trade really moved, so the bot does not advertise a made-up price. The exchange emits
 * TradeFilled when the QU lock is claimed and cannot see the other chain: a maker who takes their own offer from a second
 * address could otherwise post any price for the gas alone (audit of 22 December 2026, Q-1). The buyer's lock on the other
 * chain must carry the trade's secret hash, the pair's coin, at least the trade's amount and the seller's address there, and
 * be claimed or still running (the seller claims it after the buyer). true, false, or null when a chain does not answer.
 * @param {(method: string, params: unknown[]) => Promise<any>} rpc Quinvium
 * @param {(pair: object, method: string, params: unknown[]) => Promise<any>} remote the pair's chain
 */
export async function realTrade(rpc, remote, exchange, trade, pairs = PAIRS) {
  const pair = pairs.find((p) => p.symbol === trade.symbol && p.network === trade.network);
  if (!pair?.swap) return null;
  try {
    const arg = (v) => BigInt(v).toString(16).padStart(64, '0');
    const call = (to, data) => rpc('eth_call', [{ to, data }, 'latest']);
    const t = await call(exchange, `${GET_TRADE}${arg(trade.id)}`);
    const o = await call(exchange, `${GET_OFFER}${arg(word(t, 0))}`);
    const sellerCounter = word(o, 1) !== 0n ? word(o, 9) : word(t, 2);   // makerSellsQU: the maker sells, else the taker
    const counterLockId = `0x${t.slice(2 + 9 * 64, 2 + 10 * 64)}`;
    if (counterLockId === ZERO_WORD) return false;
    const l = await remote(pair, 'eth_call', [{ to: pair.swap, data: `${GET_LOCK}${counterLockId.slice(2)}` }, 'latest']);
    const fits = word(l, 1) === sellerCounter && addr(word(l, 2)) === pair.token && word(l, 3) >= word(t, 6) && word(l, 4) === word(t, 7);
    return fits && (word(l, 6) === LOCK_OPEN || word(l, 6) === LOCK_CLAIMED);
  } catch {
    return null;
  }
}

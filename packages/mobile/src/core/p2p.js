// The P2P market of QU for USDT on BNB Chain, the reading side: the order book, completed trades and where the trades of
// an account stand with the next step. The steps themselves are in p2p-actions.js (since December 2026 the wallet trades
// itself; the buyer's secret stays in the phone's secure storage, see p2p-secret.js). Contracts: P2PExchange (offers and
// trades, and the QU lock) on Quinvium and P2PVault, an AtomicSwap with deposits (the USDT lock), on BNB Chain; see
// packages/contracts/src.
import { Interface, MaxUint256, ZeroHash } from 'ethers';
import { V4, saleSnapshot, saleStep, verifyLocal, view4 } from './p2p4.js';
import { local4, OTHER_DEV } from './p2p4-local.js';
import { MAINNET } from './networks.js';
import { post } from './jsonrpc.js';
import { receiptStatus } from './p2p-tx.js';

/** P2PExchange and the pair it trades, as in the Explorer's deployments.json. Testnet has no P2P market. */
export const MARKETS = {
  [MAINNET]: {
    exchange: '0x732697d57E420d1e5D19cAA4650b8a6A95504e60',
    // true once the exchange holds the coins of its offers (P2PExchange since December 2026, with P2PVault as `swap`).
    held: true,
    pair: {
      chainId: 56,
      network: 'BNB Chain',
      symbol: 'USDT',
      decimals: 18,
      token: '0x55d398326f99059fF775485246999027B3197955',
      swap: '0x732697d57E420d1e5D19cAA4650b8a6A95504e60',
      // Public endpoints of BNB Chain (docs.bnbchain.org): the wallet reads the USDT locks there and sends its own steps.
      rpc: ['https://bsc-dataseed.bnbchain.org', 'https://bsc-dataseed1.binance.org', 'https://bsc-dataseed-public.bnbchain.org'],
    },
  },
};

export const marketOf = (chainId) => local4 && local4.network.chainId === chainId ? local4.market : MARKETS[chainId] ?? null;

/** Trade states of P2PExchange and lock states of AtomicSwap. */
export const STATE = { reserved: 1, locked: 2, filled: 3, failed: 4, released: 5 };
export const LOCK = { open: 1, claimed: 2, refunded: 3 };

const RESERVE = 2 * 3600;        // P2PExchange.RESERVE_TTL: the time to lock both sides after a trade is taken
const SELLER_LOCK = 6 * 3600;    // how long the Explorer locks QU for
const MARGIN = 2 * 3600;         // the buyer's lock must outlast the seller's by this much (the Explorer's rule)
const OFFER_PAGE = 200;          // open offers per call
const OFFER_PAGES = 5;           // at most 1,000 open offers are read
const FILLED_PAGE = 200;         // completed trades read for the price and the 24 h figures
const MY_TRADES = 20;
const MY_OFFERS = 50;
const DAY = 24 * 3600;
const WEI = 10n ** 18n;

/** keccak256("TradeFilled(uint256,uint256,uint64,address,uint256,uint256)"): the only source of prices. */
export const TRADE_FILLED = '0x6799cf1b406eef2d2625255836f27b7d590d61da3b04d637d3d214f243a08efe';

const OFFER = 'tuple(address maker, bool makerSellsQU, bool open, uint64 expiresAt, uint256 remaining, uint256 minAmount, uint256 price, uint64 counterChainId, address counterToken, address makerCounterAddress)';
const TRADE = 'tuple(uint256 offerId, address taker, address takerCounterAddress, uint64 reservedAt, uint8 state, uint256 quAmount, uint256 counterAmount, bytes32 hashlock, bytes32 lockId, bytes32 counterLockId)';
const LOCK_T = 'tuple(address sender, address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, uint8 state)';

/** The read functions of P2PExchange; getLock is the same on AtomicSwap. */
export const EXCHANGE = new Interface([
  'function openOfferCount() view returns (uint256)',
  `function openOffers(uint256 start, uint256 count) view returns (uint256[] ids, ${OFFER}[] list)`,
  `function getOffer(uint256 id) view returns (${OFFER})`,
  `function getTrade(uint256 id) view returns (${TRADE})`,
  'function userTrades(address user, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)',
  'function userOffers(address user, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)',
  'function counterDepositOf(uint256 id) view returns (uint256)',
  'function getDeposit(uint256 id) view returns (tuple(address owner, address token, uint256 amount, uint64 unlockAt))',
  'function userDeposits(address owner, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)',
  `function getLock(bytes32 id) view returns (${LOCK_T})`,
  'event TradeFilled(uint256 indexed id, uint256 indexed offerId, uint64 counterChainId, address counterToken, uint256 quAmount, uint256 counterAmount)',
]);

/** Steps a buyer with no QU signed and handed to the nodes (quinvium_signedCalls); the seller sends them for the buyer. */
export const SIGNED = new Interface([
  'function takeFor(address taker, uint256 offerId, uint256 quAmount, address takerCounterAddress, bytes32 hashlock, uint256 fee, uint256 deadline, bytes signature)',
  'function reportCounterLockFor(uint256 id, bytes32 counterLockId, uint256 fee, uint256 deadline, bytes signature)',
  'function claimFor(bytes32 lockId, bytes32 secret, uint256 fee, uint256 deadline, bytes signature)',
]);

/** The signed steps waiting at the node for this exchange, decoded; none when the node is older and does not know them. */
export async function readSigned(call, exchange, v4 = false) {
  const list = await call('quinvium_signedCalls', [exchange]).catch(() => []);
  return (Array.isArray(list) ? list : []).map((c) => {
    try {
      const d = v4 ? V4.parseTransaction({ data: c.data }) ?? SIGNED.parseTransaction({ data: c.data })
        : SIGNED.parseTransaction({ data: c.data });
      if (!d || d.args.fee == null || (v4 && d.name === 'takeFor' && !d.args.counterTimelock)) return null;
      return { name: d.name, args: d.args, fee: d.args.fee, deadline: Number(c.deadline), data: c.data };
    } catch { return null; }
  }).filter(Boolean);
}

async function view(call, to, name, args = []) {
  const out = await call('eth_call', [{ to, data: EXCHANGE.encodeFunctionData(name, args) }, 'latest']);
  return EXCHANGE.decodeFunctionResult(name, out);
}

const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function plainOffer(id, o) {
  return {
    id: Number(id), maker: o.maker, sells: o.makerSellsQU, open: o.open, expiresAt: Number(o.expiresAt),
    remaining: o.remaining, minAmount: o.minAmount, price: o.price,
    chainId: Number(o.counterChainId), token: o.counterToken, makerCounter: o.makerCounterAddress,
  };
}

const plainLock = (l) => ({
  sender: l.sender, recipient: l.recipient, token: l.token, amount: l.amount, hashlock: l.hashlock,
  timelock: Number(l.timelock), state: Number(l.state),
});

const ofPair = (o, pair) => o.chainId === pair.chainId && same(o.token, pair.token);

/** The price in the other coin's smallest units for 1 QU, as offers state it. */
export const priceOf = (qu, other) => (qu > 0n ? (other * WEI) / qu : 0n);

/** What an amount of QU costs at a price, in the other coin's smallest units (the contract's own rounding). */
export const costOf = (qu, price) => (qu * price) / WEI;

/** The open offers of the pair that can still be taken, read in pages. */
export async function readBook(call, market, now = Date.now() / 1000) {
  if (market.v4) now = await verifyLocal(call, market);
  const count = Number((await view(call, market.exchange, 'openOfferCount'))[0]);
  const pages = [];
  for (let start = 0; start < count && pages.length < OFFER_PAGES; start += OFFER_PAGE) {
    pages.push(view(call, market.exchange, 'openOffers', [start, OFFER_PAGE]));
  }
  const offers = (await Promise.all(pages)).flatMap(([ids, list]) => list.map((o, i) => plainOffer(ids[i], o)));
  const open = offers.filter((o) => o.open && o.expiresAt > now && o.remaining > 0n && ofPair(o, market.pair));
  // An exchange that holds the coins of its offers names the deposit that pays for each purchase.
  if (market.held) {
    await Promise.all(open.map(async (o) => {
      if (market.v4 && o.sells) o.next = await view4(call, market.exchange, 'nextHashlock', [o.id]);
      o.deposit = o.sells ? 0n : (await view(call, market.exchange, 'counterDepositOf', [o.id]).catch(() => [0n]))[0];
    }));
  }
  return open.filter((o) => o.next !== ZeroHash);
}

/** What the seller keeps aside for the network fee of the QU lock (the Explorer's reserve of 0.01 QU). */
export const LOCK_FEE = 10n ** 16n;

const TOKEN = new Interface([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
]);

/**
 * Offers as far as the makers can pay for them now. The contract does not hold the coins of an offer, so an offer can
 * promise more than the wallet behind it has. A seller's offers are covered by their QU less the lock fee, a buyer's by
 * their USDT on the other chain; the oldest offer of a maker is covered first. An offer shows only the covered part
 * (`offered` keeps the full amount) and is left out when nothing of it can be taken.
 * `funds` maps "q:<maker>" to QU and "c:<maker>" to the other coin, in smallest units; a missing entry means unknown and
 * leaves the maker's offers as they are.
 */
export function coverOffers(offers, funds, lockFee = LOCK_FEE) {
  const left = new Map();
  const out = [];
  for (const o of [...offers].sort((a, b) => a.id - b.id)) {
    const key = fundKey(o);
    if (!key || !funds.has(key)) { out.push(o); continue; }
    if (!left.has(key)) {
      const have = funds.get(key) - (o.sells ? lockFee : 0n);
      left.set(key, have > 0n ? have : 0n);
    }
    const free = left.get(key);
    let qu = o.sells ? free : (o.price > 0n ? (free * WEI) / o.price : 0n);
    if (qu > o.remaining) qu = o.remaining;
    // The contract lets a trade go below the minimum only for all that remains of the offer.
    if (qu === 0n || (qu < o.remaining && qu < o.minAmount)) continue;
    left.set(key, free - (o.sells ? qu : costOf(qu, o.price)));
    out.push({ ...o, remaining: qu, offered: o.remaining });
  }
  return out;
}

/**
 * What pays for an offer. Offers of an exchange that holds their coins (`deposit` is set on them, see readBook): a sale needs
 * no check (its QU is in the contract), a purchase is paid by its deposit in P2PVault ("d:<id>"). On older exchanges a
 * seller's QU ("q:<maker>") and a buyer's coin on the other chain ("c:<maker>") cover them.
 */
function fundKey(o) {
  if (o.deposit !== undefined) return o.sells ? null : `d:${o.deposit}`;
  return `${o.sells ? 'q' : 'c'}:${String(o.maker).toLowerCase()}`;
}

/** The coin a P2PVault deposit holds for an offer: only a deposit of the maker's address there, in the pair's coin and
 *  locked at least until the offer expires counts. */
async function depositFor(remote, pair, o) {
  if (!o.deposit) return 0n;
  const [d] = await view(remote, pair.swap, 'getDeposit', [o.deposit]);
  return same(d.owner, o.makerCounter) && same(d.token, pair.token) && Number(d.unlockAt) >= o.expiresAt ? d.amount : 0n;
}

/** Reads what pays for the offers: the makers' QU on Quinvium (`call`), their coin or their deposits on the pair's chain (`remote`). */
export async function readFunds(call, remote, pair, offers) {
  const funds = new Map();
  const ask = new Map();
  for (const o of offers) {
    const key = fundKey(o);
    if (!key || ask.has(key)) continue;
    const maker = String(o.maker).toLowerCase();
    if (o.deposit !== undefined) ask.set(key, remote ? depositFor(remote, pair, o).then((v) => `0x${v.toString(16)}`) : undefined);
    else ask.set(key, o.sells
      ? call('eth_getBalance', [maker, 'latest'])
      : remote?.('eth_call', [{ to: pair.token, data: TOKEN.encodeFunctionData('balanceOf', [maker]) }, 'latest']));
  }
  await Promise.all([...ask].map(async ([key, p]) => {
    try {
      const v = await p;
      if (v !== undefined && v !== null && v !== '0x') funds.set(key, BigInt(v));
    } catch { /* an unverified development deposit cannot pay for an offer */ }
    if (pair.chainId === OTHER_DEV && key.startsWith('d:') && !funds.has(key)) funds.set(key, 0n);
  }));
  return funds;
}

/** Offers to sell QU from the lowest price, offers to buy from the highest; bigger offers first at the same price. */
export function bookSides(offers) {
  const asks = offers.filter((o) => o.sells).sort((a, b) => cmp(a.price, b.price) || cmp(b.remaining, a.remaining) || a.id - b.id);
  const bids = offers.filter((o) => !o.sells).sort((a, b) => cmp(b.price, a.price) || cmp(b.remaining, a.remaining) || a.id - b.id);
  return { asks, bids };
}

/** One TradeFilled log as aether_contractLogs returns it, or null for another pair. */
export function parseFilled(log, pair) {
  let e;
  try {
    e = EXCHANGE.parseLog({ topics: log.topics, data: log.data });
  } catch {
    return null;
  }
  if (!e || e.name !== 'TradeFilled' || Number(e.args.counterChainId) !== pair.chainId || !same(e.args.counterToken, pair.token)) return null;
  return {
    id: Number(e.args.id), offerId: Number(e.args.offerId), qu: e.args.quAmount, other: e.args.counterAmount,
    price: priceOf(e.args.quAmount, e.args.counterAmount), time: Number(log.timestamp), number: Number(log.number), hash: log.hash,
  };
}

/** The newest completed trades, newest first, and how many there are in all. */
export async function readFilled(call, market, limit = FILLED_PAGE) {
  const r = await call('aether_contractLogs', [market.exchange, TRADE_FILLED, limit, 0]);
  const items = (r?.items ?? []).map((l) => parseFilled(l, market.pair)).filter(Boolean)
    .sort((a, b) => b.number - a.number || b.time - a.time || b.id - a.id);
  return { total: Number(r?.total ?? items.length), items, complete: (r?.items ?? []).length < limit };
}

/**
 * The market at a glance: the last price and its change over 24 hours, the range and volume of the last 24 hours, and
 * the best offers. `partial` means more trades happened in 24 hours than were read, so the volume is at least this.
 */
export function marketSummary(filled, { asks = [], bids = [] } = {}, now = Date.now() / 1000) {
  const items = filled?.items ?? [];
  const day = items.filter((x) => x.time > now - DAY);
  const last = items[0]?.price ?? null;
  const before = items.find((x) => x.time <= now - DAY);
  const open = before?.price ?? day.at(-1)?.price ?? null;
  const prices = day.map((x) => x.price);
  return {
    last,
    change: last !== null && open ? Number(last - open) / Number(open) : null,
    high: prices.length ? prices.reduce((a, b) => (b > a ? b : a)) : null,
    low: prices.length ? prices.reduce((a, b) => (b < a ? b : a)) : null,
    volume: day.reduce((s, x) => s + x.other, 0n),
    trades: day.length,
    partial: !filled?.complete && day.length === items.length && items.length > 0,
    bestAsk: asks[0]?.price ?? null,
    bestBid: bids[0]?.price ?? null,
  };
}

/** Read calls to the other chain (BNB Chain): its public endpoints in turn, each with a short timeout. */
export function otherChain(pair, fetchFn = (...a) => fetch(...a)) {
  return async (method, params = []) => {
    let last;
    for (const url of pair.rpc) {
      try {
        return await post(fetchFn, url, method, params, 8000);
      } catch (e) {
        if (e?.answered) throw e;
        last = e;
      }
    }
    throw last;
  };
}

/** Older versions saved a single id. Never let a later, unsuccessful attempt hide a real lock. */
export const counterIds = (...values) => [...new Set(values.flat().filter(Boolean))];

/** Only this maker's sales on the pair, sampled when a buyer opens the sheet. A report is not proof of settlement. */
export async function sellerHistory(call, market, maker, now) {
  const [ids] = await view(call, market.exchange, 'userTrades', [maker, MaxUint256, 8]);
  const offers = new Map();
  const results = await Promise.all(ids.map(async (id) => {
    const [tr] = await view(call, market.exchange, 'getTrade', [id]);
    if (same(tr.taker, maker) || tr.counterLockId === ZeroHash) return null;
    if (!offers.has(tr.offerId)) offers.set(tr.offerId, view(call, market.exchange, 'getOffer', [tr.offerId]));
    const [o] = await offers.get(tr.offerId);
    if (!o.makerSellsQU || !same(o.maker, maker) || !ofPair(plainOffer(tr.offerId, o), market.pair)) return null;
    if (tr.lockId !== ZeroHash) return 'locked';
    return now >= Number(tr.reservedAt) + 2 * RESERVE ? 'expired' : null;
  }));
  return { locked: results.filter((r) => r === 'locked').length, expired: results.filter((r) => r === 'expired').length };
}

export async function readCounter(remote, pair, ids) {
  const found = await Promise.all(ids.map(async (id) => {
    const counter = remote ? await view(remote, pair.swap, 'getLock', [id]).then(([l]) => plainLock(l), () => null) : null;
    return { id, counter };
  }));
  return found.find((x) => x.counter?.state === LOCK.open) ?? found.find((x) => x.counter?.state) ?? found.at(-1);
}

/** A missing receipt is ambiguous even after a timeout. Only a mined failure rules out this particular attempt. */
export async function pendingStatus(call, pending) {
  if (!pending) return null;
  if (!call) return 'waiting';
  const receipt = await call('eth_getTransactionReceipt', [pending.hash]).catch(() => null);
  return receiptStatus(receipt, pending.hash);
}

/** A receipt can arrive before the corresponding allowance or trade is visible to the wallet. */
export async function buyerProgress(call, remote, pair, me, amount, pending) {
  const onQu = pending?.kind === 'report' || pending?.kind === 'claim';
  const status = await pendingStatus(onQu ? call : remote, pending);
  let waiting = status === 'waiting' || (onQu && status === 'confirmed');
  if (status === 'confirmed' && pending.kind === 'approve') {
    const data = TOKEN.encodeFunctionData('allowance', [me, pair.swap]);
    const allowed = await remote('eth_call', [{ to: pair.token, data }, 'latest'])
      .then((out) => TOKEN.decodeFunctionResult('allowance', out)[0]).catch(() => null);
    waiting = allowed == null || allowed < amount;
  }
  return { status, waiting };
}

/** Includes unposted purchases, closed offers and refunds credited to an old deposit. */
async function looseDeposits(call, remote, market, me, open) {
  const { exchange, pair } = market;
  const [ids] = await view(remote, pair.swap, 'userDeposits', [me, MaxUint256, MY_OFFERS]);
  const used = new Set(await Promise.all(open.filter((o) => !o.sells)
    .map(async (o) => (await view(call, exchange, 'counterDepositOf', [o.id]))[0])));
  const list = await Promise.all(ids.filter((id) => !used.has(id)).map(async (id) => {
    const [d] = await view(remote, pair.swap, 'getDeposit', [id]);
    if (!same(d.owner, me) || !same(d.token, pair.token) || !d.amount) return null;
    return { id: String(id), amount: d.amount, unlockAt: Number(d.unlockAt) };
  }));
  return list.filter(Boolean);
}

/** The newest trades and open offers. Never confuse an unavailable lock with an unstarted purchase. */
export async function readMine(call, market, me, { remote, counterOf, pendingOf, claimOf } = {}) {
  const { exchange, pair } = market;
  // One pair of verified block times per refresh, even when the wallet has many trades.
  const [now, rNow] = market.v4 ? await Promise.all([
    verifyLocal(call, market), verifyLocal(remote, market, true).catch(() => null),
  ]) : [];
  const [[tradeIds], [offerIds]] = await Promise.all([
    view(call, exchange, 'userTrades', [me, MaxUint256, MY_TRADES]),
    view(call, exchange, 'userOffers', [me, MaxUint256, MY_OFFERS]),
  ]);
  const offers = new Map();
  const offer = (id) => {
    const key = String(id);
    if (!offers.has(key)) offers.set(key, view(call, exchange, 'getOffer', [id]).then(([o]) => plainOffer(id, o)));
    return offers.get(key);
  };
  const trades = await Promise.all(tradeIds.map(async (id) => {
    const [tr] = await view(call, exchange, 'getTrade', [id]);
    const o = await offer(tr.offerId);
    if (!ofPair(o, pair)) return null;
    const seller = o.sells ? o.maker : tr.taker;
    const unreported = tr.counterLockId === ZeroHash && tr.hashlock !== ZeroHash && !same(seller, me);
    const early = market.v4 && o.sells;
    const claiming = Number(tr.state) === STATE.locked && !same(seller, me) && !early;
    const pending = claiming ? await claimOf?.(tr.lockId) : unreported ? await pendingOf?.(tr.hashlock) : null;
    const { status, waiting } = await buyerProgress(call, remote, pair, me, tr.counterAmount, pending);
    const ids = unreported ? counterIds(await counterOf?.(tr.hashlock), status !== 'failed' && pending?.id)
      : counterIds(tr.counterLockId !== ZeroHash && tr.counterLockId);
    const [lock, found] = await Promise.all([
      tr.lockId !== ZeroHash ? view(call, exchange, 'getLock', [tr.lockId]).then(([l]) => plainLock(l)) : null,
      readCounter(remote, pair, ids),
    ]);
    const counter = found?.counter ?? null;
    const counterId = found?.id ?? null;
    const localCounter = unreported ? counterId : null;
    const sale = early ? await saleSnapshot(call, remote, market, id, tr, { makerCounterAddress: o.makerCounter }, lock, counter, { now, rNow }) : null;
    let sending = waiting ? pending.hash : null;
    if (sale && Number(tr.state) === STATE.locked) {
      const isMaker = same(seller, me);
      if (sale.state === 0 && !isMaker) {
        const sent = await pendingOf?.(tr.hashlock);
        const progress = await buyerProgress(call, remote, pair, me, tr.counterAmount, sent);
        if (progress.waiting || (sent?.kind === 'lock' && progress.status === 'confirmed')) sending = sent.hash;
      } else if (sale.state === LOCK.claimed || (isMaker && sale.state === LOCK.open)) {
        const claim = sale.state === LOCK.claimed;
        const sent = claim ? await claimOf?.(tr.lockId) : await pendingOf?.(`collect.${tr.counterLockId}`);
        if (sent && await pendingStatus(claim ? call : remote, sent) !== 'failed') sending = sent.hash;
      }
    }
    return {
      ...(sale ? { sale } : {}),
      id: Number(id), offerId: Number(tr.offerId), iSell: same(seller, me), sells: o.sells, qu: tr.quAmount, other: tr.counterAmount,
      state: Number(tr.state), reservedAt: Number(tr.reservedAt), hashlock: tr.hashlock, lockId: tr.lockId,
      counterLockId: tr.counterLockId, localCounter, counterId, sellerCounter: o.sells ? o.makerCounter : tr.takerCounterAddress, lock, counter,
      sending,
    };
  }));
  const mine = await Promise.all(offerIds.map((id) => offer(id)));
  const open = mine.filter((o) => o.open && ofPair(o, pair));
  // Buyers' signed steps that wait for this account as the seller: a take of its offer, a report or claim of its trade.
  if (market.v4) await Promise.all(open.filter((o) => o.sells).map(async (o) => {
    o.next = await view4(call, exchange, 'nextHashlock', [o.id]);
  }));
  const signed = await readSigned(call, exchange, market.v4);
  const list = trades.filter(Boolean);
  for (const x of list) {
    if (!x.iSell || x.sale) continue;
    x.signed = signed.find((c) => (c.name === 'reportCounterLockFor' && Number(c.args.id) === x.id && x.counterLockId === ZeroHash)
      || (!market.v4 && c.name === 'claimFor' && c.args.lockId === x.lockId && x.state === STATE.locked)) ?? null;
  }
  const offerIds2 = new Set(open.filter((o) => o.sells).map((o) => o.id));
  const takes = signed.filter((c) => c.name === 'takeFor' && offerIds2.has(Number(c.args.offerId))
    && (!market.v4 || open.some((o) => o.id === Number(c.args.offerId) && o.next === c.args.hashlock)))
    .map((c) => ({ offerId: Number(c.args.offerId), qu: c.args.quAmount, fee: c.fee, deadline: c.deadline, data: c.data, hashlock: c.args.hashlock }));
  const deposits = market.held && remote ? await looseDeposits(call, remote, market, me, open).catch(() => null) : [];
  return { trades: list, offers: open, takes, deposits, ...(market.v4 ? { now } : {}) };
}

/** What is wrong with the buyer's USDT lock, or null when it matches the trade (the Explorer's check before locking QU). */
export function counterProblem(x, pair, now) {
  const c = x.counter;
  if (!c || c.state !== LOCK.open) return 'missing';
  if (!same(c.recipient, x.sellerCounter)) return 'recipient';
  if (!same(c.token, pair.token)) return 'token';
  if (c.amount < x.other) return 'amount';
  if (c.hashlock !== x.hashlock) return 'hash';
  if (c.timelock < now + SELLER_LOCK + MARGIN) return 'time';
  return null;
}

/**
 * Where a trade stands for this account and what comes next. Returns `parts` (each a text `key` with the deadlines it
 * names: `time` and `until` in seconds, `why` for a lock that does not match; the screen words them) and a `tone`: act
 * (a step waits for this account), wait (for the other side), done, off (did not finish) or bad.
 * `ctx.secret` is false when the phone does not have the secret of this trade (a purchase started in a browser), and
 * `ctx.reportSent` the deadline of a report of the USDT lock this wallet signed for the seller to send.
 */
export function tradeStep(x, pair, now = Date.now() / 1000, ctx = {}) {
  if (x.sale) return saleStep(x, { STATE, LOCK });
  const reserveEnd = x.reservedAt + (x.counterLockId !== ZeroHash ? 2 : 1) * RESERVE;
  const late = now >= reserveEnd;
  const c = x.counter;
  const one = (key, tone, extra = {}) => ({ parts: [{ key, ...extra }], tone });
  // The buyer's own USDT once the trade can no longer finish.
  const back = () => {
    if (x.iSell) return null;
    if (!c?.state) return x.counterId || x.localCounter ? { key: 'lockUnread' } : null;
    if (c.state === LOCK.refunded) return { key: 'otherBack' };
    if (c.state !== LOCK.open) return null;
    if (now >= c.timelock) return { key: 'otherTakeBack', act: true };
    return { key: 'otherLocked', until: c.timelock };
  };
  const ended = (key, tone) => {
    const b = back();
    const waiting = tone === 'off' && (b?.key === 'otherLocked' || b?.key === 'lockUnread');
    return { parts: b ? [{ key }, b] : [{ key }], tone: b?.act ? 'act' : waiting ? 'wait' : tone };
  };

  if (x.state === STATE.released) return ended('released', 'off');
  if (x.state === STATE.failed) return ended(x.iSell ? 'failedSeller' : 'failedBuyer', 'off');

  if (x.iSell) {
    if (x.state === STATE.reserved) {
      if (late) return one('expired', 'bad');
      if (x.hashlock === ZeroHash) return one('waitConfirm', 'wait', { time: reserveEnd });
      if (x.counterLockId === ZeroHash && x.signed) return one('relayStep', 'act', { fee: x.signed.fee });
      if (x.counterLockId === ZeroHash) return one('waitOther', 'wait', { time: reserveEnd });
      if (!c) return one('checkOther', 'act', { time: reserveEnd });
      const why = counterProblem(x, pair, now);
      if (why) return one('badLock', 'bad', { why });
      return one('lockQu', 'act', { until: c.timelock, time: reserveEnd });
    }
    if (x.state === STATE.locked) {
      if (x.lock && now >= x.lock.timelock) return one('takeBackQu', 'act');
      if (x.signed) return one('relayStep', 'act', { fee: x.signed.fee });
      return one('waitClaim', 'wait', { time: x.lock?.timelock ?? null });
    }
    // Filled: the buyer claimed the QU and so revealed the secret for the USDT.
    if (c?.state === LOCK.open) return now < c.timelock ? one('claimOther', 'act', { time: c.timelock }) : one('lateOther', 'bad');
    if (c?.state === LOCK.claimed) return one('doneSell', 'done');
    return one('doneQu', 'done');
  }

  if (x.state === STATE.filled) return one('doneBuy', 'done');
  if (x.state === STATE.reserved) {
    if (x.hashlock === ZeroHash) return late ? one('expired', 'bad') : one('confirm', 'act', { time: reserveEnd });
    if (x.sending && !late) return one('sending', 'wait', { time: reserveEnd });
    if (late) {
      const b = back();
      return { parts: b ? [{ key: 'expired' }, b] : [{ key: 'expired' }], tone: b?.act ? 'act' : 'bad' };
    }
    if (x.counterLockId === ZeroHash) {
      // This wallet locked the USDT but the report did not get to Quinvium yet (the app closed, or no QU for the fee).
      if (c?.state === LOCK.open) return (ctx.reportSent ?? 0) > now ? one('waitReport', 'wait', { time: reserveEnd }) : one('report', 'act', { time: reserveEnd });
      if (x.localCounter || x.counterId) return one('lockUnread', 'wait', { time: reserveEnd });
      if (ctx.secret === false) return one('noSecret', 'bad');
      // Too close to the end of the reservation: the seller would have no time to lock, and the USDT would wait 12 hours.
      if (now >= reserveEnd - LOCK_CUTOFF) return one('tooLate', 'bad', { time: reserveEnd });
      return one('lockOther', 'act', { time: reserveEnd });
    }
    return one('waitSellerLock', 'wait', { time: reserveEnd });
  }
  // Locked: the QU waits for the buyer.
  if (x.lock && now >= x.lock.timelock) return ended('lateQu', 'bad');
  if (x.sending) return one('sending', 'wait', { time: x.lock?.timelock ?? null });
  if (ctx.secret === false) return ended('noSecret', 'bad');
  return one('claimQu', 'act', { time: x.lock?.timelock ?? null });
}

const LOCK_CUTOFF = 15 * 60;

/** The step a button runs for where a trade stands (see tradeStep), or null when nothing can be done from here now. */
export function stepAction(s) {
  if (s.action) return s.action;
  if (s.parts.some((p) => p.act)) return 'refundOther';
  return {
    confirm: 'commit', lockOther: 'lockOther', report: 'report', lockQu: 'lockQu', takeBackQu: 'refundQu', claimOther: 'claimOther',
    claimQu: 'claimQu', relayStep: 'relay', expired: 'release',
  }[s.parts[0]?.key] ?? null;
}

/**
 * What the bell shows: the running trades where this account is on turn (`act`) or waits for the other side, newest
 * first, with the step and its deadline. The same idea as the Explorer's bell (packages/explorer/public/p2p-alerts.js).
 */
export function waiting(mine, pair, now = Date.now() / 1000, ctxOf = () => ({})) {
  now = mine?.now ?? now;
  const items = (mine?.trades ?? []).map((x) => ({ x, s: tradeStep(x, pair, now, ctxOf(x)) }))
    .filter(({ s }) => s.tone === 'act' || s.tone === 'wait')
    .map(({ x, s }) => ({ id: x.id, act: s.tone === 'act', key: s.parts[0].key, time: s.parts[0].time ?? s.parts[0].until ?? null,
      iSell: x.iSell, qu: x.qu - (x.iSell ? 0n : x.sale?.fee ?? 0n), other: x.other }));
  const takes = (mine?.takes ?? []).filter((t) => t.deadline > now).map((t) => ({ id: `take${t.offerId}:${t.hashlock}`, act: true, key: 'relayTake', time: t.deadline, iSell: true, qu: t.qu, other: 0n, fee: t.fee }));
  return [...takes, ...items].sort((a, b) => Number(b.act) - Number(a.act));
}

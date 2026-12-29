// Trading on the P2P market from the phone: posting and taking offers and every step of a swap, the same steps and the
// same checks as the Quinvium Explorer's /p2p page (packages/explorer/public/app.js). The wallet signs both chains with
// the account's key: Quinvium for the offer, the trade and the QU lock, BNB Chain for the USDT lock.
//
// Steps that lock coins or reveal the secret read the trade again from a node nobody else controls (`trusted`: the
// network's own node, or the user's own node): a community node could show another trade, another address or a lock
// that does not exist, and the coins would go to someone else.
import { Interface, Wallet, ZeroAddress, ZeroHash, hexlify, sha256 } from 'ethers';
import { EXCHANGE, LOCK, STATE, buyerProgress, counterIds, counterProblem, pendingStatus, readCounter } from './p2p.js';
import { V4, saleSnapshot, verifyLocal, view4 } from './p2p4.js';
import { QU_DEV } from './p2p4-local.js';
import { receiptStatus, sendCall, waitReceipt } from './p2p-tx.js';

export const HOUR = 3600;
export const DAY = 24 * HOUR;
export const RESERVE = 2 * HOUR;          // P2PExchange.RESERVE_TTL
export const BUYER_LOCK = 12 * HOUR;      // the buyer's USDT lock, the longer one
export const SELLER_LOCK = 6 * HOUR;      // the seller's QU lock
export const CLAIM_MARGIN = 15 * 60;      // the secret goes out only while the QU lock runs at least this long
export const SIGN_TTL = 3 * HOUR;
export const OFFER_DAYS = [1, 7, 30, 90];
/** QU kept aside for the network fees of a sale: one for the offer now, one for a lock later (the Explorer's reserve). */
export const FEE_RESERVE = 2n * 10n ** 16n;
/** Gas of the buyer's Quinvium steps; the fee is counted twice over, as in the Explorer. */
export const BUYER_GAS = { Take4: 850000n, Take: 320000n, ReportCounterLock: 90000n, Claim: 160000n };
const WEI = 10n ** 18n;

/** The calls the wallet sends to P2PExchange (and AtomicSwap's lock, claim and refund on it). */
export const WRITE = new Interface([
  'function postSellOffer(uint256 amount, uint256 minAmount, uint256 price, uint64 counterChainId, address counterToken, address makerCounterAddress, uint64 expiresAt) payable returns (uint256 id)',
  'function postBuyOffer(uint256 amount, uint256 minAmount, uint256 price, uint64 counterChainId, address counterToken, address makerCounterAddress, uint64 expiresAt, uint256 counterDeposit) returns (uint256 id)',
  'function take(uint256 offerId, uint256 quAmount, address takerCounterAddress, bytes32 hashlock) returns (uint256 id)',
  'function commit(uint256 id, bytes32 hashlock)',
  'function reportCounterLock(uint256 id, bytes32 counterLockId)',
  'function reportCounterLockFor(uint256 id, bytes32 counterLockId, uint256 fee, uint256 deadline, bytes signature)',
  'function lockFromOffer(uint256 id, uint64 timelock, bytes32 salt) returns (bytes32)',
  'function lock(address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, bytes32 salt) payable returns (bytes32)',
  'function claim(bytes32 id, bytes32 secret)',
  'function refund(bytes32 id)',
  'function release(uint256 id)',
  'function closeExpired(uint256 id)',
  'function revealed(bytes32 hashlock) view returns (bytes32)',
  'function tradeByHashlock(bytes32 hashlock) view returns (uint256)',
  'function lockId(address sender, address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, bytes32 salt) view returns (bytes32)',
]);

/** The token and P2PVault (an AtomicSwap with deposits) on the other chain. */
export const REMOTE = new Interface([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function lock(address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, bytes32 salt) payable returns (bytes32)',
  'function claim(bytes32 id, bytes32 secret)',
  'function refund(bytes32 id)',
  'function lockId(address sender, address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, bytes32 salt) view returns (bytes32)',
  'function deposit(address token, uint256 amount, uint64 unlockAt) payable returns (uint256 id)',
  'function lockFromDeposit(uint256 depositId, address recipient, uint256 amount, bytes32 hashlock, uint64 timelock, bytes32 salt) returns (bytes32)',
  'function withdraw(uint256 depositId)',
  'function getDeposit(uint256 id) view returns (tuple(address owner, address token, uint256 amount, uint64 unlockAt))',
  `function getLock(bytes32 id) view returns (tuple(address sender, address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, uint8 state))`,
  'event Deposited(uint256 indexed id, address indexed owner, address token, uint256 amount, uint64 unlockAt)',
]);

export const SIGN_TYPES = {
  ReportCounterLock: [{ name: 'tradeId', type: 'uint256' }, { name: 'counterLockId', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' }],
};

/** A step the wallet refuses before anything is sent; `reason` names the text the screen shows, `v` its values. */
export class StepError extends Error {
  constructor(reason, v = {}) {
    super(reason);
    this.reason = reason;
    this.v = v;
  }
}

const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

async function read(call, to, iface, name, args = []) {
  const out = await call('eth_call', [{ to, data: iface.encodeFunctionData(name, args) }, 'latest']);
  return iface.decodeFunctionResult(name, out);
}

const blockTime = async (call) => Number(BigInt((await call('eth_getBlockByNumber', ['latest', false])).timestamp));

async function trustedNode(connect) {
  try {
    return await connect();
  } catch {
    throw new StepError('noTrusted');
  }
}

/** Recheck a stale button before asking for Face ID or a PIN. The trader checks again before signing. */
export async function checkBuyerPrompt(name, x, { memo, trusted, remote, pair, me }) {
  if (name === 'settle4') name = 'claimQu';
  if (name === 'pay4') name = 'lockOther';
  if (name === 'collect4') {
    const sent = await memo.get(`pending.collect.${x.counterLockId}`);
    if (sent && await pendingStatus(remote, sent) !== 'failed') throw new StepError('slow');
    return;
  }
  if (!['lockOther', 'report', 'claimQu'].includes(name)) return;
  const claim = name === 'claimQu';
  const pending = await memo.get(claim ? `pending.claim.${x.lockId}` : `pending.${x.hashlock}`);
  if (!claim) {
    if (Number(await memo.get(`report.${x.hashlock}`)) > Date.now() / 1000) throw new StepError('slow');
    if (name === 'lockOther' && counterIds(await memo.get(`counter.${x.hashlock}`)).length) throw new StepError('lockUnread');
  }
  if (!pending) return;
  const node = claim || pending.kind === 'report' ? await trustedNode(trusted) : null;
  const { status, waiting } = await buyerProgress(node, remote, pair, me, x.other, pending);
  if (waiting || (name === 'lockOther' && status === 'confirmed' && pending.kind === 'lock')) throw new StepError('slow');
}

/** A random 32-byte salt for a lock (lets the same two people lock the same amount twice). */
export const salt = (random) => hexlify(random(32));

/** The highest amount of QU a sale can offer from a balance. */
export function maxSell(balance) {
  const left = BigInt(balance) - FEE_RESERVE;
  return left > 0n ? left - (left % 10n ** 12n) : 0n;
}

/** The highest amount of QU a purchase can offer at a price from a balance of the other coin. */
export function maxBuy(otherBalance, price) {
  if (!price || price <= 0n) return 0n;
  const qu = (BigInt(otherBalance) * WEI) / price;
  return qu - (qu % 10n ** 12n);
}

/** What the buyer's own Quinvium steps cost at today's fee, counted twice over. */
export async function buyerFees(call, types = ['Take', 'ReportCounterLock', 'Claim']) {
  const fees = await call('aether_feeEstimates', []).catch(() => null);
  const perGas = fees?.tiers?.normal?.maxFee ? BigInt(fees.tiers.normal.maxFee) : BigInt(await call('eth_gasPrice', []));
  return types.reduce((s, t) => s + BUYER_GAS[t] * perGas * 2n, 0n);
}

/**
 * The trading context of one account:
 *   market, chainId (Quinvium), me, privateKey, random(n) -> bytes,
 *   call (the wallet's node pool), trusted (a node nobody else controls; throws when it does not answer), remote (BNB Chain),
 *   secrets: { fresh() -> hash (saved before it is returned), of(hash) -> secret | null },
 *   memo: { get(key), set(key, value), remove(key) } for public notes (USDT lock ids, a deposit waiting for its offer),
 *   progress(what, extra) where what is 'confirm' | 'sent' | 'signed', and sleep for tests.
 */
export function trader(ctx) {
  const { market, chainId, me, privateKey, call, remote, memo, secrets } = ctx;
  const { exchange, pair } = market;
  if (market.v4 && chainId !== QU_DEV) throw new StepError('notConfirmed');
  const progress = ctx.progress ?? (() => {});
  const waitOpts = ctx.sleep ? { sleep: ctx.sleep, everyMs: 1 } : {};

  const trusted = () => trustedNode(ctx.trusted);

  async function onQuinvium(data, value = 0n, beforeSend) {
    if (market.v4) await verifyLocal(call, market);
    progress('confirm', { chain: 'qu' });
    const hash = await sendCall(call, { chainId, privateKey, from: me, to: exchange, data, value, beforeSend });
    progress('sent', { chain: 'qu', hash });
    return waitReceipt(call, hash, waitOpts);
  }

  async function onOther(to, data, beforeSend) {
    if (market.v4) await verifyLocal(remote, market, true);
    progress('confirm', { chain: 'other' });
    const hash = await sendCall(remote, { chainId: pair.chainId, privateKey, from: me, to, data, legacy: true, beforeSend }).catch((e) => {
      if (e?.reason === 'lowGas') throw new StepError('lowGasOther', { need: e.need, have: e.have });
      throw e;
    });
    progress('sent', { chain: 'other', hash });
    return waitReceipt(remote, hash, waitOpts);
  }

  const quFailed = (e) => {
    if (e?.reason === 'lowGas') throw new StepError('lowGas', { need: e.need, have: e.have });
    throw e;
  };

  /** The trade as the trusted node shows it, with both parties and the seller's address on the other chain. */
  async function sure(id) {
    const node = await trusted();
    const [[tr], now] = await Promise.all([read(node, exchange, EXCHANGE, 'getTrade', [id]), blockTime(node)]);
    const [[o], lock] = await Promise.all([
      read(node, exchange, EXCHANGE, 'getOffer', [tr.offerId]),
      tr.lockId !== ZeroHash ? read(node, exchange, EXCHANGE, 'getLock', [tr.lockId]).then(([l]) => l) : null,
    ]);
    if (Number(o.counterChainId) !== pair.chainId || !same(o.counterToken, pair.token)) throw new StepError('notConfirmed');
    const [seller, buyer] = o.makerSellsQU ? [o.maker, tr.taker] : [tr.taker, o.maker];
    return { id, tr, o, seller, buyer, sellerCounter: o.makerSellsQU ? o.makerCounterAddress : tr.takerCounterAddress, lock, now, node };
  }

  // Scope the journal to this purchase, not the current screen. Never persist signed transactions or secrets here.
  const journal = (key, kind, id) => (hash) => memo.set(`pending.${key}`, { kind, id, hash });
  async function remember(hashlock, id) {
    const key = `counter.${hashlock}`;
    const ids = counterIds(await memo.get(key), id);
    await memo.set(key, ids.length === 1 ? ids[0] : ids);
  }

  /** The buyer's report of their USDT lock: sent, or signed for the seller to send when the wallet has no QU for the fee. */
  async function report(id, counterLockId, hashlock) {
    const [have, fee] = await Promise.all([call('eth_getBalance', [me, 'latest']).then(BigInt), buyerFees(call, ['ReportCounterLock'])]);
    if (have >= fee) {
      // Keep the receipt reference while a lagging node still shows the trade as unreported.
      return onQuinvium(WRITE.encodeFunctionData('reportCounterLock', [id, counterLockId]), 0n, journal(hashlock, 'report', counterLockId)).catch(quFailed);
    }
    const node = await trusted();
    const deadline = BigInt((await blockTime(node)) + SIGN_TTL);
    const value = { tradeId: BigInt(id), counterLockId, fee, deadline };
    const sig = await new Wallet(privateKey).signTypedData({ name: 'Quinvium P2P', version: market.v4 ? '2' : '1', chainId, verifyingContract: exchange }, SIGN_TYPES, value);
    await node('quinvium_sendSignedCall', [{ to: exchange, data: WRITE.encodeFunctionData('reportCounterLockFor', [id, counterLockId, fee, deadline, sig]) }]);
    await memo.set(`report.${hashlock}`, Number(deadline));
    progress('signed', { fee });
    return null;
  }

  /** Read both networks again even when a stale screen still offers Lock. A recovery can only report an existing lock. */
  async function resume(x, reportOnly) {
    const real = await sure(x.id);
    const { tr } = real;
    const hash = tr.hashlock;
    if (Number(tr.state) !== STATE.reserved || !same(real.buyer, me) || hash === ZeroHash
      || (x.hashlock && hash !== x.hashlock) || tr.counterLockId !== ZeroHash || real.now >= Number(tr.reservedAt) + RESERVE) {
      throw new StepError('notConfirmed');
    }
    if (Number(await memo.get(`report.${hash}`)) > real.now) throw new StepError('slow');
    const pending = await memo.get(`pending.${hash}`);
    const status = await pendingStatus(pending?.kind === 'report' ? real.node : remote, pending);
    if (status === 'waiting' || (status === 'confirmed' && pending.kind === 'report')) throw new StepError('slow');
    const ids = counterIds(await memo.get(`counter.${hash}`), x.localCounter, status === 'confirmed' && pending.id);
    const found = await readCounter(remote, pair, ids);
    if (found) {
      const c = found.counter;
      if (c?.state !== LOCK.open || c.hashlock !== hash || !same(c.token, pair.token) || c.amount !== tr.counterAmount
        || !same(c.sender, real.o.makerSellsQU ? me : pair.swap) || !same(c.recipient, real.sellerCounter)
        || c.timelock <= await blockTime(remote)) throw new StepError('lockUnread');
      await remember(hash, found.id);
      return { result: await report(x.id, found.id, hash) };
    }
    if (reportOnly || real.now >= Number(tr.reservedAt) + RESERVE - 900) throw new StepError('notConfirmed');
    return { real, approved: status === 'confirmed' && pending.kind === 'approve' };
  }

  async function rememberDeposit(receipt) {
    const e = (receipt.logs ?? []).filter((l) => !l.address || same(l.address, pair.swap))
      .map((l) => { try { return REMOTE.parseLog(l); } catch { return null; } })
      .find((event) => event?.name === 'Deposited' && same(event.args.owner, me) && same(event.args.token, pair.token));
    if (!e) throw new StepError('lockUnread');
    await memo.set('deposit', { id: String(e.args.id) });
    await memo.remove('pending.buy');
    return { id: e.args.id, unlockAt: e.args.unlockAt };
  }

  /** After an interrupted purchase reconcile the last signed step before another deposit or offer can be made. */
  async function depositFor(cost, until) {
    const pending = await memo.get('pending.buy');
    let approved = false;
    if (pending) {
      const readReceipt = pending.kind === 'post' ? await trusted() : remote;
      const r = await readReceipt('eth_getTransactionReceipt', [pending.hash]);
      const status = receiptStatus(r, pending.hash);
      if (status === 'waiting') throw new StepError('slow');
      if (status === 'confirmed') {
        if (pending.kind === 'post') {
          await memo.remove('deposit');
          await memo.remove('pending.buy');
          throw new StepError('previousOffer');
        }
        if (pending.kind === 'deposit') await rememberDeposit(r);
        approved = pending.kind === 'approve' && pending.id === String(cost);
      } else await memo.remove('pending.buy');
    }
    const saved = await memo.get('deposit');
    if (saved?.id) {
      const [d] = await read(remote, pair.swap, REMOTE, 'getDeposit', [saved.id]);
      if (!same(d.owner, me) || !same(d.token, pair.token)) throw new StepError('lockUnread');
      if (d.amount >= cost && Number(d.unlockAt) > (await blockTime(remote)) + HOUR) return { id: BigInt(saved.id), unlockAt: BigInt(d.unlockAt) };
    }
    const [[have], [allowed]] = await Promise.all([
      read(remote, pair.token, REMOTE, 'balanceOf', [me]),
      read(remote, pair.token, REMOTE, 'allowance', [me, pair.swap]),
    ]);
    if (have < cost) throw new StepError('lowOther', { have });
    if (allowed < cost) {
      if (approved) throw new StepError('lockUnread');
      await onOther(pair.token, REMOTE.encodeFunctionData('approve', [pair.swap, cost]), journal('buy', 'approve', String(cost)));
    }
    const r = await onOther(pair.swap, REMOTE.encodeFunctionData('deposit', [pair.token, cost, until]), journal('buy', 'deposit'));
    return rememberDeposit(r);
  }

  const legacy = {
    /** Posts an offer. A sale sends its QU into the exchange; a purchase first locks its USDT in a deposit on BNB Chain. */
    async post({ sells, amount, price, min = 0n, days }) {
      if (amount <= 0n || price <= 0n || !OFFER_DAYS.includes(days)) throw new StepError('badNumber');
      if (min > amount) throw new StepError('badMin');
      const until = BigInt((await blockTime(call)) + days * DAY);
      if (sells) {
        const max = maxSell(await call('eth_getBalance', [me, 'latest']).then(BigInt));
        if (amount > max) throw new StepError('overBalance', { max });
        if (market.v4) return sell4(amount, min, price, until);
        return onQuinvium(WRITE.encodeFunctionData('postSellOffer', [amount, min, price, pair.chainId, pair.token, me, until]), amount).catch(quFailed);
      }
      // The USDT goes into the deposit first and the offer is posted on Quinvium after that: without QU for that fee
      // the USDT would wait in a deposit with no offer until it unlocks (issue #234).
      const have = await call('eth_getBalance', [me, 'latest']).then(BigInt);
      if (have < FEE_RESERVE) throw new StepError('needQu', { fee: FEE_RESERVE });
      const cost = (amount * price) / WEI;
      const { id, unlockAt } = await depositFor(cost, until);
      const data = WRITE.encodeFunctionData('postBuyOffer', [amount, min, price, pair.chainId, pair.token, me, unlockAt < until ? unlockAt : until, id]);
      const r = await onQuinvium(data, 0n, journal('buy', 'post', String(id))).catch(quFailed);
      await memo.remove('deposit');
      await memo.remove('pending.buy');
      return r;
    },

    /** Takes an offer. A buyer of QU gives the hash of a new secret now; a seller gives none (the maker commits later). */
    async take(offer, amount) {
      if (amount <= 0n || amount > offer.remaining || (amount < offer.minAmount && amount !== offer.remaining)) throw new StepError('badAmount');
      if (same(offer.maker, me)) throw new StepError('ownOffer');
      const have = await call('eth_getBalance', [me, 'latest']).then(BigInt);
      if (market.v4) return take4(offer, amount, have);
      if (offer.sells) {
        const need = await buyerFees(call);
        if (have < need) throw new StepError('needQu', { fee: need });
      } else if (have < amount + FEE_RESERVE) {
        throw new StepError('lowQu', { have });
      }
      const hash = offer.sells ? await secrets.fresh() : ZeroHash;
      return onQuinvium(WRITE.encodeFunctionData('take', [offer.id, amount, me, hash])).catch(quFailed);
    },

    commit: async (x) => onQuinvium(WRITE.encodeFunctionData('commit', [x.id, await secrets.fresh()])).catch(quFailed),
    release: (x) => onQuinvium(WRITE.encodeFunctionData('release', [x.id])).catch(quFailed),
    refundQu: (x) => onQuinvium(WRITE.encodeFunctionData('refund', [x.lockId])).catch(quFailed),
    report: async (x) => (await resume(x, true)).result,

    /** Sends a buyer's signed step (take, report or claim) as the seller's own transaction, after checking it still passes. */
    async relay(data) {
      if (market.v4) {
        const node = await trusted();
        const now = await verifyLocal(node, market);
        const d = V4.parseTransaction({ data }) ?? WRITE.parseTransaction({ data });
        if (!d || !['takeFor', 'reportCounterLockFor'].includes(d.name) || Number(d.args.deadline) <= now) throw new StepError('notConfirmed');
        if (d.name === 'takeFor') {
          const [o] = await read(node, exchange, EXCHANGE, 'getOffer', [d.args.offerId]);
          if (!same(o.maker, me)) throw new StepError('notConfirmed');
        } else if (!same((await sure(d.args.id)).seller, me)) throw new StepError('notConfirmed');
      }
      await call('eth_call', [{ from: me, to: exchange, data }, 'latest']);
      return onQuinvium(data).catch(quFailed);
    },

    /** The buyer locks the USDT for the seller on BNB Chain (from the offer's deposit, or from the wallet), then reports it. */
    async lockOther(x) {
      const { real, result, approved } = await resume(x, false);
      if (!real) return result;
      const hash = real.tr.hashlock;
      const amount = real.tr.counterAmount;
      if (!(await secrets.of(hash))) throw new StepError('noSecret');
      const until = BigInt((await blockTime(remote)) + BUYER_LOCK);
      const s = salt(ctx.random);
      let id;
      if (!real.o.makerSellsQU) {
        // The maker of a purchase pays from the deposit the offer names; the lock's sender is P2PVault itself.
        const [dep] = await read(real.node, exchange, EXCHANGE, 'counterDepositOf', [real.tr.offerId]);
        const [d] = await read(remote, pair.swap, REMOTE, 'getDeposit', [dep]);
        if (!same(d.owner, me) || d.amount < amount) throw new StepError('noDeposit');
        [id] = await read(remote, pair.swap, REMOTE, 'lockId', [pair.swap, real.sellerCounter, pair.token, amount, hash, until, s]);
        await onOther(pair.swap, REMOTE.encodeFunctionData('lockFromDeposit', [dep, real.sellerCounter, amount, hash, until, s]), journal(hash, 'lock', id));
      } else {
        const [[have], [allowed]] = await Promise.all([
          read(remote, pair.token, REMOTE, 'balanceOf', [me]),
          read(remote, pair.token, REMOTE, 'allowance', [me, pair.swap]),
        ]);
        if (have < amount) throw new StepError('lowOther', { have });
        [id] = await read(remote, pair.swap, REMOTE, 'lockId', [me, real.sellerCounter, pair.token, amount, hash, until, s]);
        if (allowed < amount) {
          if (approved) throw new StepError('lockUnread');
          await onOther(pair.token, REMOTE.encodeFunctionData('approve', [pair.swap, amount]), journal(hash, 'approve'));
        }
        await onOther(pair.swap, REMOTE.encodeFunctionData('lock', [real.sellerCounter, pair.token, amount, hash, until, s]), journal(hash, 'lock', id));
      }
      await remember(hash, id);
      await memo.remove(`pending.${hash}`);
      return report(x.id, id, hash);
    },

    /** The seller locks the QU for the buyer, only after checking the buyer's USDT lock on BNB Chain itself. */
    async lockQu(x) {
      const real = await sure(x.id);
      if (Number(real.tr.state) !== STATE.reserved || real.tr.counterLockId === ZeroHash || !same(real.seller, me)) throw new StepError('notConfirmed');
      const [[c], rNow] = await Promise.all([read(remote, pair.swap, REMOTE, 'getLock', [real.tr.counterLockId]), blockTime(remote)]);
      const counter = { recipient: c.recipient, token: c.token, amount: c.amount, hashlock: c.hashlock, timelock: Number(c.timelock), state: Number(c.state) };
      const why = counterProblem({ counter, sellerCounter: real.sellerCounter, other: real.tr.counterAmount, hashlock: real.tr.hashlock }, pair, rNow);
      if (why) throw new StepError('badLock', { why });
      // The earlier of the two clocks: a node that shows a later time must not stretch this lock past the buyer's one.
      const until = BigInt(Math.min(real.now, rNow) + SELLER_LOCK);
      const s = salt(ctx.random);
      // A sale already holds its QU in the exchange: it is locked out of the offer, nothing leaves the wallet.
      if (real.o.makerSellsQU) return onQuinvium(WRITE.encodeFunctionData('lockFromOffer', [x.id, until, s])).catch(quFailed);
      return onQuinvium(WRITE.encodeFunctionData('lock', [real.buyer, ZeroAddress, real.tr.quAmount, real.tr.hashlock, until, s]), real.tr.quAmount).catch(quFailed);
    },

    /** The buyer claims the QU and so reveals the secret, only for a lock the trusted node shows open, for this wallet, with time left. */
    async claimQu(x) {
      const real = await sure(x.id);
      if (market.v4 && real.o.makerSellsQU) throw new StepError('notConfirmed');
      const l = real.lock;
      if (Number(real.tr.state) !== STATE.locked || !l || Number(l.state) !== LOCK.open || !same(l.recipient, me) || !same(real.buyer, me)
        || (x.lockId && x.lockId !== real.tr.lockId) || (x.hashlock && x.hashlock !== real.tr.hashlock)
        || l.hashlock !== real.tr.hashlock || Number(l.timelock) <= real.now + CLAIM_MARGIN) throw new StepError('notConfirmed');
      const key = `claim.${real.tr.lockId}`;
      const pending = await memo.get(`pending.${key}`);
      if (pending && await pendingStatus(real.node, pending) !== 'failed') throw new StepError('slow');
      const secret = await secrets.of(real.tr.hashlock);
      if (!secret) throw new StepError('noSecret');
      const [have, need] = await Promise.all([call('eth_getBalance', [me, 'latest']).then(BigInt), buyerFees(call, ['Claim'])]);
      if (have < need) throw new StepError('needQuClaim', { fee: need });
      return onQuinvium(WRITE.encodeFunctionData('claim', [real.tr.lockId, secret]), 0n, journal(key, 'claim')).catch(quFailed);
    },

    /** The seller claims the USDT with the secret the buyer revealed; the secret must open that lock. */
    async claimOther(x) {
      if (market.v4 && (await sure(x.id)).o.makerSellsQU) throw new StepError('notConfirmed');
      const [revealed] = await read(call, exchange, WRITE, 'revealed', [x.hashlock]);
      if (!x.counter || revealed === ZeroHash || sha256(revealed) !== x.counter.hashlock) throw new StepError('notConfirmed');
      return onOther(pair.swap, REMOTE.encodeFunctionData('claim', [x.counterLockId, revealed]));
    },

    async refundOther(x) {
      const id = x.counterLockId !== ZeroHash ? x.counterLockId : x.localCounter;
      const [[l], now] = await Promise.all([read(remote, pair.swap, REMOTE, 'getLock', [id]), blockTime(remote)]);
      if (Number(l.state) !== LOCK.open || l.hashlock !== x.hashlock || now < Number(l.timelock)) throw new StepError('notConfirmed');
      return onOther(pair.swap, REMOTE.encodeFunctionData('refund', [id]));
    },

    async withdrawDeposit({ id }) {
      const [[d], now] = await Promise.all([read(remote, pair.swap, REMOTE, 'getDeposit', [id]), blockTime(remote)]);
      if (!same(d.owner, me) || !same(d.token, pair.token) || !d.amount || Number(d.unlockAt) > now) throw new StepError('notConfirmed');
      return onOther(pair.swap, REMOTE.encodeFunctionData('withdraw', [id]));
    },

    /** After an offer expires its maker takes back what nobody took: QU from the exchange, a purchase's deposit from P2PVault. */
    async takeBack(o) {
      if (o.open) await onQuinvium(WRITE.encodeFunctionData('closeExpired', [o.id])).catch(quFailed);
      if (o.sells) return;
      const [dep] = await read(call, exchange, EXCHANGE, 'counterDepositOf', [o.id]);
      if (!dep) return;
      const [d] = await read(remote, pair.swap, REMOTE, 'getDeposit', [dep]);
      if (d.amount === 0n || !same(d.owner, me)) return;
      await onOther(pair.swap, REMOTE.encodeFunctionData('withdraw', [dep]));
    },
  };
  if (!market.v4) return legacy;

  // Local v4. A sale consumes one seller secret per take. Reuse the native
  // wallet's existing derivation and secure storage, including recovery after a restore.
  async function hashes4() {
    const hashes = [];
    for (let i = 0; i < 4; i++) hashes.push(await secrets.fresh());
    return [salt(ctx.random), hashes];
  }

  async function sell4(amount, min, price, until) {
    await verifyLocal(await trusted(), market);
    const args = [amount, min, price, pair.chainId, pair.token, me, until, ...await hashes4()];
    return onQuinvium(V4.encodeFunctionData('postSellOffer', args), amount).catch(quFailed);
  }

  async function refill4(offer) {
    const node = await trusted();
    const now = await verifyLocal(node, market);
    const [o] = await read(node, exchange, EXCHANGE, 'getOffer', [offer.id]);
    if (!o.makerSellsQU || !same(o.maker, me) || !o.open || o.expiresAt <= now
      || await view4(node, exchange, 'nextHashlock', [offer.id]) !== ZeroHash) throw new StepError('notConfirmed');
    return onQuinvium(V4.encodeFunctionData('addHashlocks', [offer.id, ...await hashes4()])).catch(quFailed);
  }

  async function take4(offer, amount, balance, relayFee = null) {
    const node = await trusted();
    const [now, rNow, [o]] = await Promise.all([
      verifyLocal(node, market), verifyLocal(remote, market, true), read(node, exchange, EXCHANGE, 'getOffer', [offer.id]),
    ]);
    if (!same(o.maker, offer.maker) || !same(o.makerCounterAddress, offer.makerCounter) || same(o.maker, me)
      || o.makerSellsQU !== offer.sells || Number(o.counterChainId) !== pair.chainId || !same(o.counterToken, pair.token)
      || o.price !== offer.price || !o.open || o.expiresAt <= now || amount <= 0n || amount > o.remaining
      || (amount < o.minAmount && amount !== o.remaining)) throw new StepError('notConfirmed');
    const cost = amount * o.price / WEI;
    if (!cost) throw new StepError('badAmount');
    if (!offer.sells) {
      if (relayFee !== null || balance < amount + FEE_RESERVE) throw new StepError('lowQu', { have: balance });
      const [id] = await read(node, exchange, EXCHANGE, 'counterDepositOf', [offer.id]);
      const [d] = await read(remote, pair.swap, REMOTE, 'getDeposit', [id]);
      if (!same(d.owner, o.makerCounterAddress) || !same(d.token, pair.token) || d.amount < cost
        || d.unlockAt < o.expiresAt || d.unlockAt <= rNow) throw new StepError('noDeposit');
      return onQuinvium(V4.encodeFunctionData('take', [offer.id, amount, me])).catch(quFailed);
    }
    const hash = await view4(node, exchange, 'nextHashlock', [offer.id]);
    if (hash === ZeroHash || hash !== offer.next || Math.abs(now - rNow) > 15 * 60) throw new StepError('notConfirmed');
    const key = `take4.${hash}`;
    const pending = await memo.get(`pending.${key}`);
    if (pending && (pending.deadline ? pending.deadline > now : await pendingStatus(node, pending) !== 'failed')) throw new StepError('slow');
    const until = now + 4 * HOUR;
    const args = [offer.id, amount, me, hash, until];
    if (relayFee === null) return onQuinvium(V4.encodeFunctionData('takeSell', args), 0n, journal(key, 'take')).catch(quFailed);

    // Relay consent is a separate button with the exact fee displayed. Never
    // replace a direct transaction with a typed signature after a balance error.
    if (typeof relayFee !== 'bigint' || relayFee <= 0n || relayFee >= amount || relayFee > await buyerFees(node, ['Take4'])) {
      throw new StepError('badAmount');
    }
    const deadline = now + 900;
    const value = { offerId: offer.id, quAmount: amount, takerCounterAddress: me, hashlock: hash, counterTimelock: until, fee: relayFee, deadline };
    const types = { Take: V4.getFunction('takeFor').inputs.slice(1, -1).map(({ name, type }) => ({ name, type })) };
    const sig = await new Wallet(privateKey).signTypedData({ name: 'Quinvium P2P', version: '2', chainId, verifyingContract: exchange }, types, value);
    const data = V4.encodeFunctionData('takeFor', [me, ...args, relayFee, deadline, sig]);
    await memo.set(`pending.${key}`, { deadline });
    await node('quinvium_sendSignedCall', [{ to: exchange, data }]);
    progress('signed', { fee: relayFee });
    return null;
  }

  // Never authorize from a cached card. The expected id exists even on an unfunded trade.
  async function sale4(x) {
    const real = await sure(x.id);
    const { tr, o, buyer, seller, lock, node } = real;
    if (!o.makerSellsQU || !lock || Number(tr.state) !== STATE.locked || Number(lock.state) !== LOCK.open
      || tr.lockId !== x.lockId || tr.counterLockId !== x.counterLockId || tr.hashlock !== x.hashlock
      || tr.counterAmount !== x.other || tr.quAmount !== x.qu || (!same(buyer, me) && !same(seller, me))) throw new StepError('notConfirmed');
    const [counter] = await read(remote, pair.swap, REMOTE, 'getLock', [tr.counterLockId]);
    const snapshot = await saleSnapshot(node, remote, market, x.id, tr, o, lock, counter);
    if (snapshot.state === null || lock.timelock <= snapshot.now) throw new StepError('notConfirmed');
    return { ...real, ...snapshot };
  }

  async function payable4(x) {
    const sale = await sale4(x);
    if (sale.state !== 0 || !same(sale.buyer, me) || !same(sale.tr.takerCounterAddress, me)
      || Math.max(sale.now, sale.rNow) >= sale.deadline - 2 * HOUR) throw new StepError('notConfirmed');
    return sale;
  }

  async function pay4(x) {
    const { tr, sellerCounter, deadline } = await payable4(x);
    const pending = await memo.get(`pending.${tr.hashlock}`);
    const { status, waiting } = await buyerProgress(null, remote, pair, me, tr.counterAmount, pending);
    if (waiting || (status === 'confirmed' && pending.kind !== 'approve')) throw new StepError('slow');
    const [[have], [allowed]] = await Promise.all([
      read(remote, pair.token, REMOTE, 'balanceOf', [me]), read(remote, pair.token, REMOTE, 'allowance', [me, pair.swap]),
    ]);
    if (have < tr.counterAmount) throw new StepError('lowOther', { have });
    if (allowed < tr.counterAmount) {
      if (status === 'confirmed') throw new StepError('slow');
      await onOther(pair.token, REMOTE.encodeFunctionData('approve', [pair.swap, tr.counterAmount]), journal(tr.hashlock, 'approve'));
      await payable4(x);
    }
    const args = [sellerCounter, pair.token, tr.counterAmount, tr.hashlock, deadline, ZeroHash];
    return onOther(pair.swap, REMOTE.encodeFunctionData('lock', args), journal(tr.hashlock, 'lock', tr.counterLockId));
  }

  async function collect4(x) {
    const { tr, state, deadline, rNow, now, lock, seller, sellerCounter } = await sale4(x);
    if (state !== LOCK.open || !same(seller, me) || !same(sellerCounter, me)
      || deadline <= rNow + HOUR || lock.timelock <= now + HOUR) throw new StepError('notConfirmed');
    const key = `collect.${tr.counterLockId}`;
    const pending = await memo.get(`pending.${key}`);
    if (pending && await pendingStatus(remote, pending) !== 'failed') throw new StepError('slow');
    const secret = await secrets.of(tr.hashlock);
    if (!secret || sha256(secret) !== tr.hashlock) throw new StepError('noSecret');
    return onOther(pair.swap, REMOTE.encodeFunctionData('claim', [tr.counterLockId, secret]), journal(key, 'collect'));
  }

  // Both parties can finish this step. The contract, not the submitting account,
  // fixes the QU recipient. Only use the preimage already disclosed by the vault.
  async function settle4(x) {
    const { tr, state, node } = await sale4(x);
    if (state !== LOCK.claimed) throw new StepError('notConfirmed');
    const key = `claim.${tr.lockId}`;
    const pending = await memo.get(`pending.${key}`);
    if (pending && await pendingStatus(node, pending) !== 'failed') throw new StepError('slow');
    const revealed = await view4(remote, pair.swap, 'revealed', [tr.hashlock]);
    if (revealed === ZeroHash || sha256(revealed) !== tr.hashlock) throw new StepError('notConfirmed');
    return onQuinvium(WRITE.encodeFunctionData('claim', [tr.lockId, revealed]), 0n, journal(key, 'claim')).catch(quFailed);
  }

  return { ...legacy, refill4, pay4, collect4, settle4, takeFor4: (o, { amount, fee }) => take4(o, amount, 0n, fee) };
}

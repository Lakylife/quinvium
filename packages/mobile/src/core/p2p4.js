// The local P2PExchange4 sale has a different order from a maker's purchase.
// A QU reservation determines an expected lock id. It says nothing about a payment on the other chain.
import { Interface, ZeroAddress, ZeroHash, sha256 } from 'ethers';
import { OTHER_DEV, QU_DEV } from './p2p4-local.js';

export const V4 = new Interface([
  'function postSellOffer(uint256 amount,uint256 minAmount,uint256 price,uint64 counterChainId,address counterToken,address makerCounterAddress,uint64 expiresAt,bytes32 salt,bytes32[] hashlocks) payable returns (uint256)',
  'function addHashlocks(uint256 id,bytes32 salt,bytes32[] hashlocks)',
  'function hashGiven(bytes32 hash) view returns (bool)',
  'function nextHashlock(uint256 id) view returns (bytes32)',
  'function counterSwapOf(uint64 chainId) view returns (address)',
  'function counterTimelockOf(uint256 id) view returns (uint64)',
  'function relayFeesOf(uint256 id) view returns (tuple(address relayer,uint256 amount)[])',
  'function take(uint256 offerId,uint256 quAmount,address takerCounterAddress) returns (uint256)',
  'function takeSell(uint256 offerId,uint256 quAmount,address takerCounterAddress,bytes32 hashlock,uint64 counterTimelock) returns (uint256)',
  'function takeFor(address taker,uint256 offerId,uint256 quAmount,address takerCounterAddress,bytes32 hashlock,uint64 counterTimelock,uint256 fee,uint256 deadline,bytes signature) returns (uint256)',
  'function lockId(address sender,address recipient,address token,uint256 amount,bytes32 hashlock,uint64 timelock,bytes32 salt) view returns (bytes32)',
  'function revealed(bytes32 hashlock) view returns (bytes32)',
]);

// The exact runtime fingerprints produced by the contract build. The mobile fixture cannot discover a new exchange.
const EXCHANGE_CODE = '0xd962a22098151a060110fe802adc6f2455eccc4e17c534b7d19ee477ebb85678';
const VAULT_CODE = '0x2f165fd2259f2bff7ba905970acce3c0ffd83851fc591ab6a5c74ed48c10ac1b';
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const HOUR = 3600;

export async function view4(call, to, fn, args = []) {
  const out = await call('eth_call', [{ to, data: V4.encodeFunctionData(fn, args) }, 'latest']);
  return V4.decodeFunctionResult(fn, out)[0];
}

export async function verifyLocal(call, market, counter = false) {
  const { network, pair, exchange } = market;
  const [id, genesis, code, latest] = await Promise.all([
    call('eth_chainId', []), call('eth_getBlockByNumber', ['0x0', false]),
    call('eth_getCode', [counter ? pair.swap : exchange, 'latest']), call('eth_getBlockByNumber', ['latest', false]),
  ]);
  if (network.chainId !== QU_DEV || pair.chainId !== OTHER_DEV || Number(BigInt(id)) !== (counter ? OTHER_DEV : QU_DEV)
    || !same(genesis?.hash, counter ? pair.genesis : network.genesis) || sha256(code) !== (counter ? VAULT_CODE : EXCHANGE_CODE)
    || (!counter && !same(await view4(call, exchange, 'counterSwapOf', [OTHER_DEV]), pair.swap))) {
    throw Error('Unexpected local P2P network or contract');
  }
  return Number(BigInt(latest.timestamp));
}

/** The wall clock of a phone does not establish a deadline on either development chain. */
export async function saleSnapshot(call, remote, market, id, tr, offer, lock, other, clocks) {
  const { exchange, pair } = market;
  const [now, rNow, deadline, fees] = await Promise.all([
    clocks ? clocks.now : verifyLocal(call, market),
    clocks ? clocks.rNow : verifyLocal(remote, market, true).catch(() => null),
    view4(call, exchange, 'counterTimelockOf', [id]).then(Number), view4(call, exchange, 'relayFeesOf', [id]),
  ]);
  const fee = fees.reduce((sum, f) => sum + f.amount, 0n);
  const started = Number(tr.reservedAt);
  const quValid = !!lock && same(lock.sender, exchange) && same(lock.recipient, tr.taker) && lock.token === ZeroAddress
    && lock.amount === tr.quAmount && tr.quAmount > fee && lock.hashlock === tr.hashlock && tr.hashlock !== ZeroHash
    && tr.lockId !== ZeroHash && Number(lock.timelock) === started + 8 * HOUR;
  const terms = [tr.takerCounterAddress, offer.makerCounterAddress, pair.token, tr.counterAmount, tr.hashlock, deadline, ZeroHash];
  const expected = rNow === null ? null : await view4(remote, pair.swap, 'lockId', terms).catch(() => null);
  const valid = quValid && tr.counterAmount > 0n && deadline >= started + 2 * HOUR && deadline <= started + 5 * HOUR
    && expected === tr.counterLockId && tr.counterLockId !== ZeroHash;
  // State zero is proof of an unused id only on a successful read of the configured vault.
  const paid = valid && !!other && [1, 2, 3].includes(Number(other.state))
    && same(other.sender, terms[0]) && same(other.recipient, terms[1]) && same(other.token, pair.token)
    && other.amount === tr.counterAmount && other.hashlock === tr.hashlock && Number(other.timelock) === deadline;
  const state = paid ? Number(other.state) : valid && other && Number(other.state) === 0 ? 0 : null;
  return { now, rNow, deadline, quValid, state, fee };
}

export function saleStep(x, { STATE, LOCK }) {
  const { state, deadline, now, rNow, quValid } = x.sale;
  const one = (key, tone, time, action) => ({ parts: [{ key, time }], tone, action });
  const until = x.lock?.timelock;
  if (quValid && x.iSell && x.state === STATE.locked && x.lock.state === LOCK.open && now >= until) {
    return one('takeBackQu', 'act', null, 'refundQu');
  }
  if (state === LOCK.open && !x.iSell && rNow >= deadline) return one('otherTakeBack', 'act', null, 'refundOther');
  if (state === null) return one('lockUnread', 'wait', deadline);
  if (x.state === STATE.filled && state === LOCK.claimed) return one(x.iSell ? 'doneSell' : 'doneBuy', 'done');
  if (x.state === STATE.failed && state !== LOCK.open) return one(x.iSell ? 'failedSeller' : 'failedBuyer', 'off');
  if (x.state !== STATE.locked || x.lock.state !== LOCK.open) return one('lockUnread', 'bad');
  if (now >= until) return one('lateQu', 'bad');
  if (x.sending) return one('sending', 'wait', until);
  if (state === LOCK.claimed) return one('settle4', 'act', until, 'settle4');
  if (state === LOCK.refunded) return x.iSell ? one('return4', 'wait', until) : one('otherBack', 'off');
  if (state === LOCK.open) {
    if (!x.iSell) return one('otherLocked', 'wait', deadline);
    if (rNow >= deadline - HOUR || now >= until - HOUR) return one('return4', 'wait', until);
    return one('collect4', 'act', deadline - HOUR, 'collect4');
  }
  if (Math.max(now, rNow) >= deadline - 2 * HOUR) return one('return4', 'wait', until);
  return x.iSell ? one('waitOther', 'wait', deadline - 2 * HOUR) : one('pay4', 'act', deadline - 2 * HOUR, 'pay4');
}

// Signed P2P steps of a buyer who has no QU yet (P2PExchange.takeFor, reportCounterLockFor, claimFor). The buyer cannot send
// a transaction, so their app hands the call to any node. Every node checks the call itself by running it on the newest
// state, keeps it in memory until its deadline and passes it on to peers. The seller's app (or anyone) reads the calls
// for its exchange with quinvium_signedCalls and sends them as its own transaction; the contract pays the sender the fee
// the buyer signed. No server, no registry: a node only passes on what it ran a moment ago without a revert.
import { EventEmitter } from 'node:events';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { toHex } from '../util/bytes.js';

const sel = (sig) => toHex(keccak_256(new TextEncoder().encode(sig)).subarray(0, 4));
/** Allowed functions and the index of their `deadline` argument (a head word, 32 bytes each after the selector). */
export const SIGNED_FUNCTIONS = new Map([
  [sel('takeFor(address,uint256,uint256,address,bytes32,uint256,uint256,bytes)'), 6],
  [sel('reportCounterLockFor(uint256,bytes32,uint256,uint256,bytes)'), 3],
  [sel('claimFor(bytes32,bytes32,uint256,uint256,bytes)'), 3],
]);

const MAX_DATA = 1024;              // bytes of calldata; the three calls take about 400
const MAX_ENTRIES = 2048;
const MAX_AHEAD_S = 24 * 3600;      // a deadline further away is refused, so nothing sits in memory for long
const RECHECK_MS = 60_000;          // calls that no longer pass (already sent, trade moved on) leave the pool

/** The deadline of an allowed call in seconds, or null when the data is not one of the three calls. */
export function parseSignedCall(to, data) {
  if (!(to instanceof Uint8Array) || to.length !== 20 || !(data instanceof Uint8Array)) return null;
  if (data.length < 4 + 32 * 5 || data.length > MAX_DATA) return null;
  const at = SIGNED_FUNCTIONS.get(toHex(data.subarray(0, 4)));
  if (at === undefined) return null;
  const word = data.subarray(4 + 32 * at, 4 + 32 * (at + 1));
  if (word.subarray(0, 24).some((b) => b !== 0)) return null;
  return Number(Buffer.from(word.subarray(24)).readBigUInt64BE());
}

export class SignedCalls extends EventEmitter {
  /**
   * @param {object} o
   * @param {(to: Uint8Array, data: Uint8Array) => Promise<void>} o.simulate throws when the call reverts on the newest state
   * @param {() => number} [o.now] milliseconds
   */
  constructor({ simulate, now = Date.now }) {
    super();
    this.simulate = simulate;
    this.now = now;
    this.entries = new Map();   // key -> { to, data, deadline, received }
    this.timer = setInterval(() => this.recheck().catch(() => {}), RECHECK_MS);
    this.timer.unref?.();
  }

  stop() { clearInterval(this.timer); }

  /**
   * Checks and keeps one call. Returns its key when it is new and valid, null when it was known already;
   * throws with a reason when it is refused.
   */
  async add(to, data) {
    const deadline = parseSignedCall(to, data);
    if (deadline === null) throw new Error('not a signed P2P call');
    const nowS = Math.floor(this.now() / 1000);
    if (deadline <= nowS) throw new Error('the signature has expired');
    if (deadline > nowS + MAX_AHEAD_S) throw new Error('the deadline is too far away');
    const key = toHex(keccak_256(Buffer.concat([to, data])));
    if (this.entries.has(key)) return null;
    if (this.entries.size >= MAX_ENTRIES) this._dropOldest();
    await this.simulate(to, data);
    if (this.entries.has(key)) return null;
    this.entries.set(key, { to, data, deadline, received: this.now() });
    this.emit('added', { to, data });
    return key;
  }

  /** Calls for one contract (all when `to` is missing), newest first. */
  list(to) {
    const nowS = Math.floor(this.now() / 1000);
    const want = to ? toHex(to).toLowerCase() : null;
    return [...this.entries.values()]
      .filter((e) => e.deadline > nowS && (!want || toHex(e.to).toLowerCase() === want))
      .sort((a, b) => b.received - a.received)
      .map((e) => ({ to: toHex(e.to), data: toHex(e.data), deadline: e.deadline }));
  }

  /** What a new peer gets. */
  all() { return [...this.entries.values()].map((e) => ({ to: e.to, data: e.data })); }

  async recheck() {
    const nowS = Math.floor(this.now() / 1000);
    for (const [key, e] of [...this.entries]) {
      if (e.deadline <= nowS) { this.entries.delete(key); continue; }
      try { await this.simulate(e.to, e.data); } catch { this.entries.delete(key); }
    }
  }

  _dropOldest() {
    let oldest = null;
    for (const [key, e] of this.entries) if (!oldest || e.received < oldest[1].received) oldest = [key, e];
    if (oldest) this.entries.delete(oldest[0]);
  }
}

// Hashrate proofs: how a solo miner shows its real hashrate in the Explorer before it mines a block.
// The miner asks its node for work with an easier target (aether_getWork with { proofs: true }). A solution that meets the
// block target is a block as always; one that only meets the easier target is a proof: the sealed block header (whose
// `miner` field is the payout address, covered by the proof of work) and its credit, the difficulty it meets. The node passes
// proofs on to its peers, every node checks the Ethash work itself and keeps proofs for an hour, so the hashrate of an address
// is the sum of its credits over the period, exactly like pool shares, and nobody can claim more work than they did.
// Nothing here touches consensus: a proof is never a block, it only goes over P2P and into an RPC answer.
import { Header } from '../core/types.js';
import { bytesToBigInt, quickResult, targetForDifficulty } from '../crypto/ethash.js';
import { Bucket } from '../p2p/peer.js';
import { equal, toHex } from '../util/bytes.js';

export const PROOF_KEEP_MS = 3600_000;      // proofs older than an hour leave memory
export const MAX_PARENT_AGE = 8;            // the proof's parent must be one of the latest blocks
export const MIN_CREDIT_DIVISOR = 4096n;    // the easiest proof is 4096 times easier than a block: at most ~270 proofs a second network-wide
const TARGET_INTERVAL_S = 60;               // a local miner gets about one proof a minute
const RETARGET_PROOFS = 5;
const FIRST_DIVISOR = 256n;                 // until the miner's hashrate is known
const MAX_PROOFS = 100_000;
const MAX_SEEN = 20_000;
const VERIFY_RATE = [30, 120];              // Ethash checks a second and the burst; proofs over the limit are dropped, not passed on

export class HashProofs {
  /**
   * @param {object} o
   * @param {import('../core/chain.js').Chain} o.chain
   * @param {() => number} [o.now] milliseconds
   */
  constructor({ chain, now = Date.now }) {
    Object.assign(this, { chain, now });
    this.proofs = [];                 // { miner (hex, lower case), credit, number, at }, oldest first
    this.seen = new Set();            // sealHash + nonce of proofs already handled
    this.budget = new Bucket(...VERIFY_RATE);
    this.local = new Map();           // miner (hex) -> { difficulty, proofs, since } for this node's own miners
  }

  /** The proof difficulty for one of this node's miners: aimed at one proof a minute, between a 4096th of a block and a block. */
  difficultyFor(miner, blockDifficulty) {
    const key = toHex(miner);
    const floor = blockDifficulty / MIN_CREDIT_DIVISOR > 1n ? blockDifficulty / MIN_CREDIT_DIVISOR : 1n;
    const clamp = (d) => (d > blockDifficulty ? blockDifficulty : d < floor ? floor : d);
    let s = this.local.get(key);
    if (!s) {
      s = { difficulty: clamp(blockDifficulty / FIRST_DIVISOR), proofs: 0, since: this.now() };
      this.local.set(key, s);
      if (this.local.size > 256) this.local.delete(this.local.keys().next().value);
    }
    const seconds = (this.now() - s.since) / 1000;
    if (s.proofs >= RETARGET_PROOFS || seconds >= TARGET_INTERVAL_S * 4) {
      // Hashes done since the last retarget, spread so that one proof takes about a minute; at most four times up or down.
      const next = s.proofs ? (BigInt(s.proofs) * s.difficulty * BigInt(TARGET_INTERVAL_S)) / BigInt(Math.max(1, Math.round(seconds))) : s.difficulty / 2n;
      s.difficulty = clamp(next > s.difficulty * 4n ? s.difficulty * 4n : next < s.difficulty / 4n ? s.difficulty / 4n : next);
      s.proofs = 0;
      s.since = this.now();
    }
    s.difficulty = clamp(s.difficulty);
    return s.difficulty;
  }

  /** The smallest credit a proof on top of this parent may claim. */
  minCredit(parent) {
    const d = parent.difficulty / MIN_CREDIT_DIVISOR;
    return d > 1n ? d : 1n;
  }

  /**
   * Checks a proof and keeps it. Returns true when it is new and valid, so it can be passed on.
   * @param {Header} header the sealed header (nonce and mixHash included)
   * @param {bigint} credit the difficulty the proof meets
   * @param {{local?: boolean}} [o] a proof from this node's own miner skips the rate limit, its work is already checked
   */
  async add(header, credit, { local = false } = {}) {
    const id = toHex(header.sealHash()) + toHex(header.nonce);
    if (this.seen.has(id)) return false;
    const parent = this.chain.getHeader(header.parentHash);
    const head = this.chain.head;
    if (!parent || header.number !== parent.number + 1n || head.number - parent.number >= BigInt(MAX_PARENT_AGE)) return false;
    if (!this.chain.isCanonical(parent.hash(), parent.number)) return false;
    if (header.miner.length !== 20 || header.nonce.length !== 8 || header.mixHash.length !== 32) return false;
    if (credit < this.minCredit(parent) || credit > parent.difficulty * 4n) return false;
    const target = targetForDifficulty(credit);
    if (bytesToBigInt(quickResult(header.sealHash(), header.nonce, header.mixHash)) > target) return false;
    if (!local) {
      if (!this.budget.take()) return false;
      const { mixDigest, result } = await this.chain.pow.compute(header.sealHash(), header.nonce, header.number);
      if (!equal(mixDigest, header.mixHash) || bytesToBigInt(result) > target) return false;
    }
    this.seen.add(id);
    if (this.seen.size > MAX_SEEN) this.seen.delete(this.seen.values().next().value);
    const miner = toHex(header.miner).toLowerCase();
    this.proofs.push({ miner, credit, number: Number(header.number), at: this.now() });
    if (local) {
      const s = this.local.get(miner);
      if (s) s.proofs += 1;
    }
    this._prune();
    return true;
  }

  _prune() {
    const oldest = this.now() - PROOF_KEEP_MS;
    let drop = 0;
    while (drop < this.proofs.length && (this.proofs[drop].at < oldest || this.proofs.length - drop > MAX_PROOFS)) drop += 1;
    if (drop) this.proofs.splice(0, drop);
  }

  /** Work proven per address over the last `seconds`: Map(miner hex -> { work, proofs, last }). */
  summary(seconds) {
    this._prune();
    const since = this.now() - seconds * 1000;
    const out = new Map();
    for (const p of this.proofs) {
      if (p.at < since) continue;
      const s = out.get(p.miner) ?? { work: 0n, proofs: 0, last: 0 };
      s.work += p.credit;
      s.proofs += 1;
      s.last = Math.max(s.last, p.number);
      out.set(p.miner, s);
    }
    return out;
  }
}

/** A proof as it goes over P2P: [header, credit]. */
export const encodeProof = (header, credit) => [header.encode(), bigToBytes(credit)];

/** Decodes a proof from a peer, or null when it is malformed. */
export function decodeProof(item) {
  if (!Array.isArray(item) || item.length !== 2 || !(item[0] instanceof Uint8Array) || !(item[1] instanceof Uint8Array)) return null;
  if (item[0].length > 1024 || item[1].length > 32) return null;
  try {
    return { header: Header.decode(item[0]), credit: bytesToBigInt(item[1]) };
  } catch {
    return null;
  }
}

function bigToBytes(v) {
  let hex = v.toString(16);
  if (hex.length % 2) hex = `0${hex}`;
  return Uint8Array.from(Buffer.from(hex, 'hex'));
}

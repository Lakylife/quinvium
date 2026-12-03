// Proof-of-work verification. The epoch cache is stored on disk because computing it takes seconds.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { cacheSize, datasetSize, epochOf, generateCache, hashimotoLight, quickResult, seedHash, targetForDifficulty, bytesToBigInt } from '../crypto/ethash.js';
import { equal, keccak } from '../util/bytes.js';

const SUM_BYTES = 32;
// The cache of the next epoch starts being computed this many blocks ahead (about 4 hours). Otherwise all nodes would compute it at once
// with the first block of a new epoch, and block verification would stop across the whole network for several seconds.
export const PREPARE_AHEAD = 1000;
// How far above the tip a verified header may lie. The epoch cache is computed in proportion to its number, so a height from a foreign
// must be limited before it is touched. The margin covers a deep branch (50,000 headers) with room to spare.
export const VERIFY_HORIZON = 100_000n;
// Results of recent computations. A pool share is computed when a template is built and again when its block is executed,
// and during sync every block and share is computed ahead in threads; the execution then only picks the result up.
const MEMO_MAX = 8192;
const WORKER_ASSET = 'pow-worker.cjs';

/** Threads for a node with its own data: all cores but one, at most four. A computer with one or two cores keeps it on the main thread. */
export const defaultPowThreads = () => Math.max(0, Math.min(4, availableParallelism() - 1));

function createWorker() {
  const sea = process.getBuiltinModule?.('node:sea');
  if (sea?.isSea()) return new Worker(sea.getAsset(WORKER_ASSET, 'utf8'), { eval: true });
  const here = typeof __dirname === 'string' ? __dirname : dirname(fileURLToPath(import.meta.url));
  const bundled = join(here, WORKER_ASSET);
  if (existsSync(bundled)) return new Worker(bundled);
  return new Worker(new URL('./pow-worker.js', import.meta.url));
}

/**
 * Ethash light verification on several cores. The epoch cache is shared with the threads (SharedArrayBuffer), not copied
 * for every question. A thread that fails is dropped and its questions fail, so the caller computes them on the main thread.
 */
class PowThreads {
  constructor(size, log = () => {}) {
    this.log = log;
    this.shared = new Map();    // epoch -> SharedArrayBuffer
    this.pending = new Map();   // id -> { resolve, reject, slot }
    this.nextId = 1;
    this.slots = [];
    for (let i = 0; i < size; i++) {
      try {
        const worker = createWorker();
        worker.unref();
        const slot = { worker, epochs: new Set(), busy: 0 };
        worker.on('message', (m) => this._answer(m));
        worker.on('error', (e) => this._drop(slot, e));
        worker.on('exit', () => this._drop(slot, new Error('the thread ended')));
        this.slots.push(slot);
      } catch (e) {
        log(`Ethash threads: ${e.message}`);
        break;
      }
    }
  }

  get size() { return this.slots.length; }

  _sharedCache(epoch, cache) {
    let sab = this.shared.get(epoch);
    if (!sab) {
      sab = new SharedArrayBuffer(cache.length);
      new Uint8Array(sab).set(cache);
      this.shared.set(epoch, sab);
      for (const e of this.shared.keys()) if (e < epoch - 2) this.shared.delete(e);
    }
    return sab;
  }

  run(epoch, cache, fullSize, sealHash, nonce) {
    if (!this.slots.length) return Promise.reject(new Error('no Ethash threads'));
    const slot = this.slots.reduce((a, b) => (b.busy < a.busy ? b : a));
    if (!slot.epochs.has(epoch)) {
      slot.worker.postMessage({ epoch, cache: this._sharedCache(epoch, cache) });
      slot.epochs.add(epoch);
    }
    const id = this.nextId++;
    slot.busy += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, slot });
      slot.worker.postMessage({ id, epoch, fullSize, sealHash, nonce });
    });
  }

  _answer(m) {
    const job = this.pending.get(m.id);
    if (!job) return;
    this.pending.delete(m.id);
    job.slot.busy -= 1;
    if (m.error) job.reject(new Error(m.error));
    else job.resolve({ mixDigest: new Uint8Array(m.mixDigest), result: new Uint8Array(m.result) });
  }

  _drop(slot, error) {
    if (!this.slots.includes(slot)) return;
    this.slots = this.slots.filter((s) => s !== slot);
    if (!this.stopped) this.log(`Ethash thread: ${error?.message ?? error}`);
    for (const [id, job] of this.pending) {
      if (job.slot !== slot) continue;
      this.pending.delete(id);
      job.reject(error);
    }
  }

  stop() {
    this.stopped = true;
    const slots = this.slots;
    this.slots = [];
    for (const [, job] of this.pending) job.reject(new Error('stopped'));
    this.pending.clear();
    return Promise.all(slots.map((s) => s.worker.terminate().catch(() => {})));
  }
}

export class Pow {
  /**
   * @param {string|null} dir folder for the epoch caches
   * @param {{threads?: number, log?: (m: string) => void}} [o] threads: Ethash threads for computing ahead (0 = main thread only)
   */
  constructor(dir, { threads = 0, log } = {}) {
    this.dir = dir;
    this.caches = new Map();  // epocha -> Promise<Uint8Array>
    this.maxNumber = null;    // highest height verify allows; set by the chain according to the tip
    this.memo = new Map();    // epoch:sealHash:nonce -> Promise<{mixDigest, result}>
    this.threads = threads > 0 ? new PowThreads(threads, log) : null;
    if (dir) mkdirSync(dir, { recursive: true });
  }

  stop() {
    const t = this.threads;
    this.threads = null;
    return t?.stop();
  }

  cache(epoch) {
    let c = this.caches.get(epoch);
    if (!c) {
      c = this._load(epoch);
      this.caches.set(epoch, c);
      // A failure must not stay in memory, otherwise the node would reject all blocks until restart.
      c.catch(() => this.caches.delete(epoch));
      // Only the newest epochs are kept in memory.
      if (this.caches.size > 3) this.caches.delete(Math.min(...this.caches.keys()));
    }
    return c;
  }

  async _load(epoch) {
    const size = cacheSize(epoch);
    const file = this.dir ? join(this.dir, `cache-${epoch}.bin`) : null;
    if (file && existsSync(file)) {
      // A checksum is at the end of the file. A corrupted file would lead to rejecting valid blocks.
      const b = readFileSync(file);
      if (b.length === size + SUM_BYTES) {
        const body = new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + size));
        if (equal(keccak(body), b.subarray(size))) return body;
      }
    }
    const c = await generateCache(size, seedHash(epoch));
    if (file) {
      try {
        writeFileSync(file + '.tmp', Buffer.concat([c, keccak(c)]));
        renameSync(file + '.tmp', file);
      } catch { /* a full disk does not matter; the cache is computed again next time */ }
    }
    return c;
  }

  /** Sets the height cap for verify according to the chain tip. */
  setHorizon(headNumber) {
    this.maxNumber = BigInt(headNumber) + VERIFY_HORIZON;
  }

  /** Called with every new tip. The computation runs in the background in pieces and does not slow block verification. */
  prepareFor(number) {
    this.setHorizon(number);
    const epoch = epochOf(number);
    if (epochOf(BigInt(number) + BigInt(PREPARE_AHEAD)) === epoch || this.caches.has(epoch + 1)) return;
    this.cache(epoch + 1).catch(() => {});
  }

  /** Cheap check without the cache. */
  quickCheck(header) {
    const r = bytesToBigInt(quickResult(header.sealHash(), header.nonce, header.mixHash));
    return r <= targetForDifficulty(header.difficulty);
  }

  /** The same result as hashimotoLight; remembered, and computed in a thread when there are any. */
  compute(sealHash, nonce, number) {
    const epoch = epochOf(number);
    const key = `${epoch}:${Buffer.from(sealHash).toString('hex')}:${Buffer.from(nonce).toString('hex')}`;
    const hit = this.memo.get(key);
    if (hit) return hit;
    const p = this._compute(epoch, sealHash, nonce);
    this.memo.set(key, p);
    if (this.memo.size > MEMO_MAX) this.memo.delete(this.memo.keys().next().value);
    p.catch(() => this.memo.delete(key));
    return p;
  }

  async _compute(epoch, sealHash, nonce) {
    const cache = await this.cache(epoch);
    const fullSize = datasetSize(epoch);
    if (this.threads?.size) {
      try {
        return await this.threads.run(epoch, cache, fullSize, Uint8Array.from(sealHash), Uint8Array.from(nonce));
      } catch { /* the thread failed: compute here, the result is the same */ }
    }
    return hashimotoLight(cache, fullSize, sealHash, nonce);
  }

  /**
   * Starts computing the given proofs in the threads, so that block verification and the pool precompile then find them ready.
   * Without threads it does nothing: on the main thread it would only move the same work earlier.
   * @param {{sealHash: Uint8Array, nonce: Uint8Array, number: bigint}[]} jobs
   */
  prefetch(jobs) {
    if (!this.threads?.size) return;
    for (const { sealHash, nonce, number } of jobs) {
      if (number < 0n || (this.maxNumber !== null && number > this.maxNumber)) continue;
      this.compute(sealHash, nonce, number).catch(() => {});
    }
  }

  async verify(header) {
    if (this.maxNumber !== null && header.number > this.maxNumber) return false;
    if (!this.quickCheck(header)) return false;
    const { mixDigest, result } = await this.compute(header.sealHash(), header.nonce, header.number);
    return equal(mixDigest, header.mixHash) && bytesToBigInt(result) <= targetForDifficulty(header.difficulty);
  }
}

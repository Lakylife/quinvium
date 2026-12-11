// getwork-style work for miners: the node does not mine itself, it only hands out templates and verifies results.
// The payout goes to the address the miner specifies. No account on the node is needed; any node can be used for mining.
import { EventEmitter } from 'node:events';
import { Block, Header } from '../core/types.js';
import { seedHash, epochOf, targetForDifficulty, quickResult, bytesToBigInt } from '../crypto/ethash.js';
import { Bucket } from '../p2p/peer.js';
import { equal, toHex } from '../util/bytes.js';
import { L } from '../lang.js';

const REBUILD_MS = 2000;
const MAX_TEMPLATE_AGE_MS = 15_000;  // the time in a block should match reality; LWMA computes difficulty from it
const MAX_TEMPLATES = 512;
const BUILD_RATE = [2, 32];          // builds with transactions per second and the allowed burst; above the limit a template without transactions
const FREE_BUILDS_PER_HEAD = 4;      // an attacker cannot produce a new block for free, so the first build after it does not count against the limit
const MAX_HASHRATES = 4096;

export class WorkError extends Error {}

const nonceLength = (h) => h.nonce.length !== 8 || h.mixHash.length !== 32;

export class WorkManager extends EventEmitter {
  constructor({ chain, mempool, network, extra = 'Quinvium', proofs = null, log = () => {} }) {
    super();
    this.setMaxListeners(1000);
    Object.assign(this, { chain, mempool, network, extra, proofs, log });
    this.proofTargets = new Map();   // sealHash -> proof difficulty, for work handed out with { proofs: true }
    this.templates = new Map();   // sealHash -> Block
    this.current = new Map();     // adresa -> { block, builtAt, headHash, pool }
    this.seeds = new Map();
    this.hashrates = new Map();
    this.building = new Map();
    this.buildBudget = new Bucket(...BUILD_RATE);
    this.freeBuilds = FREE_BUILDS_PER_HEAD;
    this._onHead = () => {
      this.current.clear();
      this.freeBuilds = FREE_BUILDS_PER_HEAD;
      this.emit('new-head');
    };
    chain.on('head', this._onHead);
  }

  stop() { this.chain.off('head', this._onHead); }

  _seed(number) {
    const epoch = epochOf(number);
    let s = this.seeds.get(epoch);
    if (!s) { s = seedHash(epoch); this.seeds.set(epoch, s); }
    return s;
  }

  async _build(miner) {
    const key = toHex(miner);
    const running = this.building.get(key);
    if (running) return running;
    const p = (async () => {
      // Executing transactions costs CPU and anyone chooses the payout address. Without a limit it would be enough
      // send requests with random addresses and the node would manage nothing else.
      const allowed = this.freeBuilds > 0 || this.buildBudget.take();
      this.freeBuilds -= 1;
      const block = await this.chain.buildTemplate({
        miner, txs: allowed ? this.mempool.pending() : [], extra: this.extra,
        onSkip: (tx, e) => this.log(`${L('Transakce přeskočena', 'Transaction skipped')}: ${e.message}`),
      });
      const seal = toHex(block.header.sealHash());
      this.templates.set(seal, block);
      if (this.templates.size > MAX_TEMPLATES) this.templates.delete(this.templates.keys().next().value);
      this.current.set(key, { block, builtAt: Date.now(), headHash: this.chain.head.hash(), pool: this.mempool.size });
      return block;
    })();
    this.building.set(key, p);
    try {
      return await p;
    } finally {
      this.building.delete(key);
    }
  }

  /**
   * Returns work for the given payout address. The template is refreshed on a new block or a queue change.
   * With `proofs` the target is easier: solutions under it that are not a block become hashrate proofs (mining/hash-proofs.js),
   * so the miner's hashrate is visible to the network before it mines a block. The block target stays in `difficulty`.
   */
  async getWork(miner, { proofs = false } = {}) {
    if (this.network?.behind) throw new WorkError('the node is syncing');
    const c = this.current.get(toHex(miner));
    const age = c ? Date.now() - c.builtAt : Infinity;
    const fresh = c && equal(c.headHash, this.chain.head.hash())
      && age < MAX_TEMPLATE_AGE_MS && (c.pool === this.mempool.size || age < REBUILD_MS);
    const block = fresh ? c.block : await this._build(miner);
    const h = block.header;
    let target = targetForDifficulty(h.difficulty);
    if (proofs && this.proofs) {
      const d = this.proofs.difficultyFor(miner, h.difficulty);
      this.proofTargets.set(toHex(h.sealHash()), d);
      if (this.proofTargets.size > MAX_TEMPLATES) this.proofTargets.delete(this.proofTargets.keys().next().value);
      target = targetForDifficulty(d);
    }
    return { sealHash: h.sealHash(), seedHash: this._seed(h.number), number: h.number, difficulty: h.difficulty, target };
  }

  /**
   * Accepts a result from the miner.
   * @returns {Promise<{accepted: boolean, reason?: string, hash?: Uint8Array, number?: bigint}>}
   */
  async submit(nonce, sealHash, mixDigest) {
    const tpl = this.templates.get(toHex(sealHash));
    if (!tpl) return { accepted: false, reason: 'unknown or stale work' };
    const fields = Object.fromEntries(Object.entries(tpl.header).filter(([k]) => !k.startsWith('_')));
    const block = new Block(new Header({ ...fields, nonce, mixHash: mixDigest }), tpl.txs);
    if (!this.chain.pow.quickCheck(block.header)) {
      const credit = this.proofTargets.get(toHex(sealHash));
      if (credit) return this._proof(block.header, credit);
      return { accepted: false, reason: 'result does not meet the difficulty' };
    }
    try {
      const r = await this.chain.insertBlock(block);
      if (r.status === 'added' || r.status === 'reorg') {
        this.log(`${L('Vytěžen blok', 'Mined block')} #${block.header.number} ${toHex(r.hash).slice(0, 18)}`);
        return { accepted: true, hash: r.hash, number: block.header.number };
      }
      // A valid block that lost to a concurrent block brings no reward.
      return { accepted: r.status === 'side', stale: true, reason: r.status, hash: r.hash, number: block.header.number };
    } catch (e) {
      return { accepted: false, reason: e.message };
    }
  }

  /** A solution under the proof target but not a block: checked here once, kept and passed on to peers. */
  async _proof(header, credit) {
    if (nonceLength(header) || bytesToBigInt(quickResult(header.sealHash(), header.nonce, header.mixHash)) > targetForDifficulty(credit)) {
      return { accepted: false, reason: 'result does not meet the difficulty' };
    }
    const { mixDigest, result } = await this.chain.pow.compute(header.sealHash(), header.nonce, header.number);
    if (!equal(mixDigest, header.mixHash) || bytesToBigInt(result) > targetForDifficulty(credit)) return { accepted: false, reason: 'invalid work' };
    if (await this.proofs.add(header, credit, { local: true })) this.emit('proof', header, credit);
    return { accepted: false, proof: true, reason: 'hashrate proof, not a block' };
  }

  reportHashrate(id, rate) {
    if (this.hashrates.size >= MAX_HASHRATES && !this.hashrates.has(id)) this.hashrate();
    if (this.hashrates.size < MAX_HASHRATES || this.hashrates.has(id)) this.hashrates.set(id, { rate: BigInt(rate), at: Date.now() });
  }

  /** Sum of hashrate reported by miners over the last 2 minutes. */
  hashrate() {
    let total = 0n;
    for (const [id, v] of this.hashrates) {
      if (Date.now() - v.at > 120_000) this.hashrates.delete(id);
      else total += v.rate;
    }
    return total;
  }
}

// Which Ethash computations a block will need: its own proof of work and the pool shares that its transactions hand to the
// proof-of-work precompile (core/precompiles.js). Only a hint for computing ahead in threads (Pow.prefetch): the execution
// itself decides everything, so data that only looks like a share costs nothing but one computation.
import { epochOf } from '../crypto/ethash.js';
import { Header } from './types.js';

const MAX_SHARES_PER_TX = 64;
// A pool submits at most a few dozen shares per block (mining/pool.js). More is not computed ahead, so a block stuffed with
// data that only looks like shares cannot make the threads work for nothing.
const MAX_SHARES_PER_BLOCK = 64;
const MAX_HEADER_BYTES = 2048;   // the precompile's input limit

/** A 32-byte ABI word as a small number, or -1 when it does not fit. */
function word(data, at) {
  if (at < 0 || at + 32 > data.length) return -1;
  for (let i = at; i < at + 24; i++) if (data[i] !== 0) return -1;
  let n = 0;
  for (let i = at + 24; i < at + 32; i++) n = n * 256 + data[i];
  return Number.isSafeInteger(n) ? n : -1;
}

/** Headers in call data shaped as `f(bytes[])`, the way the pool server submits shares (mining/pool.js encodeBytesArray). */
export function sharesIn(data) {
  if (!data || data.length < 4 + 96) return [];
  const body = data.subarray(4);
  if (word(body, 0) !== 32) return [];
  const count = word(body, 32);
  if (count < 1 || count > MAX_SHARES_PER_TX) return [];
  const base = 64;
  const out = [];
  for (let i = 0; i < count; i++) {
    const rel = word(body, base + 32 * i);
    if (rel < 0) break;
    const start = base + rel;
    const len = word(body, start);
    if (len < 1 || len > MAX_HEADER_BYTES || start + 32 + len > body.length) break;
    try {
      out.push(Header.decode(body.subarray(start + 32, start + 32 + len)));
    } catch { /* not a header */ }
  }
  return out;
}

/** The computations for one block, limited the same way as the precompile (current or previous epoch, not above the block). */
export function powJobs(block) {
  const h = block.header;
  const jobs = [{ sealHash: h.sealHash(), nonce: h.nonce, number: h.number }];
  const epoch = epochOf(h.number);
  for (const tx of block.txs) {
    if (jobs.length > MAX_SHARES_PER_BLOCK) break;
    for (const s of sharesIn(tx.data)) {
      if (jobs.length > MAX_SHARES_PER_BLOCK) break;
      if (s.number < 1n || s.number > h.number || epochOf(s.number) + 1 < epoch) continue;
      jobs.push({ sealHash: s.sealHash(), nonce: s.nonce, number: s.number });
    }
  }
  return jobs;
}

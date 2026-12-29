import { powJobs } from '../core/pow-jobs.js';

// Each refill targets three jobs per worker. Already dispatched jobs (including
// live pool work) reduce that budget. Jobs waiting for epoch cache preparation
// may not be visible yet. Execution still verifies all proofs.
const JOBS_PER_WORKER = 3;

export function prefetchBlocks(pow, blocks, bounded = false) {
  // Avoid parsing transactions for speculative jobs when running inline.
  if (!pow.threads?.size || !pow.prefetch) return blocks;
  if (bounded) return refill(pow, blocks);
  pow.prefetch(blocks.flatMap(powJobs));
  return blocks;
}

function* refill(pow, blocks) {
  let next = 0;
  let jobs;
  let offset = 0;
  for (let index = 0; index < blocks.length; index++) {
    const threads = pow.threads;
    const window = JOBS_PER_WORKER * (threads?.size ?? 0);
    if (!window) {
      yield* blocks.slice(index);
      return;
    }
    // A block might have executed before all its share hints fit. Never enqueue
    // old hints. Only parse a future block once, even across several refills.
    if (next < index) {
      next = index;
      jobs = undefined;
    }
    let room = window - threads.pending.size;
    const end = Math.min(blocks.length, index + window);
    while (room > 0 && next < end) {
      if (!jobs) {
        jobs = powJobs(blocks[next]);
        offset = 0;
      }
      const take = Math.min(room, jobs.length - offset);
      pow.prefetch(jobs.slice(offset, offset + take));
      room -= take;
      offset += take;
      if (offset === jobs.length) {
        next++;
        jobs = undefined;
      }
    }
    yield blocks[index];
  }
}

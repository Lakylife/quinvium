// Difficulty (LWMA) on random histories: rules that must hold for any block times and difficulties, not only for the
// series picked by hand in chain.test.js. A run is determined by a seed, so a failure can be reproduced through
// AETHER_FUZZ_SEED; AETHER_FUZZ_STEPS sets how many histories are tried (short in normal tests, long in the nightly run).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextDifficulty } from '../src/core/difficulty.js';
import { CONSENSUS as C, NETWORKS } from '../src/params.js';

const SEED = Number(process.env.AETHER_FUZZ_SEED ?? Date.now() % 1_000_000);
const ROUNDS = Number(process.env.AETHER_FUZZ_STEPS ?? 120) * 5;
const T = BigInt(C.targetBlockTime);
const N = C.lwmaWindow;

/** Mulberry32: a short seeded generator; the same seed gives the same histories. */
function random(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n) };
}

test.after(() => { console.log(`difficulty: seed ${SEED}, histories ${ROUNDS}`); });

/** A chain of headers from block 0; `solve(i)` is the time of block i in seconds (may be negative), `diff(i)` its difficulty. */
function history(length, solve, diff) {
  const list = [];
  let time = 1_700_000_000n;
  for (let i = 0; i <= length; i++) {
    if (i) time += BigInt(solve(i));
    list.push({ number: BigInt(i), timestamp: time, difficulty: diff(i), parentHash: i ? `h${i - 1}` : null, id: `h${i}` });
  }
  const by = new Map(list.map((h) => [h.id, h]));
  return { list, head: list[length], headerOf: (id) => by.get(id) };
}

/** Random block times of every kind: normal, very fast, stalled, going back in time, or in bursts. */
function randomSolve(rng) {
  const style = rng.int(5);
  return (i) => {
    if (style === 0) return 1 + rng.int(60);
    if (style === 1) return rng.int(3);
    if (style === 2) return rng.int(10) === 0 ? 3600 * (1 + rng.int(24)) : 15;
    if (style === 3) return rng.int(120) - 40;
    return i % 10 < 5 ? 1 : 120;
  };
}

function randomDiff(rng, net) {
  const base = net.minDifficulty * BigInt(1 + rng.int(100_000));
  return () => base * BigInt(50 + rng.int(100)) / 100n;
}

/** Sum of the difficulties of the window the parent closes (the blocks LWMA weighs) and its length. */
function windowSum(h) {
  const n = Math.min(Number(h.head.number), N);
  let sum = 0n;
  for (let i = h.list.length - n; i < h.list.length; i++) sum += h.list[i].difficulty;
  return { sum, n };
}

test('difficulty never falls below the minimum and stays within fixed bounds of the window average', () => {
  const rng = random(SEED);
  for (const net of [NETWORKS.mainnet, NETWORKS.testnet]) {
    for (let r = 0; r < ROUNDS; r++) {
      const length = C.lwmaMinSamples + rng.int(N * 2);
      const h = history(length, randomSolve(rng), randomDiff(rng, net));
      const next = nextDifficulty(h.head, h.headerOf, net);
      const at = `${net.name}, round ${r}, height ${length}`;
      assert.ok(next >= net.minDifficulty, `${at}: below the minimum`);
      const { sum, n } = windowSum(h);
      // The weighted block time lies between the floor n²T/20 (a burst of instant blocks) and every block capped at 40 T,
      // so difficulty can rise at most about 10× and fall at most about 40× against the window average in one block.
      const nn = BigInt(n);
      const floor = (nn * nn * T) / 20n;
      const slowest = T * BigInt(C.maxSolveTimeFactor) * nn * (nn + 1n) / 2n;
      const up = (sum * (nn + 1n) * T) / (2n * floor);
      const down = (sum * (nn + 1n) * T) / (2n * slowest);
      assert.ok(next <= up || next === net.minDifficulty, `${at}: ${next} rose above ${up}`);
      assert.ok(next >= down, `${at}: ${next} fell below ${down}`);
      assert.ok(up <= (sum / nn + 1n) * 11n * (nn + 1n) / nn, `${at}: the upper bound itself is more than about 11× the average`);
    }
  }
});

test('below the minimum number of samples the starting difficulty stays', () => {
  const rng = random(SEED + 1);
  const net = NETWORKS.mainnet;
  for (let length = 0; length < C.lwmaMinSamples; length++) {
    const h = history(length, randomSolve(rng), randomDiff(rng, net));
    assert.equal(nextDifficulty(h.head, h.headerOf, net), net.genesisDifficulty);
  }
});

test('blocks exactly on target time keep any constant difficulty', () => {
  const rng = random(SEED + 2);
  const net = NETWORKS.mainnet;
  for (let r = 0; r < ROUNDS; r++) {
    const d = net.minDifficulty * BigInt(1 + rng.int(1_000_000));
    const h = history(C.lwmaMinSamples + rng.int(N * 2), () => Number(T), () => d);
    assert.equal(nextDifficulty(h.head, h.headerOf, net), d);
  }
});

test('a slower block never raises difficulty and a faster one never lowers it', () => {
  const rng = random(SEED + 3);
  const net = NETWORKS.mainnet;
  for (let r = 0; r < ROUNDS; r++) {
    const length = N + rng.int(N);
    const solve = randomSolve(rng);
    const times = Array.from({ length: length + 1 }, (_, i) => solve(i));
    const diff = randomDiff(rng, net);
    const diffs = Array.from({ length: length + 1 }, (_, i) => diff(i));
    const base = history(length, (i) => times[i], (i) => diffs[i]);
    const before = nextDifficulty(base.head, base.headerOf, net);
    const pick = length - rng.int(N);
    const extra = 1 + rng.int(600);
    const slower = history(length, (i) => (i === pick ? times[i] + extra : times[i]), (i) => diffs[i]);
    const faster = history(length, (i) => (i === pick ? times[i] - extra : times[i]), (i) => diffs[i]);
    assert.ok(nextDifficulty(slower.head, slower.headerOf, net) <= before, `round ${r}: a slower block ${pick} raised difficulty`);
    assert.ok(nextDifficulty(faster.head, faster.headerOf, net) >= before, `round ${r}: a faster block ${pick} lowered difficulty`);
  }
});

test('blocks older than the window have no effect', () => {
  const rng = random(SEED + 4);
  const net = NETWORKS.mainnet;
  for (let r = 0; r < ROUNDS; r++) {
    const length = N + 1 + rng.int(N);
    const solve = randomSolve(rng);
    const times = Array.from({ length: length + 1 }, (_, i) => solve(i));
    const diff = randomDiff(rng, net);
    const diffs = Array.from({ length: length + 1 }, (_, i) => diff(i));
    const old = length - N - 1;   // the first block the window does not read
    const a = history(length, (i) => times[i], (i) => diffs[i]);
    const b = history(length, (i) => times[i], (i) => (i <= old ? diffs[i] * 7n : diffs[i]));
    assert.equal(nextDifficulty(a.head, a.headerOf, net), nextDifficulty(b.head, b.headerOf, net), `round ${r}`);
  }
});

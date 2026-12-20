// Pool version 3 (packages/contracts/src/AetherPool3.sol): the pool server keeps a round's shares and commits one Merkle
// root over them instead of sending each share. This file builds that tree, the proofs of the sampled shares and the ABI of
// the two calls. The layout must match the contract exactly:
//   leaf = keccak(abi.encode(bytes32 shareHash, address miner, uint256 credit, uint256 workBefore))
//   leaves sorted by (miner, shareHash), workBefore = the work of all leaves before it
//   a binary tree padded with zero leaves to a power of two, node = keccak(abi.encode(left, right))
//   minersHash = keccak(abi.encode(address[] miners, uint256[] works)), miners ascending
//   sample point j = uint256(keccak(abi.encode(seed, round, j))) % total
import { keccak, toHex } from '../util/bytes.js';

export const SAMPLES = 20;
const ZERO = new Uint8Array(32);
const utf8 = new TextEncoder();

export const selector = (signature) => keccak(utf8.encode(signature)).subarray(0, 4);
export const COMMIT_ROUND = selector('commitRound(uint256,bytes32,uint256,uint256,bytes32)');
export const PROVE_ROUND = selector('proveRound(uint256,address[],uint256[],(bytes,uint256,uint256,bytes32[],uint256,bytes32,address,uint256,uint256,bytes32[])[])');

export function word(value) {
  const out = new Uint8Array(32);
  let v = BigInt(value);
  for (let i = 31; i >= 0 && v > 0n; i -= 1) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

const addressWord = (bytes) => {
  const out = new Uint8Array(32);
  out.set(bytes, 12);
  return out;
};

const concat = (parts) => Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
const bigOf = (bytes) => BigInt(toHex(bytes) === '0x' ? 0 : toHex(bytes));

/** Byte order of addresses and hashes, the same as comparing them as numbers in Solidity. */
export function compareBytes(a, b) {
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

export const leafHash = ({ hash, miner, credit, workBefore }) => keccak(concat([hash, addressWord(miner), word(credit), word(workBefore)]));
const node = (left, right) => keccak(concat([left, right]));

/**
 * Minimal ABI encoding for the types of the two pool calls. A type is 'uint256' | 'address' | 'bytes32' | 'bytes',
 * an array [type] or a tuple { tuple: [types] }.
 */
const isDynamic = (type) => type === 'bytes' || Array.isArray(type) || (type.tuple && type.tuple.some(isDynamic));

function encodeValue(type, value) {
  if (type === 'uint256') return word(value);
  if (type === 'address') return addressWord(value);
  if (type === 'bytes32') return value;
  if (type === 'bytes') {
    const padded = new Uint8Array(Math.ceil(value.length / 32) * 32);
    padded.set(value);
    return concat([word(value.length), padded]);
  }
  if (Array.isArray(type)) return concat([word(value.length), encodeTuple(value.map(() => type[0]), value)]);
  return encodeTuple(type.tuple, value);
}

export function encodeTuple(types, values) {
  const heads = [];
  const tails = [];
  let offset = types.length * 32;
  types.forEach((type, i) => {
    const encoded = encodeValue(type, values[i]);
    if (isDynamic(type)) {
      heads.push(word(offset));
      tails.push(encoded);
      offset += encoded.length;
    } else {
      heads.push(encoded);
    }
  });
  return concat([...heads, ...tails]);
}

export const minersHash = (miners, works) => keccak(encodeTuple([['address'], ['uint256']], [miners, works]));

/** The points the samples must cover, from the hash of the seed block. */
export function samplePoints(seed, round, total) {
  const points = [];
  for (let j = 0; j < SAMPLES; j += 1) points.push(bigOf(keccak(concat([seed, word(round), word(j)]))) % BigInt(total));
  return points;
}

/**
 * The tree of one round.
 * @param {{ hash: Uint8Array, miner: Uint8Array, credit: bigint, header: Uint8Array }[]} shares
 */
export function buildRound(shares) {
  const unique = new Map();
  for (const s of shares) unique.set(toHex(s.hash), s);
  const sorted = [...unique.values()].sort((a, b) => compareBytes(a.miner, b.miner) || compareBytes(a.hash, b.hash));
  if (!sorted.length) throw new Error('a round without shares has nothing to commit');
  const leaves = [];
  const miners = [];
  const works = [];
  let total = 0n;
  for (const s of sorted) {
    const leaf = { ...s, credit: BigInt(s.credit), workBefore: total };
    leaf.leaf = leafHash(leaf);
    leaves.push(leaf);
    total += leaf.credit;
    const last = miners.length - 1;
    if (last >= 0 && compareBytes(miners[last], s.miner) === 0) works[last] += leaf.credit;
    else {
      miners.push(s.miner);
      works.push(leaf.credit);
    }
  }
  let width = 1;
  while (width < leaves.length) width *= 2;
  const levels = [Array.from({ length: width }, (_, i) => leaves[i]?.leaf ?? ZERO)];
  while (levels.at(-1).length > 1) {
    const below = levels.at(-1);
    const level = [];
    for (let i = 0; i < below.length; i += 2) level.push(node(below[i], below[i + 1]));
    levels.push(level);
  }
  const proof = (index) => levels.slice(0, -1).map((level, d) => level[(index >> d) ^ 1]);
  const minerIndex = new Map(miners.map((m, i) => [toHex(m), i]));

  /** The leaf whose work covers a point: workBefore <= point < workBefore + credit. */
  const leafAt = (point) => {
    let lo = 0;
    let hi = leaves.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (leaves[mid].workBefore <= point) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  /** One sample as the contract's Sample struct, in ABI order. */
  const sample = (point) => {
    const i = leafAt(BigInt(point));
    const l = leaves[i];
    const next = leaves[i + 1];
    return [
      l.header, BigInt(i), l.workBefore, proof(i), BigInt(minerIndex.get(toHex(l.miner))),
      next?.hash ?? ZERO, next?.miner ?? new Uint8Array(20), next?.credit ?? 0n, next?.workBefore ?? 0n, next ? proof(i + 1) : [],
    ];
  };

  return {
    leaves, miners, works, total, count: leaves.length, root: levels.at(-1)[0], minersHash: minersHash(miners, works), proof, sample,
  };
}

const SAMPLE_TYPE = { tuple: ['bytes', 'uint256', 'uint256', ['bytes32'], 'uint256', 'bytes32', 'address', 'uint256', 'uint256', ['bytes32']] };

export const encodeCommit = (round, tree) => concat([
  COMMIT_ROUND, encodeTuple(['uint256', 'bytes32', 'uint256', 'uint256', 'bytes32'], [round, tree.root, tree.count, tree.total, tree.minersHash]),
]);

export const encodeProve = (round, tree, points) => concat([
  PROVE_ROUND,
  encodeTuple(['uint256', ['address'], ['uint256'], [SAMPLE_TYPE]], [round, tree.miners, tree.works, points.map((p) => tree.sample(p))]),
]);

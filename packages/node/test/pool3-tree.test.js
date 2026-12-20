// The tree and ABI of pool version 3 must match the contract byte for byte; ethers is the reference encoder here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ethers } from 'ethers';
import { buildRound, encodeCommit, encodeProve, leafHash, minersHash, samplePoints, SAMPLES } from '../src/mining/pool3-tree.js';

const artifacts = JSON.parse(readFileSync(new URL('../../contracts/dist/artifacts.json', import.meta.url)));
const pool = new ethers.Interface(artifacts.AetherPool3.abi);
const coder = ethers.AbiCoder.defaultAbiCoder();
const bytes = (hex) => ethers.getBytes(hex);
const rand = (n) => ethers.getBytes(ethers.randomBytes(n));

function shares(count, miners) {
  return Array.from({ length: count }, (_, i) => ({ hash: rand(32), miner: miners[i % miners.length], credit: BigInt(1 + (i * 7) % 13), header: rand(500 + i) }));
}

test('leaves, the miners hash and the sample points are the ABI encoding the contract hashes', () => {
  const s = { hash: rand(32), miner: rand(20), credit: 12345n, workBefore: 99n };
  assert.equal(ethers.hexlify(leafHash(s)), ethers.keccak256(coder.encode(['bytes32', 'address', 'uint256', 'uint256'], [s.hash, ethers.hexlify(s.miner), s.credit, s.workBefore])));
  const miners = [rand(20), rand(20)];
  assert.equal(ethers.hexlify(minersHash(miners, [5n, 7n])), ethers.keccak256(coder.encode(['address[]', 'uint256[]'], [miners.map((m) => ethers.hexlify(m)), [5n, 7n]])));
  const seed = rand(32);
  const points = samplePoints(seed, 42n, 1000n);
  assert.equal(points.length, SAMPLES);
  points.forEach((p, j) => assert.equal(p, BigInt(ethers.keccak256(coder.encode(['bytes32', 'uint256', 'uint256'], [seed, 42n, j]))) % 1000n));
});

test('the tree sorts by miner and hash, gives every miner one range of work and proves every leaf', () => {
  const miners = [rand(20), rand(20), rand(20)];
  for (const count of [1, 2, 3, 5, 8, 33]) {
    const list = shares(count, miners);
    const tree = buildRound([...list, list[0]]);
    assert.equal(tree.count, count);
    assert.equal(tree.total, list.reduce((s, x) => s + x.credit, 0n));
    assert.equal(tree.works.reduce((s, x) => s + x, 0n), tree.total);
    for (let i = 1; i < tree.miners.length; i++) assert.ok(Buffer.compare(tree.miners[i - 1], tree.miners[i]) < 0);
    tree.leaves.forEach((l, i) => {
      // The same walk as the contract's _root.
      let node = l.leaf;
      tree.proof(i).forEach((sibling, d) => {
        node = bytes(ethers.keccak256(((i >> d) & 1) === 0 ? ethers.concat([node, sibling]) : ethers.concat([sibling, node])));
      });
      assert.equal(ethers.hexlify(node), ethers.hexlify(tree.root), `leaf ${i} of ${count}`);
      if (i) assert.equal(l.workBefore, tree.leaves[i - 1].workBefore + tree.leaves[i - 1].credit);
    });
    // Every point lands in the leaf whose work covers it.
    for (const point of [0n, tree.total - 1n, tree.total / 2n]) {
      const [, index, workBefore] = tree.sample(point);
      assert.ok(workBefore <= point && point < workBefore + tree.leaves[Number(index)].credit);
    }
  }
});

test('the commit and the proof are encoded as ethers encodes the contract calls', () => {
  const tree = buildRound(shares(6, [rand(20), rand(20)]));
  const points = samplePoints(rand(32), 7n, tree.total);
  assert.equal(ethers.hexlify(encodeCommit(7n, tree)), pool.encodeFunctionData('commitRound', [7n, tree.root, tree.count, tree.total, tree.minersHash]));
  const hex = (v) => (v instanceof Uint8Array ? ethers.hexlify(v) : Array.isArray(v) ? v.map(hex) : v);
  const samples = points.map((p) => hex(tree.sample(p)));
  assert.equal(ethers.hexlify(encodeProve(7n, tree, points)), pool.encodeFunctionData('proveRound', [7n, tree.miners.map(hex), tree.works, samples]));
});

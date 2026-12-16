// networks/*.json is the machine-readable description of each network for wallets, exchanges and other clients. A client built
// only from it must reach the same rules as this node, so the facts it shares with params.js are checked here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSENSUS as C, NETWORKS } from '../src/params.js';
import { DEEP_REORG_WORK_RATIO } from '../src/core/chain.js';

const manifest = (name) => JSON.parse(readFileSync(new URL(`../../../networks/${name}.json`, import.meta.url), 'utf8'));

for (const name of ['mainnet', 'testnet']) {
  test(`networks/${name}.json matches the node: chain ID, ports, forks, checkpoints and finality`, () => {
    const m = manifest(name);
    const n = NETWORKS[name];
    assert.equal(BigInt(m.chainId), n.chainId);
    assert.equal(m.genesis.timestamp, Number(n.genesisTimestamp));
    assert.equal(BigInt(m.genesis.difficulty), n.genesisDifficulty);
    assert.equal(BigInt(m.consensus.minimumDifficulty), n.minDifficulty);
    assert.equal(m.consensus.maxReorgDepth, C.maxReorgDepth);
    assert.deepEqual(m.ports, n.ports);
    assert.deepEqual(m.forks, (n.forks ?? []).map((f) => ({ name: f.name, block: Number(f.block) })));
    // Checkpoints: the node refuses any other block at that height and any rewrite below it. A second client needs the same list.
    assert.deepEqual(m.checkpoints, (n.checkpoints ?? []).map((c) => ({ number: Number(c.number), hash: c.hash })));
    if (m.finality) {
      assert.equal(m.finality.finalizedTagDepth, C.maxReorgDepth);
      assert.equal(m.finality.safeTagDepth, 32);
      assert.equal(BigInt(m.finality.deepReorgWorkRatio), DEEP_REORG_WORK_RATIO);
    }
  });
}

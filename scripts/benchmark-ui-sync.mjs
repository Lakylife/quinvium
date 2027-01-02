// node scripts/benchmark-ui-sync.mjs --blocks 32
// Replay dev blocks into temporary SQLite. Time only synchronous RPC handlers
// between imports, excluding HTTP, request queueing, rendering and assertions.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Address } from '@ethereumjs/util';
import { Block } from '../packages/node/src/core/types.js';
import { WEI } from '../packages/node/src/params.js';
import { createMethods } from '../packages/node/src/rpc/methods.js';
import { toHex } from '../packages/node/src/util/bytes.js';
import { mine, newChain, transfer, wallet } from '../packages/node/test/helpers/chain.js';

const pageSize = 20;

function summary(times) {
  const sorted = times.toSorted((a, b) => a - b);
  const percentile = q => sorted[Math.ceil(sorted.length * q) - 1];
  return {
    calls: times.length, meanMs: times.reduce((a, b) => a + b, 0) / times.length,
    p50Ms: percentile(0.5), p95Ms: percentile(0.95), maxMs: sorted.at(-1),
  };
}

function measureReads(chain) {
  const { methods } = createMethods({ chain, mempool: chain.mempool });
  const readings = new Map();
  const cycleMs = [];
  let active;
  const original = chain.store.blockGet;
  chain.store.blockGet = function (...args) {
    if (active) active.blockGets++;
    return original.apply(this, args);
  };
  function read(name, params) {
    if (!readings.has(name)) readings.set(name, { times: [], blockGets: 0 });
    active = readings.get(name);
    try {
      const start = performance.now();
      const result = methods[name](params);
      active.times.push(performance.now() - start);
      return result;
    } finally { active = null; }
  }
  return {
    cycle() {
      const start = performance.now();
      const stats = read('aether_stats', []);
      const blocks = read('aether_recentBlocks', [pageSize]);
      const txs = read('aether_recentTxs', [pageSize]);
      cycleMs.push(performance.now() - start);
      return { stats, blocks, txs };
    },
    finish() {
      chain.store.blockGet = original;
      const results = [...readings].map(([name, { times, blockGets }]) => [name, { ...summary(times), blockGets }]);
      return { cycles: summary(cycleMs), methods: Object.fromEntries(results) };
    },
  };
}

function checkTip(chain, source) {
  assert.equal(chain.head.number, source.head.number);
  assert.equal(chain.headTd, source.headTd);
  assert.equal(toHex(chain.head.hash()), toHex(source.head.hash()));
  assert.equal(toHex(chain.head.stateRoot), toHex(source.head.stateRoot));
}

export async function benchmarkUiSync({ blocks = 32, temp = tmpdir() } = {}) {
  if (!Number.isInteger(blocks) || blocks < 1 || blocks > 128) throw RangeError('Expected 1 to 128 blocks');
  // Only short-lived test identities. No account files, seeds or network services.
  const sender = wallet();
  const recipient = new Address(wallet().address);
  const alloc = { [toHex(sender.address)]: { balance: 100n * WEI } };
  const source = await newChain({ alloc });
  let target, dataDir;
  try {
    const fixtures = [];
    for (let i = 0; i < blocks; i++) {
      // Two transactions per block expose repeated body reads on the same page.
      const txs = [0, 1].map(j => transfer(source, sender, recipient, 1n, BigInt(2 * i + j)));
      const { res, block } = await mine(source, { txs });
      assert.equal(res.status, 'added');
      assert.equal(block.txs.length, 2);
      fixtures.push(block);
    }
    dataDir = await mkdtemp(join(temp, 'quinvium-ui-sync-'));
    target = await newChain({ alloc, dataDir });
    target.setClock(source.now());
    const meter = measureReads(target);
    const recentHashes = [toHex(source.genesis.hash())];
    const recentTxs = [];
    for (const block of fixtures) {
      const decoded = Block.decode(block.encode(), target.commonAt);
      assert.equal((await target.insertBlock(decoded)).status, 'added');
      await target.mempool.settled();
      const { stats, blocks: rows, txs } = meter.cycle();
      recentHashes.unshift(toHex(block.hash()));
      for (const tx of block.txs) recentTxs.unshift(toHex(tx.hash()));
      assert.equal(stats.height, Number(block.header.number));
      assert.equal(stats.headHash, recentHashes[0]);
      assert.equal(stats.txCount, recentTxs.length);
      assert.deepEqual(rows.map(row => row.hash), recentHashes.slice(0, pageSize));
      assert.deepEqual(txs.map(tx => tx.hash), recentTxs.slice(0, pageSize));
    }
    const measurements = meter.finish();
    checkTip(target, source);
    await target.close();
    target = null;
    target = await newChain({ alloc, dataDir });
    checkTip(target, source);
    const state = await target.stateAt(target.head.stateRoot);
    assert.equal((await state.getAccountByBytes(sender.address)).nonce, BigInt(2 * blocks));
    assert.equal((await state.getAccountByBytes(recipient.bytes)).balance, BigInt(2 * blocks));
    return {
      scope: 'direct synchronous RPC handlers after each dev block on temporary SQLite, no HTTP or renderer',
      blocks, transfersPerBlock: 2, pageSize, ...measurements, verifiedAfterReopen: true,
    };
  } finally {
    try {
      await Promise.all([source.close(), target?.close()]);
    } finally {
      if (dataDir) await rm(dataDir, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { blocks: { type: 'string' } } });
  const blocks = values.blocks === undefined ? undefined : /^\d+$/.test(values.blocks) ? Number(values.blocks) : NaN;
  console.log(JSON.stringify(await benchmarkUiSync({ blocks }), null, 2));
}

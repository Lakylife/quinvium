// Count decoded bodies and receipt reads rather than relying on disk speed in CI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Address } from '@ethereumjs/util';
import { GWEI, WEI } from '../src/params.js';
import { nextBaseFee } from '../src/core/economics.js';
import { FEE_WINDOW, estimateFees } from '../src/core/fees.js';
import { createMethods } from '../src/rpc/methods.js';
import { effectivePrice, txToRpc } from '../src/rpc/format.js';
import { quantity, toHex } from '../src/util/bytes.js';
import { mine, newChain, transfer, wallet } from './helpers/chain.js';

async function fixture(t, sender = wallet()) {
  const chain = await newChain({ alloc: { [toHex(sender.address)]: { balance: 100n * WEI } } });
  t.after(() => chain.close());
  const recipient = new Address(wallet().address);
  const { methods } = createMethods({ chain, mempool: chain.mempool });
  let nonce = 0n;
  async function add(tips, step = 15) {
    const txs = tips.map(tip => transfer(chain, sender, recipient, 1n, nonce++, { tip, fee: tip + 5n * GWEI }));
    const { block } = await mine(chain, { txs, step });
    assert.equal(block.txs.length, txs.length);
    await chain.mempool.settled();
    return block;
  }
  return { chain, methods, add, recipient };
}

test('fee estimates match the full window, reuse overlapping rows and still follow pending gas', async t => {
  const { chain, methods, add } = await fixture(t);
  const blocks = [];
  for (let i = 0; i < FEE_WINDOW; i++) {
    const { header: h, txs } = await add([BigInt(i + 1) * GWEI], 13 + i % 4);
    blocks.push({
      ratio: Number(h.gasUsed) / Number(h.gasLimit), time: Number(h.timestamp),
      txs: txs.map(tx => ({ tip: effectivePrice(tx, h.baseFee) - h.baseFee, gas: 21000n })),
    });
  }
  const bodies = t.mock.method(chain, 'getBlock');
  const receipts = t.mock.method(chain, 'getReceipts');
  const before = methods.aether_stats();
  assert.equal(before.congested, false);
  assert.equal(bodies.mock.callCount(), 5);
  assert.equal(receipts.mock.callCount(), 5);
  const pending = [{ gas: chain.head.gasLimit, tip: 1n }];
  t.mock.method(chain.mempool, 'competing', () => pending);
  const expected = estimateFees({ blocks, baseFee: nextBaseFee(chain.head), pending, capacity: chain.head.gasLimit });
  assert.deepEqual(methods.quinvium_feeEstimates(), JSON.parse(JSON.stringify(expected,
    (_, v) => typeof v === 'bigint' ? v.toString() : v)));
  assert.equal(methods.aether_stats().congested, true);
  assert.equal(bodies.mock.callCount(), 5);
  await add([2n * GWEI]);
  methods.aether_stats();
  assert.equal(bodies.mock.callCount(), 6);
  assert.equal(receipts.mock.callCount(), 6);
});

test('fee history without percentiles needs only headers and keeps one reward row per block', async t => {
  const { chain, methods, add } = await fixture(t);
  const { header: h } = await add([4n * GWEI, GWEI]);
  const { header: empty } = await add([]);
  const reads = t.mock.method(chain.store, 'blockGet');
  const expected = {
    oldestBlock: '0x0',
    baseFeePerGas: [chain.genesis.baseFee, h.baseFee, empty.baseFee, nextBaseFee(empty)].map(quantity),
    gasUsedRatio: [0, Number(h.gasUsed) / Number(h.gasLimit), 0],
    reward: [[], [], []],
  };
  for (const pct of [null, undefined, []]) assert.deepEqual(methods.eth_feeHistory(['0x3', 'latest', pct]), expected);
  assert.equal(reads.mock.callCount(), 0);
  const reward = [['0x0', '0x0'], [quantity(GWEI), quantity(4n * GWEI)], ['0x0', '0x0']];
  assert.deepEqual(methods.eth_feeHistory([3, 'latest', [0, 100]]), { ...expected, reward });
  assert.equal(reads.mock.callCount(), 2, 'one nonempty block and its receipts');
  assert.throws(() => methods.eth_feeHistory([3, 'latest', [100, 0]]), /ascending/);
});

test('canonical summaries use the transaction count index and fall back during backfill', async t => {
  const { chain, methods, add } = await fixture(t);
  await add([GWEI, GWEI]);
  await add([]);
  const reads = t.mock.method(chain.store, 'blockGet');
  const expected = methods.aether_recentBlocks([2]);
  assert.deepEqual(expected.map(b => b.txCount), [0, 2]);
  assert.equal(reads.mock.callCount(), 0);
  chain.store.db.exec('DELETE FROM block_index');
  assert.deepEqual(methods.aether_recentBlocks([2]), expected);
  assert.equal(reads.mock.callCount(), 2);
  await chain.backfillIndex(1);
  reads.mock.resetCalls();
  assert.deepEqual(methods.aether_recentBlocks([2]), expected);
  assert.deepEqual((await methods.aether_blocks()).items, expected);
  assert.equal(reads.mock.callCount(), 0);
  assert.equal(methods.aether_recentBlocks([1, 2])[0].txCount, 0);
});

test('a reorganisation replaces both cached fees and canonical transaction counts', async t => {
  const sender = wallet();
  const { chain, methods, add } = await fixture(t, sender);
  const other = await fixture(t, sender);
  const old = await add([GWEI]);
  methods.aether_feeEstimates();
  const first = await other.add([7n * GWEI, 9n * GWEI]);
  const second = await other.add([]);
  chain.setClock(other.chain.now());
  assert.equal((await chain.insertBlock(first)).status, 'side');
  assert.equal(chain.store.indexedTxCount(1, first.hash()), undefined);
  assert.equal(methods.aether_recentBlocks([1])[0].txCount, 1);
  assert.equal((await chain.insertBlock(second)).status, 'reorg');
  await chain.mempool.settled();
  assert.equal(chain.store.indexedTxCount(1, old.hash()), undefined);
  assert.deepEqual(methods.aether_recentBlocks([2]), other.methods.aether_recentBlocks([2]));
  assert.deepEqual(methods.aether_feeEstimates(), other.methods.aether_feeEstimates());
  assert.deepEqual(methods.eth_feeHistory([2, 'latest', [0, 100]]).reward,
    [[quantity(7n * GWEI), quantity(9n * GWEI)], ['0x0', '0x0']]);
});

test('transaction pages decode each block once and keep transaction order and receipt fields', async t => {
  const { chain, methods, add, recipient } = await fixture(t);
  const blocks = [await add([GWEI, GWEI]), await add([GWEI, GWEI, GWEI])];
  const expected = blocks.flatMap(b => b.txs.map((tx, index) => ({
    ...txToRpc(tx, { index, number: b.header.number, blockHash: toHex(b.hash()), baseFee: b.header.baseFee }),
    timestamp: Number(b.header.timestamp),
  }))).reverse();
  const bodies = t.mock.method(chain, 'getBlock');
  const receipts = t.mock.method(chain, 'getReceipts');
  assert.deepEqual(methods.aether_recentTxs([5]), expected);
  assert.equal(bodies.mock.callCount(), 2);
  assert.equal(receipts.mock.callCount(), 0);
  const detailed = expected.map(tx => ({ ...tx, status: 1, gasUsed: quantity(21000n) }));
  assert.deepEqual(methods.aether_addressTxs([recipient.toString()]), { total: 5, items: detailed });
  assert.equal(bodies.mock.callCount(), 4);
  assert.equal(receipts.mock.callCount(), 2);
  assert.deepEqual((await methods.aether_txs([{ order: 'asc' }])).items, detailed.reverse());
  assert.equal(bodies.mock.callCount(), 6);
  assert.equal(receipts.mock.callCount(), 2, 'receipt cache is shared across pages');
});

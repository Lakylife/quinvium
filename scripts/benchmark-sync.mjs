// Exercise the production header, body and import paths on a fresh SQLite DB.
// The peer is in-process. No listener, Internet access or user wallet is needed.
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance, monitorEventLoopDelay } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { Address } from '@ethereumjs/util';
import { Chain } from '../packages/node/src/core/chain.js';
import { Mempool } from '../packages/node/src/core/mempool.js';
import { Network } from '../packages/node/src/p2p/network.js';
import { MSG } from '../packages/node/src/p2p/wire.js';
import { NETWORKS, WEI } from '../packages/node/src/params.js';
import { toHex } from '../packages/node/src/util/bytes.js';
import { mine, newChain, POW_DIR, transfer, wallet } from '../packages/node/test/helpers/chain.js';

function localPeer(source) {
  return {
    ready: true, channel: { queued: 0 }, headNumber: source.chain.head.number,
    respond: (_type, _id, data) => data,
    misbehave(_penalty, reason) { throw Error(reason); },
    request(type, args) {
      if (type === MSG.GET_HEADERS) return source._onGetHeaders(this, [1, ...args]);
      if (type === MSG.GET_BLOCKS) return source._onGetBlocks(this, [1, ...args]);
      throw Error('Unexpected request during local replay');
    },
  };
}

function checkTip(chain, source) {
  assert.equal(chain.head.number, source.head.number);
  assert.equal(chain.headTd, source.headTd);
  assert.equal(toHex(chain.head.hash()), toHex(source.head.hash()));
  assert.equal(toHex(chain.head.stateRoot), toHex(source.head.stateRoot));
}

async function replay(source, alloc, workers, temp, accounts, boundedPrefetch) {
  const dataDir = await mkdtemp(join(temp, 'quinvium-sync-'));
  const opts = { network: NETWORKS.dev, alloc, dataDir, now: source.chain.now, powDir: POW_DIR };
  let target;
  try {
    target = await Chain.open({ ...opts, powThreads: workers });
    const network = new Network({ boundedPrefetch, chain: target, mempool: new Mempool(target), port: 0, host: '127.0.0.1' });
    // Load the cache and bring each worker online without caching a fixture proof.
    await target.pow.cache(0);
    await Promise.all(Array.from({ length: workers }, (_, i) =>
      target.pow.compute(Buffer.alloc(32, i + 1), Buffer.alloc(8), 1n)));
    let writeTransactionMs = 0;
    let writeTransactions = 0;
    const transaction = target.store.transaction.bind(target.store);
    target.store.transaction = (fn) => {
      if (target.store.depth > 0) return transaction(fn);
      const t = performance.now();
      try { return transaction(fn); } finally {
        writeTransactionMs += performance.now() - t;
        writeTransactions++;
      }
    };
    const delay = monitorEventLoopDelay({ resolution: 10 });
    delay.enable();
    const cpu = process.cpuUsage();
    const start = performance.now();
    try { await network._download(localPeer(source)); } finally { delay.disable(); }
    const elapsedMs = performance.now() - start;
    const { user, system } = process.cpuUsage(cpu);
    checkTip(target, source.chain);
    assert.equal(network.imported, Number(source.chain.head.number));
    assert.equal(target.pow.threads?.size ?? 0, workers, 'A verification worker was unavailable');
    await target.close();
    target = null;
    const dbBytes = (await stat(join(dataDir, 'chain.db'))).size;
    target = await Chain.open(opts);
    checkTip(target, source.chain);
    const state = await target.stateAt(target.head.stateRoot);
    for (const { address, nonce, balance } of accounts) {
      const restored = await state.getAccountByBytes(address);
      assert.equal(restored?.nonce, nonce);
      assert.equal(restored?.balance, balance);
    }
    return {
      workers, prefetch: !workers ? 'inline' : boundedPrefetch ? 'bounded' : 'batch',
      imported: network.imported, elapsedMs, blocksPerSecond: network.imported * 1000 / elapsedMs,
      cpuMs: (user + system) / 1000, writeTransactions, writeTransactionMs, dbBytes,
      eventLoopDelayP95Ms: delay.count ? delay.percentile(95) / 1e6 : null, eventLoopSamples: delay.count,
      verifiedAfterReopen: true, accountsChecked: accounts.length,
    };
  } finally {
    try { await target?.close(); } finally { await rm(dataDir, { recursive: true, force: true, maxRetries: 3 }); }
  }
}

export async function benchmarkSync({ blocks = 128, threads = [0, 2, 4], rounds = 1, transfers = true, comparePrefetch = false, temp = tmpdir() } = {}) {
  if (!Number.isInteger(blocks) || blocks < 1 || blocks > 1024) throw RangeError('Expected 1 to 1024 blocks');
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5) throw RangeError('Expected 1 to 5 rounds');
  if (!Array.isArray(threads) || !threads.length || threads.length > 8 || new Set(threads).size !== threads.length ||
      threads.some(n => !Number.isInteger(n) || n < 0 || n > 16)) throw RangeError('Expected up to eight distinct worker counts from 0 to 16');
  const from = wallet();
  const to = new Address(wallet().address);
  const alloc = transfers ? { [toHex(from.address)]: { balance: 100n * WEI } } : {};
  const chain = await newChain({ alloc });
  try {
    for (let i = 0; i < blocks; i++) {
      const txs = transfers ? [transfer(chain, from, to, 1n, BigInt(i))] : [];
      const { res, block } = await mine(chain, { txs });
      assert.equal(res.status, 'added');
      assert.equal(block.txs.length, txs.length);
    }
    const source = new Network({ chain, mempool: chain.mempool, port: 0, host: '127.0.0.1' });
    const state = await chain.stateAt(chain.head.stateRoot);
    const addresses = transfers ? [from.address, to.bytes, chain.head.miner] : [chain.head.miner];
    const accounts = await Promise.all(addresses.map(async (address) => {
      const { nonce, balance } = await state.getAccountByBytes(address);
      return { address, nonce, balance };
    }));
    if (transfers) {
      assert.equal(accounts[0].nonce, BigInt(blocks));
      assert.equal(accounts[1].balance, BigInt(blocks));
    }
    const trials = [];
    for (let r = 0; r < rounds; r++) {
      // Rotate the starting configuration to reduce ordering effects.
      for (let i = 0; i < threads.length; i++) {
        const workers = threads[(r + i) % threads.length];
        const modes = comparePrefetch && workers ? [r % 2 === 1, r % 2 === 0] : [false];
        for (const bounded of modes) {
          trials.push({ round: r + 1, ...await replay(source, alloc, workers, temp, accounts, bounded) });
        }
      }
    }
    return {
      scope: 'dev chain, warm epoch cache, in-process peer, fresh SQLite database per trial',
      runtime: process.version, platform: process.platform, arch: process.arch, availableParallelism: availableParallelism(),
      blocks, transfersPerBlock: Number(transfers), tip: toHex(chain.head.hash()), stateRoot: toHex(chain.head.stateRoot), trials,
    };
  } finally { await chain.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: {
    blocks: { type: 'string' }, threads: { type: 'string' }, rounds: { type: 'string' },
    empty: { type: 'boolean' }, 'compare-prefetch': { type: 'boolean' }, temp: { type: 'string' },
  } });
  const decimal = s => s === undefined ? undefined : /^\d+$/.test(s) ? Number(s) : NaN;
  console.log(JSON.stringify(await benchmarkSync({
    blocks: decimal(values.blocks), threads: values.threads?.split(',').map(decimal),
    rounds: decimal(values.rounds), comparePrefetch: values['compare-prefetch'], transfers: !values.empty, temp: values.temp,
  }), null, 2));
}

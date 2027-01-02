// Offline CPU benchmark. Two devices submit genuine shares to the v3 pool's
// in-memory admission path. No contract transactions or wallet files.
// node scripts/benchmark-pool.mjs --threads 2 --shares-per-rig 32
// node scripts/benchmark-pool.mjs --stratum   (optional loopback smoke test)
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { connect } from 'node:net';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline';
import { setImmediate } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Chain } from '../packages/node/src/core/chain.js';
import { Mempool } from '../packages/node/src/core/mempool.js';
import { defaultPowThreads } from '../packages/node/src/core/pow.js';
import { bytesToBigInt, datasetSize, epochOf, hashimotoLight, targetForDifficulty } from '../packages/node/src/crypto/ethash.js';
import { PoolServer } from '../packages/node/src/mining/pool.js';
import { StratumServer } from '../packages/node/src/mining/stratum.js';
import { WorkManager } from '../packages/node/src/mining/work.js';
import { NETWORKS } from '../packages/node/src/params.js';
import { fromHex, toHex } from '../packages/node/src/util/bytes.js';

// ETHPROXY mode, one outstanding request per device. The dev chain stays on
// its initial head, so there are no unsolicited work changes between replies.
async function connectRig(server, clients, miner, worker) {
  const socket = connect({ host: '127.0.0.1', port: server.port });
  clients.push(socket);
  socket.setTimeout(60_000, () => socket.destroy());
  await once(socket, 'connect');
  const reader = createInterface({ input: socket });
  socket.once('close', () => reader.close());
  const replies = reader[Symbol.asyncIterator]();
  let id = 0;
  async function request(method, params) {
    socket.write(JSON.stringify({ id: ++id, method, params }) + '\n');
    const { done, value } = await replies.next();
    if (done) throw Error('Stratum closed before replying to ' + method);
    const reply = JSON.parse(value);
    if (reply.id !== id || reply.error) throw Error('Unexpected Stratum reply to ' + method);
    return reply.result;
  }
  if (await request('eth_submitLogin', [toHex(miner) + '.' + worker]) !== true) throw Error('Stratum login failed');
  const [hash, , target, number] = await request('eth_getWork', []);
  return {
    job: {
      sealHash: fromHex(hash), target: BigInt(target), number: BigInt(number),
      networkDifficulty: server.chain.nextDifficulty(server.chain.head),
    },
    submit: (nonce, mix) => request('eth_submitWork', [toHex(nonce), hash, toHex(mix)]),
  };
}

// Generate proofs outside the timed section. Calling chain.pow.compute here
// would fill its result cache and turn verification into a map lookup.
async function prepare(chain, job, count) {
  const epoch = epochOf(job.number);
  const cache = await chain.pow.cache(epoch);
  const size = datasetSize(epoch);
  const blockTarget = targetForDifficulty(job.networkDifficulty);
  const shares = [];
  for (let i = 0; i < count * 4 && shares.length < count; i++) {
    const nonce = Buffer.alloc(8);
    nonce.writeUInt32BE(i, 4);
    const { mixDigest, result } = hashimotoLight(cache, size, job.sealHash, nonce);
    const value = bytesToBigInt(result);
    // Keep the template fixed. A winning block would also trigger settlement.
    if (value > blockTarget && value <= job.target) shares.push({ nonce, mixDigest });
    if (i % 8 === 7) await setImmediate();
  }
  if (shares.length !== count) throw Error('Could not prepare enough non-block shares');
  return shares;
}

export async function benchmarkPool({ threads = defaultPowThreads(), stratum = false, sharesPerRig = stratum ? 2 : 32 } = {}) {
  if (!Number.isInteger(threads) || threads < 0 || threads > 8) throw RangeError('Expected 0 to 8 threads');
  if (typeof stratum !== 'boolean') throw TypeError('Expected a boolean for stratum');
  if (!Number.isInteger(sharesPerRig) || sharesPerRig < 1 || sharesPerRig > 128) throw RangeError('Expected 1 to 128 shares per rig');
  if (stratum && (sharesPerRig < 2 || sharesPerRig > 4)) throw RangeError('Expected 2 to 4 shares per rig for Stratum');
  const network = { ...NETWORKS.dev, genesisDifficulty: 64n };
  const start = performance.now();
  const chain = await Chain.open({
    network, dataDir: ':memory:', powThreads: threads, now: () => Number(network.genesisTimestamp) + 15,
  });
  const mempool = new Mempool(chain);
  const work = new WorkManager({ chain, mempool });
  const pool = new PoolServer({
    chain, work, mempool, address: new Uint8Array(20).fill(3), key: randomBytes(32), minShareDifficulty: 1n,
  });
  // Only test admission through round storage. Do not start the live server,
  // which would discover the contract and schedule flush and payout timers.
  pool.version = 3;
  pool.roundBlocks = 32n;
  const clients = [];
  const server = stratum ? new StratumServer({ chain, work, host: '127.0.0.1', port: 0, maxSessions: 2 }) : null;
  try {
    if (server) {
      server.pool = pool;
      await server.start();
    }
    const rigs = [];
    for (const id of [1, 2]) {
      const miner = new Uint8Array(20).fill(id);
      const worker = `rig${id}`;
      const rig = server ? await connectRig(server, clients, miner, worker) : { job: await pool.workFor(miner, worker) };
      rigs.push({ ...rig, shares: await prepare(chain, rig.job, sharesPerRig), accepted: 0 });
    }
    // Warm up the workers with a separate nonce, never used for a submission.
    await Promise.all(Array.from({ length: threads }, (_, i) =>
      chain.pow.compute(rigs[0].job.sealHash, Buffer.alloc(8, i + 1), rigs[0].job.number)));
    const latencies = [];
    const cpu = process.cpuUsage();
    const ready = performance.now();
    for (let i = 0; i < sharesPerRig; i++) {
      await Promise.all(rigs.map(async (rig) => {
        const { nonce, mixDigest } = rig.shares[i];
        const t = performance.now();
        const accepted = server ? await rig.submit(nonce, mixDigest)
          : (await pool.submit(nonce, rig.job.sealHash, mixDigest)).accepted;
        latencies.push(performance.now() - t);
        if (accepted !== true || pool.stats.blocks) throw Error('Expected a non-block share');
        rig.accepted++;
      }));
      await setImmediate();
    }
    const elapsedMs = performance.now() - ready;
    const { user, system } = process.cpuUsage(cpu);
    const stored = pool.rounds.get(0n)?.shares.size ?? 0;
    if (stored !== 2 * sharesPerRig || pool.stats.shares !== stored) throw Error('Inconsistent round accounting');
    if (pool.miners.size !== 2) throw Error('Expected shares from two distinct miners');
    if (server && (server.stats.accepted !== stored || server.stats.rejected)) throw Error('Inconsistent Stratum accounting');
    const active = chain.pow.threads?.size ?? 0;
    if (active !== threads) throw Error(`Only ${active} of ${threads} workers available`);
    latencies.sort((a, b) => a - b);
    const percentile = (q) => latencies[Math.ceil(q * latencies.length) - 1];
    return {
      scope: 'local v3 share verification and in-memory round storage',
      transport: server ? 'stratum-loopback' : 'direct',
      ...(server && { stratum: { ...server.stats, sessions: server.sessions.size } }),
      threads: active, acceptedPerRig: rigs.map(rig => rig.accepted), stored,
      rejected: pool.stats.rejected, stale: pool.stats.stale, blocks: pool.stats.blocks,
      preparationMs: ready - start, elapsedMs, cpuMs: (user + system) / 1000,
      sharesPerSecond: stored * 1000 / elapsedMs,
      latencyMs: { p50: percentile(0.50), p95: percentile(0.95), max: latencies.at(-1) },
    };
  } finally {
    for (const client of clients) client.destroy();
    if (server) await server.stop();
    pool.stop();
    work.stop();
    await chain.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: {
    threads: { type: 'string' }, 'shares-per-rig': { type: 'string' }, stratum: { type: 'boolean' },
  } });
  const number = (s) => s === undefined ? undefined : /^\d+$/.test(s) ? Number(s) : NaN;
  const report = await benchmarkPool({
    threads: number(values.threads), sharesPerRig: number(values['shares-per-rig']), stratum: values.stratum,
  });
  console.log(JSON.stringify(report, null, 2));
}

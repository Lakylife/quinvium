import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Network } from '../src/p2p/network.js';
import { AetherNode } from '../src/node.js';
import { mineMany, newChain } from './helpers/chain.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));

test('a dial-only node syncs over an authenticated connection without binding or advertising a P2P port', async () => {
  const a = await newChain();
  const b = await newChain();
  const source = new Network({ chain: a, mempool: a.mempool, port: 0, host: '127.0.0.1', allowPrivate: true, requireIdentity: true });
  let target;
  try {
    await mineMany(a, 3);
    b.setClock(a.now());
    await source.start();
    // A listener on this same address and port would conflict with the source.
    target = new Network({ chain: b, mempool: b.mempool, port: source.port, host: '127.0.0.1',
      requireIdentity: true, allowPrivate: true, seeds: ['127.0.0.1:' + source.port], outboundOnly: true, lan: true });
    const done = once(target, 'sync-end', { signal: AbortSignal.timeout(20000) });
    await target.start();
    await done;
    assert.equal(target.server, null);
    assert.ok(!target.discovery);
    assert.equal(target.port, 0);
    assert.equal(target.peerCount, 1);
    const [remote] = source.peers;
    assert.ok(remote.inbound && remote.verified);
    assert.equal(remote.listenPort, 0);
    // The target may return the source's own address via peer exchange.
    const learned = [...a.store.peersTried(64), ...a.store.peersNew(64)];
    assert.ok(learned.every(address => address === '127.0.0.1:' + source.port));
    assert.deepEqual(b.head.hash(), a.head.hash());
    assert.deepEqual(b.head.stateRoot, a.head.stateRoot);
  } finally {
    await target?.stop();
    await source.stop();
    await b.close();
    await a.close();
  }
});

test('outbound-only P2P rejects contradictory settings before opening a database', async () => {
  for (const option of [{ upnp: true }, { publicAccess: true }, { lan: true }]) {
    const node = new AetherNode({ network: 'dev', dataDir: ':memory:', p2pOutboundOnly: true, ...option });
    await assert.rejects(node.start(), /conflicts/);
    assert.equal(node.chain, undefined);
  }
  const temp = await mkdtemp(join(tmpdir(), 'quinvium-args-'));
  try {
    for (const flag of ['--upnp', '--public', '--public-host=example.invalid', '--lan', '--lan-port=0']) {
      const result = spawnSync(process.execPath, [cli, '--network', 'dev', '--data-dir', temp, '--p2p-outbound-only',
        '--pool', 'invalid', flag], { encoding: 'utf8', timeout: 10000 });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /--p2p-outbound-only/);
    }
    assert.deepEqual(await readdir(temp), []);
  } finally { await rm(temp, { recursive: true, force: true }); }
});

test('headless dev CLI reports local worker stats, serves loopback and stops with its parent', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'quinvium-cli-'));
  const child = spawn(process.execPath, [cli, '--network', 'dev', '--data-dir', dir, '--pow-threads', '2',
    '--sync-stats', '--p2p-outbound-only', '--bounded-prefetch', '--rpc-port', '0', '--stratum-port', '0', '--no-site-check', '--exit-with-parent'],
  { env: { ...process.env, AETHER_NO_SEEDS: '1', QUINTIUM_LANG: 'en' }, stdio: ['pipe', 'pipe', 'pipe'] });
  const closed = once(child, 'close');
  child.stderr.resume();
  const timer = setTimeout(() => child.kill('SIGKILL'), 35000);
  try {
    let stats;
    let url;
    for await (const line of createInterface({ input: child.stdout })) {
      const match = line.match(/RPC (http:\/\/127\.0\.0\.1:\d+)  P2P outbound only  Stratum 127\.0\.0\.1:\d+/);
      if (match) url = match[1];
      if (line.includes('sync-stats ')) {
        stats = JSON.parse(line.split('sync-stats ')[1]);
        break;
      }
    }
    assert.ok(url);
    assert.equal(stats?.powWorkers, 2);
    assert.equal(stats?.peers, 0);
    const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'aether_nodeInfo', params: [] }), signal: AbortSignal.timeout(5000) });
    const { result } = await response.json();
    assert.equal(result.port, 0);
    assert.equal(result.seed, null);
    child.stdin.end();
    assert.equal((await closed)[0], 0);
    const files = await readdir(dir);
    assert.ok(!files.includes('wallet.json') && !files.includes('pool.key'));
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed;
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});

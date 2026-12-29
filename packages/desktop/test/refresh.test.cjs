const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { createNodePoll } = require('../src/node-poll.cjs');
const { safePoolUrl } = require('../src/pool-url.cjs');
const { headUpdates, explorerPages } = require('../src/renderer/node-refresh.js');

const head = (height, syncing = true) => ({ height, syncing, network: 'mainnet', chainId: 52401 });

test('active mining survives failed stats polls and uses the current pool during backup and recovery', async () => {
  // Run the desktop's real poll callbacks and health checks without starting Electron or a miner.
  const source = readFileSync(join(__dirname, '../src/main.cjs'), 'utf8');
  const poolFns = source.slice(source.indexOf('function activePool('), source.indexOf('function keepAwake('));
  const checks = source.slice(source.indexOf('const pollNode = '), source.indexOf('function resumeMining('));
  const node = { proc: {}, network: 'mainnet' };
  const miner = { proc: {}, counters: { rate: 10 } };
  let time = 0, reads = 0, failed = true, settings = {};
  const noop = () => {};
  const { pollNode, checkMining } = runInNewContext(poolFns + checks + '\n({ pollNode, checkMining })', {
    node, miner, safePoolUrl, createNodePoll: options => createNodePoll({ ...options, now: () => time }),
    Date: { now: () => time }, setInterval: noop, send: noop, notify: noop, refreshTray: noop,
    refreshMined: async () => {}, resumeMining: noop, startSharing: noop,
    tr: (text, vars) => text.replace('{name}', vars?.name ?? ''),
    loadSettings: () => { reads++; return settings; },
    rpc: async method => {
      if (failed) throw new Error('RPC timed out');
      return method === 'aether_stats' ? { ...head(100), peers: 2 } : null;
    },
  });
  await pollNode();
  time += 61000;
  await pollNode();
  assert.match(miner.warning, /does not answer/);
  settings = { pool: { network: 'mainnet', name: 'Current pool', url: 'https://pool.example' } };
  miner.onBackup = true;
  checkMining(true);
  assert.match(miner.warning, /Current pool/);
  const before = reads;
  failed = false;
  time += 3000;
  await pollNode();
  assert.equal(reads - before, 1, 'a successful stats poll shares a single settings snapshot');
  assert.match(miner.warning, /Current pool/);
  miner.onBackup = false;
  checkMining(true);
  assert.equal(miner.warning, null);
});

test('slow endpoint discovery does not block stats, accept late results or start more lookups', async () => {
  const node = { proc: {} };
  let time = 0, height = 0;
  const reads = [], events = [];
  const poll = createNodePoll({
    node, now: () => time,
    rpc: async (method) => {
      if (method === 'aether_stats') return head(++height);
      assert.equal(method, 'aether_endpoints');
      return new Promise((resolve) => reads.push(resolve));
    },
    onStats: (s) => events.push(s.height),
    onEndpoints: () => events.push(node.endpoints.local),
    onFailure: () => assert.fail('stats failed'),
  });
  await poll();
  assert.deepEqual(events, [1]);
  time = 1000;
  await poll();
  time = 3000;
  await poll();
  time = 18000;
  await poll();
  assert.deepEqual(events, [1, 2, 3]);
  assert.equal(reads.length, 1);
  node.proc = {};
  node.stats = node.syncSample = null;
  await poll();
  assert.equal(reads.length, 2);
  reads[1]({ local: 'new' });
  reads[0]({ local: 'old' });
  await new Promise(setImmediate);
  assert.deepEqual(events, [1, 2, 3, 4, 'new']);
  assert.equal(node.endpoints.local, 'new');
});

test('stats never pile up and an old process cannot report a failed poll after restart', async () => {
  const node = { proc: {} };
  const pending = [], events = [];
  const poll = createNodePoll({
    node,
    rpc: (method) => method === 'aether_stats' ? new Promise((resolve, reject) => pending.push({ resolve, reject })) : Promise.resolve(null),
    onStats: (s) => events.push(s.height),
    onFailure: () => events.push('failed'),
    onEndpoints: () => {},
  });
  const first = poll();
  await poll();
  assert.equal(pending.length, 1);
  node.proc = {};
  const second = poll();
  pending[0].reject(new Error('old node stopped'));
  pending[1].resolve(head(9));
  await Promise.all([first, second]);
  assert.deepEqual(events, [9]);
});

test('ten advancing sync polls refresh the visible wallet and summaries twice, then immediately at the tip', async () => {
  let now = 0, reads = 0, wallets = 0;
  const draws = [];
  const heads = headUpdates({
    limit: 16,
    now: () => now,
    read: async () => [{ number: ++reads }],
    draw: ([s]) => draws.push(s.number),
    wallet: () => wallets++,
    clear: () => {},
  });
  for (let i = 0; i < 10; i++) {
    now = i * 3000;
    await heads.update(head(1000 + i * 20), true);
  }
  assert.deepEqual([reads, wallets], [2, 2]);
  await heads.update(head(1180, false), true);
  await heads.update(head(1180, false), true);
  assert.deepEqual([reads, wallets], [3, 3]);
  await heads.update(head(1181, false), false);
  assert.equal(reads, 3);
  await heads.update(head(1181, false), true);
  assert.deepEqual(draws, [1, 2, 3, 4]);
});

test('one new block reads one summary, retaining cached rows only when linked by parent hash', async () => {
  const counts = [], windows = [];
  const rows = [
    [{ number: 12, hash: 'a' }, { number: 11 }, { number: 10 }],
    [{ number: 13, hash: 'b', parentHash: 'a' }],
    [{ number: 14, hash: 'c', parentHash: 'fork' }],
    [{ number: 14, hash: 'd' }, { number: 13, hash: 'fork' }, { number: 12 }],
    [{ number: 15, hash: 'e', parentHash: 'd' }],
  ];
  const heads = headUpdates({
    limit: 3, clear: () => {}, wallet: () => {},
    read: async (_, count) => { counts.push(count); return rows.shift(); },
    draw: (items) => windows.push(items.map((b) => b.number)),
  });
  for (let height = 12; height < 16; height++) await heads.update(head(height, false), true);
  assert.deepEqual(counts, [3, 1, 1, 3, 1]);
  assert.deepEqual(windows, [[12, 11, 10], [13, 12, 11], [14, 13, 12], [15, 14, 13]]);
});

test('a head advancing during a single-row read recovers the full window without waiting for another block', async () => {
  const calls = [], windows = [];
  const heads = headUpdates({
    limit: 3, clear: () => {}, wallet: () => {},
    read: async (_, count) => {
      calls.push(count);
      if (calls.length === 1) return [{ number: 12, hash: 'a' }, { number: 11 }, { number: 10 }];
      if (count === 1) return [{ number: 14, hash: 'c', parentHash: 'b' }];
      return [{ number: 14, hash: 'c' }, { number: 13, hash: 'b' }, { number: 12, hash: 'a' }];
    },
    draw: (items) => windows.push(items.map((b) => b.number)),
  });
  await heads.update(head(12, false), true);
  await heads.update(head(13, false), true);
  assert.deepEqual(calls, [3, 1, 3]);
  assert.deepEqual(windows, [[12, 11, 10], [14, 13, 12]]);
});

test('a late tape read is discarded on reset or rollback, and a timeout can retry at the same height', async () => {
  const jobs = [], drawn = [];
  const heads = headUpdates({
    limit: 16,
    read: (signal) => new Promise((resolve, reject) => jobs.push({ signal, resolve, reject })),
    wallet: () => {},
    clear: () => {},
    draw: ([b]) => drawn.push(b.number),
  });
  const first = heads.update(head(120, false), true);
  await heads.update(head(121, false), true);
  assert.equal(jobs.length, 1);
  const rollback = heads.update(head(100, false), true);
  assert(jobs[0].signal.aborted);
  jobs[0].resolve([{ number: 120 }]);
  jobs[1].reject(new Error('timeout'));
  await Promise.all([first, rollback]);
  const retry = heads.update(head(100, false), true);
  jobs[2].resolve([{ number: 100 }]);
  await retry;
  const next = heads.update(head(101, false), true);
  heads.reset();
  assert(jobs[3].signal.aborted);
  jobs[3].resolve([{ number: 101 }]);
  await next;
  assert.deepEqual(drawn, [100]);
});

function mockExplorer() {
  const view = new EventEmitter();
  const url = 'http://127.0.0.1:8545/?embedded=1';
  const loads = [], routes = [], errors = [];
  let now = 0;
  view.addEventListener = view.on;
  view.getURL = () => view.src;
  view.loadURL = async (target) => { view.src = target; };
  const pages = explorerPages({
    view, now: () => now, navigate: (r) => routes.push(r), loading: () => loads.push(now),
    ready: () => {}, failed: (message) => errors.push(message),
  });
  return { view, url, loads, routes, errors, pages, tick: (ms) => { now += ms; pages.onNodeAnswer(); } };
}

test('Explorer queues only the last route and retries a failed startup only after the node responds', () => {
  const { view, url, loads, routes, errors, pages, tick } = mockExplorer();
  for (let i = 0; i < 50; i++) pages.show(url, '/block/' + i);
  assert.equal(view.listenerCount('did-finish-load'), 1);
  view.emit('did-fail-load', { errorCode: -3 });
  view.emit('did-fail-load', { errorCode: -102, isMainFrame: false });
  tick(30000);
  assert.equal(loads.length, 1, 'a slow page is left to load');
  assert.equal(errors.length, 0);
  view.emit('did-fail-load', { errorCode: -102, errorDescription: 'node still starting' });
  view.emit('did-finish-load');
  assert.deepEqual(routes, []);
  tick(500);
  assert.equal(loads.length, 1);
  tick(3000);
  view.emit('did-finish-load');
  assert.equal(loads.length, 2);
  assert.deepEqual(routes, ['/block/49']);
  pages.show(url, '/pools');
  assert.deepEqual(routes, ['/block/49', '/pools']);
});

test('Explorer caps automatic retries and ignores a late page from the previous network', () => {
  const { view, url, loads, routes, pages, tick } = mockExplorer();
  pages.show(url, '/swap');
  for (let i = 0; i < 12; i++) {
    view.emit('did-fail-load', { errorCode: -102 });
    tick(15000);
  }
  assert.equal(loads.length, 4);
  const second = url.replace('8545', '8546');
  pages.reload(second);
  view.emit('did-fail-load', { errorCode: -102, validatedURL: url });
  view.src = url;
  view.emit('did-finish-load');
  assert.deepEqual(routes, []);
  view.src = second;
  view.emit('did-finish-load');
  assert.deepEqual(routes, ['/swap']);
});

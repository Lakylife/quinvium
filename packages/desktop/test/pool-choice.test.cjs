const test = require('node:test');
const assert = require('node:assert/strict');
const { safePoolUrl } = require('../src/pool-url.cjs');
const { candidates, summarize, distribution, advisory } = require('../src/renderer/pool-choice.js');

const address = (n) => '0x' + n.toString(16).padStart(40, '0');
const row = (n, share, feeBps, overrides) => ({
  address: address(n), url: 'https://pool' + n + '.example.org', share, feeBps, miners: 1, blocks: 1, ...overrides,
});
const passing = async (rows) => rows.map((r) => ({ address: r.address, ok: true }));
const list = (items, opts) => candidates({ day: { items }, query: '', sort: 'large', safeUrl: safePoolUrl, check: passing, ...opts });

test('smaller pools and lower fees are opt-in rankings, with no change to the original list', async () => {
  const pools = [row(1, .6, 40), row(2, .3, 10), row(3, .1, 25)];
  assert.deepEqual(await list(pools, { sort: 'small' }), [pools[2], pools[1], pools[0]]);
  assert.deepEqual(await list(pools, { sort: 'fee' }), [pools[1], pools[2], pools[0]]);
  assert.deepEqual((await list(pools)).map((r) => r.address), [address(1), address(2), address(3)]);
});

test('sorting happens before the 30 server probe limit and a small active pool can qualify without a block today', async () => {
  const pools = Array.from({ length: 40 }, (_, i) => row(i, (40 - i) / 1000, 100));
  pools.push(row(40, 0, 100, { blocks: 0, miners: 0 }));
  const yesterday = [...pools.slice(0, -1), row(40, .01, 100)];
  const items = await list(pools, { sort: 'small', recent: { items: yesterday }, check: async (batch) => {
    assert.equal(batch.length, 30);
    assert.deepEqual(batch[0], { address: address(40), url: pools[40].url });
    return passing(batch);
  } });
  assert.equal(items[0], pools[40]);
});

test('unavailable, idle, Stratum-only and incompatible servers are not offered even with a low fee', async () => {
  const pools = [row(1, .3, 0), row(2, .1, 0, { url: 'stratum+tcp://pool.example.org' }),
    row(3, 0, 0, { miners: 0, blocks: 0 }), row(4, .1, 100), row(5, 0, 200, { blocks: 0 })];
  const check = async (batch) => {
    assert.deepEqual(batch.map((p) => p.address), [address(1), address(4), address(5)]);
    return [{ address: address(1), ok: false }, { address: address(5), ok: true }];
  };
  assert.deepEqual(await list(pools, { sort: 'fee', check }), [pools[4]]);
  await assert.rejects(list(pools, { check: async () => { throw new Error('offline'); } }), /offline/);
});

test('an exact address discovers a new pool only after a successful server check', async () => {
  const fresh = row(10, 0, 0, { miners: 0, blocks: 0 });
  const query = fresh.address.replace('a', 'A');
  const results = [fresh, row(11, .5, 10)];
  assert.deepEqual(await list(results, { query }), [fresh]);
  assert.deepEqual(await list(results, { query, check: async () => [] }), []);
});

const period = {
  blocks: 150, work: 1000,
  items: [
    { address: address(1), pool: true, work: 180, blocks: 60 },
    { address: address(2), pool: false, work: 40, blocks: 10 },
    { address: address(3), pool: false, work: 550, blocks: 50 }, // external Stratum payout
    { address: address(4), pool: true, work: 230, blocks: 30 },
  ],
};

test('concentration counts all reward addresses by work, including external pools and solo', () => {
  const stats = summarize(period);
  assert.deepEqual(stats, { address: address(3), largest: .55, three: .96, blocks: 150 });
  assert.equal(advisory([stats, null]).index, 0);
  assert.equal(advisory([null, stats]).index, 1);
});

test('missing, zero-work, incomplete, capped and malformed distributions never imply a majority', () => {
  for (const bad of [null, { items: [], work: 0 }, { ...period, work: 1234 },
    { ...period, items: Array(2000).fill(period.items[0]), work: 360000 },
    { ...period, blocks: 0 }, { ...period, items: [null] }, { ...period, items: [{ address: address(2), work: NaN }] }]) {
    assert.equal(summarize(bad), null);
  }
  assert.equal(advisory([null, null, summarize(period)]), null);
});

test('only a recent, adequately sampled share of at least 40% prompts a voluntary advisory', () => {
  const hour = { largest: .4, blocks: 60 };
  assert.equal(advisory([{ ...hour, largest: .399 }]), null);
  assert.equal(advisory([{ ...hour, blocks: 59 }]), null);
  assert.equal(advisory([hour]).index, 0);
  assert.equal(advisory([hour, summarize(period)]).index, 1);
});

test('hour, day, week use the same end time, isolate errors and leave incomplete windows blank', async () => {
  const now = 1_800_000_000;
  const windows = [];
  const result = await distribution(async (method, [{ from, to }]) => {
    assert.equal(method, 'aether_minerShares');
    assert.equal(to, now);
    windows.push(to - from + 1);
    if (windows.length === 2) throw new Error('node busy');
    return { ...period, from: windows.length === 3 ? from + 3600 : from, to };
  }, now);
  assert.deepEqual(windows, [3600, 86400, 604800]);
  assert.deepEqual(result, [summarize(period), null, null]);
});

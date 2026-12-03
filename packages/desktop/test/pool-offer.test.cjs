const test = require('node:test');
const assert = require('node:assert/strict');
const { poolOfferDue, OFFICIAL_POOLS, WARMUP_MS } = require('../src/pool-offer.cjs');

const T0 = 1_800_000_000_000;
const base = { network: 'mainnet', pool: null, off: false, offered: false, startedAt: T0, now: T0 + WARMUP_MS + 1, rates: [3e6, 3.2e6, 2.9e6], networkHashrate: 4.4e9 };
const POOLS = { mainnet: { address: '0x1111111111111111111111111111111111111111', url: 'https://pool.example.org', name: 'Example Pool' } };
const due = (o) => poolOfferDue(o, POOLS);

test('mainnet offers no pool for now: none it lists can be mined from the app', () => {
  assert.equal(poolOfferDue(base), null);
});

test('a small solo miner on a network with an offered pool gets it after the warm-up', () => {
  const r = due(base);
  assert.equal(r.pool, POOLS.mainnet);
  assert.ok(r.share > 0 && r.share < 0.01);
  assert.ok(Math.abs(r.rate - 3.033e6) < 1e4);
});

test('no offer during the warm-up, without enough samples, or for a large miner', () => {
  assert.equal(due({ ...base, now: T0 + 60_000 }), null, 'still computing the DAG');
  assert.equal(due({ ...base, rates: [0, 3e6] }), null, 'too few real samples');
  assert.equal(due({ ...base, rates: [2e9, 2e9, 2e9] }), null, 'almost half of the network');
  assert.equal(due({ ...base, networkHashrate: 0 }), null, 'unknown network hashrate');
});

test('no offer in a pool, after "do not ask again", twice in one session, or on a network without an offered pool', () => {
  assert.equal(due({ ...base, pool: { address: '0x1' } }), null);
  assert.equal(due({ ...base, off: true }), null);
  assert.equal(due({ ...base, offered: true }), null);
  assert.equal(due({ ...base, network: 'testnet' }), null);
});

test('the offered pool address is a valid address on https', () => {
  for (const p of Object.values(OFFICIAL_POOLS)) {
    assert.match(p.address, /^0x[0-9a-fA-F]{40}$/);
    assert.match(p.url, /^https:\/\//);
  }
});

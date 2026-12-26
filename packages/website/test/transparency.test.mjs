import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { concentration, readPeriod } from '../src/transparency.mjs';

const pools = ['0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8', '0x54816dabdb710c3dcf55d635e392526b47c64bc6'];
const items = [15, 30, 45, 10].map((work, i) => ({
  work, address: pools[i] ?? '0x' + String(i).repeat(40), blocks: 2,
}));
const sample = { from: 101, to: 3700, work: 100, blocks: 8, items };

test('work by address and combined operator overlap without double counting', () => {
  assert.deepEqual(concentration(sample, 101, 3700), [8, .45, .90, .45]);
  const solo = { ...sample, items: [items[3]], blocks: 2, work: 10 };
  assert.deepEqual(concentration(solo, 101, 3700), [2, 1, 1, 0]);
});

test('missing periods, inconsistent totals and truncated or duplicate rows are unavailable', () => {
  for (const change of [{ from: 110 }, { to: 3500 }, { work: 101 }, { blocks: 7 }, { work: NaN }, { items: [] },
    { items: items.map((r, i) => i ? r : { ...r, address: pools[1].toUpperCase() }) },
    { items: items.map((r, i) => i ? r : { ...r, address: 'unknown' }) },
    { items: Array(2000).fill(items[0]) }]) {
    assert.equal(concentration({ ...sample, ...change }, 101, 3700), null);
  }
  assert.equal(concentration(null, 101, 3700), null);
});

test('a failed primary endpoint falls back with the same inclusive window and no wallet data', async () => {
  const calls = [];
  const stats = await readPeriod(3600, 3700, async (url, opts) => {
    calls.push([url, opts.credentials, JSON.parse(opts.body)]);
    if (calls.length === 1) throw Error('offline');
    return Response.json({ id: 1, result: sample });
  });
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0][0], calls[1][0]);
  for (const [, creds, body] of calls) {
    assert.equal(creds, 'omit');
    assert.deepEqual(body, { jsonrpc: '2.0', id: 1, method: 'quinvium_minerShares', params: [{ from: 101, to: 3700 }] });
  }
  assert.deepEqual(stats, [8, .45, .9, .45]);
  assert.equal(await readPeriod(3600, 3700, async () => Response.json({ id: 1, error: {} })), null);
});

test('all pages have localized navigation, an external module and four reporting periods', () => {
  const read = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
  for (const prefix of ['', 'de/', 'fr/', 'es/', 'cs/', 'ja/', 'ar/', 'zh/']) {
    const html = read(prefix + 'transparency/index.html');
    assert.ok(html.includes('href="/' + prefix + 'tokenomics/"'));
    assert.ok(html.includes('src="/transparency.js?v='));
    assert.ok(html.includes('href="/transparency.css?v='));
    assert.deepEqual([...html.matchAll(/data-period="(\d+)"/g)].map(m => +m[1]), [3600, 86400, 604800, 2592000]);
    for (const page of ['security', 'roadmap']) {
      assert.ok(read(prefix + page + '/index.html').includes('href="/' + prefix + 'transparency/"'));
    }
  }
});

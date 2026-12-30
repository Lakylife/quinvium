// Run separately with Playwright and Chromium. Only a temporary loopback dev node is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { AetherNode } from '../../node/src/node.js';
import { POW_DIR } from '../../node/test/helpers/chain.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const staticDir = resolve(fileURLToPath(new URL('../public/', import.meta.url)));
process.env.AETHER_NO_SEEDS = '1';

async function fixture(t) {
  const node = new AetherNode({
    network: 'dev', dataDir: ':memory:', powDir: POW_DIR, p2pOutboundOnly: true, siteCheck: false,
    rpcPort: 0, stratumPort: 0, staticDir, log() {},
  });
  let browser;
  const gates = [];
  function gate() {
    const wait = Promise.withResolvers();
    gates.push(wait);
    return wait;
  }
  t.after(async () => {
    for (const wait of gates) wait.resolve();
    await browser?.close();
    await node.stop();
  });
  await node.start();
  const base = 'http://127.0.0.1:' + node.rpc.port;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', err => { errors.push(err.message); t.diagnostic(err.message); });
  await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  return { node, page, base, errors, gate };
}

test('a slow Explorer stays usable and merges an incoming burst into one trailing update', { timeout: 35000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const first = gate(), chart = gate(), next = gate(), late = gate();
  const call = node.rpc.call.bind(node.rpc);
  let stats = 0, blocks = 0, charts = 0, active = 0, peak = 0;
  node.rpc.call = async (req, caller) => {
    if (req.method === 'aether_chartSeries') {
      charts++;
      if (charts === 1) await chart.promise;
      if (charts === 4) await late.promise;
    }
    if (req.method === 'aether_recentBlocks') blocks++;
    if (req.method !== 'aether_stats') return call(req, caller);
    const n = ++stats;
    peak = Math.max(peak, ++active);
    try {
      if (n === 1) await first.promise;
      if (n === 2) await next.promise;
      const result = await call(req, caller);
      return { ...result, result: { ...result.result, syncing: n < 3, behind: n < 3 ? 36000 : 0 } };
    } finally { active--; }
  };
  function heads(count) {
    const subs = [...node.rpc.subs].filter(([, sub]) => sub.kind === 'newHeads');
    assert.equal(subs.length, 1);
    const [id, sub] = subs[0];
    for (let i = 0; i < count; i++) node.rpc._notify(id, sub, node.chain.head.toRpc());
  }
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  const search = page.locator('#app .hero-search input');
  await search.fill('36123');
  assert.equal(active, 1);
  first.resolve();
  await page.locator('#home-ribbon .ribbon-item').first().waitFor();
  assert.match((await page.locator('[data-sync-status]').textContent()).replace(/\D/g, ''), /36000/);
  assert.equal(await page.locator('#home-live .home-stats').count(), 0);
  chart.resolve();
  await page.locator('#home-live .home-stats').waitFor();
  assert.equal(stats, 1);
  heads(1);
  for (let i = 0; i < 80 && stats < 2; i++) await sleep(25);
  assert.equal(active, 1);
  heads(24);
  await search.fill('41234');
  await sleep(350);
  assert.equal(stats, 2);
  assert.equal(peak, 1);
  next.resolve();
  await page.locator('[data-sync-status]').waitFor({ state: 'detached' });
  for (let i = 0; i < 80 && charts < 3; i++) await sleep(25);
  await sleep(350);
  assert.equal(await search.inputValue(), '41234');
  assert.deepEqual({ stats, blocks, charts, peak }, { stats: 3, blocks: 3, charts: 3, peak: 1 });
  t.diagnostic('25 simulated head events after first render, 2 live overview refreshes, peak 1 concurrent stats call.');

  heads(1);
  for (let i = 0; i < 80 && charts < 4; i++) await sleep(25);
  assert.equal(charts, 4);
  await page.evaluate(() => window.explorerGo('/blocks'));
  await page.locator('details.filter-box > summary').click();
  const filter = page.locator('#app input[name="fromBlock"]');
  await filter.fill('42');
  const response = page.waitForResponse(r => r.request().postData()?.includes('aether_chartSeries'));
  late.resolve();
  await response;
  await sleep(150);
  assert.equal(await filter.inputValue(), '42');
  assert.equal(await page.locator('#home-live').count(), 0);
  assert.deepEqual(errors, []);
});

test('a live update on a previous page cannot block or unlock the current page', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const old = gate(), current = gate();
  const call = node.rpc.call.bind(node.rpc);
  let charts = 0, stats = 0;
  node.rpc.call = async (req, caller) => {
    if (req.method === 'aether_stats') stats++;
    if (req.method === 'aether_chartSeries') {
      charts++;
      if (charts === 2) await old.promise;
      else if (charts === 4) await current.promise;
    }
    return call(req, caller);
  };
  await page.goto(base + '/?embedded=1');
  const overview = page.locator('#home-live .home-stats');
  await overview.waitFor();
  const [id, sub] = [...node.rpc.subs].find(([, sub]) => sub.kind === 'newHeads');
  const notify = () => node.rpc._notify(id, sub, node.chain.head.toRpc());
  async function expectChart(n) {
    for (let i = 0; i < 120 && charts < n; i++) await sleep(25);
    assert.equal(charts, n, 'expected chart request ' + n);
  }
  notify();
  await expectChart(2);
  await page.evaluate(() => window.explorerGo('/blocks'));
  await page.locator('details.filter-box > summary').waitFor();
  await page.evaluate(() => window.explorerGo('/'));
  await overview.waitFor();
  notify();
  await expectChart(4); // The old live chart is still pending.
  const before = stats;
  const late = page.waitForResponse(r => r.request().postData()?.includes('aether_chartSeries'));
  old.resolve();
  await (await late).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  notify();
  await sleep(500);
  assert.equal(stats, before, 'a stale response must not free the new refresh slot');
  current.resolve();
  await expectChart(5);
  assert.equal(stats, before + 1);
  assert.deepEqual(errors, []);
});

test('the desktop opening the Explorer tab shares initial requests and late charts preserve a new filter', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const first = gate(), chart = gate();
  let stats = 0, charts = 0, blocks = 0;
  const call = node.rpc.call.bind(node.rpc);
  node.rpc.call = async (req, caller) => {
    if (req.method === 'aether_stats') { stats++; await first.promise; }
    if (req.method === 'aether_chartSeries') { charts++; await chart.promise; }
    if (req.method === 'aether_blocks') blocks++;
    return call(req, caller);
  };
  await page.goto(base + '/?embedded=1&lang=en&theme=dark');
  await page.locator('#app .hero-search input').waitFor();
  // Electron sends the requested route on did-finish-load. Scripts may still be waiting on the node.
  await page.evaluate(() => window.explorerGo('/'));
  await sleep(200);
  assert.equal(stats, 1, 'opening the embedded home page must share the first stats request');
  first.resolve();
  await page.locator('#home-ribbon .ribbon-item').first().waitFor();
  for (let i = 0; i < 80 && !charts; i++) await sleep(25);
  assert.equal(charts, 1);
  await page.evaluate(() => window.explorerGo('/'));
  await page.evaluate(() => window.explorerGo('/blocks'));
  await page.locator('details.filter-box > summary').click();
  const filter = page.locator('#app input[name="fromBlock"]');
  await filter.fill('42');
  const response = page.waitForResponse(r => r.request().postData()?.includes('aether_chartSeries'));
  chart.resolve();
  await response;
  await sleep(300);
  assert.equal(blocks, 1, 'a stale page must not start another request for the active page');
  assert.equal(charts, 1);
  assert.equal(await filter.inputValue(), '42');
  assert.deepEqual(errors, []);
});

test('desktop page switches during initial sync load only the latest requested route', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const first = gate();
  let stats = 0, blocks = 0, charts = 0;
  const call = node.rpc.call.bind(node.rpc);
  node.rpc.call = async (req, caller) => {
    if (req.method === 'aether_stats') { stats++; await first.promise; }
    if (req.method === 'aether_blocks') blocks++;
    if (req.method === 'aether_chartSeries') charts++;
    return call(req, caller);
  };
  await page.goto(base + '/?embedded=1');
  await page.locator('#app .hero-search input').waitFor();
  await page.evaluate(() => {
    window.explorerGo('/blocks');
    window.explorerGo('/');
    window.explorerGo('/blocks');
  });
  assert.equal(new URL(page.url()).pathname, '/blocks');
  first.resolve();
  await page.locator('details.filter-box > summary').click();
  const filter = page.locator('#app input[name="fromBlock"]');
  await filter.fill('42');
  await sleep(300);
  assert.deepEqual({ stats, blocks, charts }, { stats: 1, blocks: 1, charts: 0 });
  assert.equal(await filter.inputValue(), '42');
  assert.deepEqual(errors, []);
});

test('a late blocks list cannot replace the returning home page or its search', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const started = gate(), blocks = gate(), chart = gate(), pending = gate();
  const call = node.rpc.call.bind(node.rpc);
  let charts = 0;
  node.rpc.call = async (req, caller) => {
    if (req.method === 'aether_blocks') { started.resolve(); await blocks.promise; }
    if (req.method === 'aether_chartSeries' && ++charts === 2) { pending.resolve(); await chart.promise; }
    return call(req, caller);
  };
  await page.goto(base + '/?embedded=1');
  const overview = page.locator('#home-live .home-stats');
  await overview.waitFor();
  await page.evaluate(() => window.explorerGo('/blocks'));
  await started.promise;
  await page.evaluate(() => window.explorerGo('/'));
  await pending.promise;
  const search = page.locator('#app .hero-search input');
  await search.fill('42174');
  const late = page.waitForResponse(r => r.request().postData()?.includes('aether_blocks'));
  blocks.resolve();
  await (await late).finished();
  chart.resolve();
  await overview.waitFor();
  assert.equal(await search.inputValue(), '42174');
  assert.equal(await page.locator('details.filter-box').count(), 0);
  assert.equal(charts, 2);
  assert.deepEqual(errors, []);
});

test('one stalled pool metadata call cannot stall live updates in the embedded overview', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const pending = gate(), release = gate(), refreshed = gate();
  const call = node.rpc.call.bind(node.rpc);
  let lists = 0, charts = 0;
  node.rpc.call = async (req, caller) => {
    if (req.method === 'eth_call' && req.params[0].to?.toLowerCase() === '0xae0000000000000000000000000000000000000c') {
      lists++;
      pending.resolve();
      await release.promise;
    }
    if (req.method === 'aether_chartSeries' && ++charts === 2) refreshed.resolve();
    return call(req, caller);
  };
  await page.goto(base + '/?embedded=1');
  await pending.promise;
  await page.locator('#home-live .home-stats').waitFor();
  const [id, sub] = [...node.rpc.subs].find(([, sub]) => sub.kind === 'newHeads');
  node.rpc._notify(id, sub, node.chain.head.toRpc());
  await refreshed.promise;
  assert.equal(lists, 1);
  release.resolve();
  assert.deepEqual(errors, []);
});

test('an earlier blocks query cannot reset a newer filter on the same route', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const started = gate(), first = gate();
  const call = node.rpc.call.bind(node.rpc);
  let queries = 0;
  node.rpc.call = async (req, caller) => {
    if (req.method === 'aether_blocks' && ++queries === 1) {
      started.resolve();
      await first.promise;
    }
    return call(req, caller);
  };
  await page.goto(base + '/blocks?embedded=1');
  await started.promise;
  await page.evaluate(() => window.explorerGo('/blocks?fromBlock=7'));
  await page.locator('details.filter-box > summary').click();
  const filter = page.locator('#app input[name="fromBlock"]');
  await filter.fill('812');
  const late = page.waitForResponse(r => r.request().postData()?.includes('aether_blocks'));
  first.resolve();
  await (await late).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await filter.inputValue(), '812');
  assert.equal(queries, 2);
  assert.deepEqual(errors, []);
});

test('late Stratum labels keep a wallet with an unknown fee out of the solo group', { timeout: 25000 }, async t => {
  const { node, page, base, errors, gate } = await fixture(t);
  const sharesRequested = gate();
  const wallet = { name: 'Example Pool', address: '0x' + 'ab'.repeat(20), website: 'https://example.org/', login: 'account', fee: null, payout: 'PPLNS' };
  await page.route('**/deployments.json', async route => {
    await sharesRequested.promise;
    await route.fulfill({ json: { 52403: { stratumPools: [wallet] } } });
  });
  const call = node.rpc.call.bind(node.rpc);
  node.rpc.call = async (req, caller) => {
    if (req.method !== 'aether_minerShares') return call(req, caller);
    sharesRequested.resolve();
    // Seven larger solo miners would otherwise push the wallet into the combined row.
    const items = Array.from({ length: 7 }, (_, i) => ({
      address: '0x' + String(i + 1).padStart(40, '0'), pool: false, work: 2, blocks: 2, hashrate: 2,
    }));
    items.push({ address: wallet.address, pool: false, work: 1, blocks: 1, hashrate: 1 });
    return { jsonrpc: '2.0', id: req.id, result: { items, work: 15, blocks: 15 } };
  };
  await page.goto(base + '/?lang=en', { waitUntil: 'domcontentloaded' });
  const row = `tr[data-href="/address/${wallet.address}"]`;
  await page.locator('.home-split ' + row).waitFor();
  assert.match(await page.locator('.home-split ' + row).textContent(), /Example Pool.*PPLNS/s);
  await page.goto(base + '/pools?lang=en');
  const split = page.locator('.split-card ' + row);
  assert.equal(await split.locator('td').last().innerText(), '—');
  assert.match(await split.innerText(), /Example Pool.*PPLNS/s);
  assert.match(await page.locator('.stratum-card').innerText(), /PPLNS · Fee —/);
  await page.goto(base + '/mining?lang=en');
  await page.locator('#mine-pools label').filter({ hasText: wallet.name }).click();
  assert.match(await page.locator('#mine-run').innerText(), /internal address.*for payouts only/s);
  assert.equal(await page.locator('#mine-run a').getAttribute('href'), wallet.website);
  assert.deepEqual(errors, []);
});

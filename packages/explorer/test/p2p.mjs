// The P2P page in real Chromium: a real node, the real P2PExchange, offers and completed trades.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { WEI, makeChain } from '../../bridge/test/helpers/chains.js';

const here = dirname(fileURLToPath(import.meta.url));
const [seller, buyer, admin] = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
const A = makeChain(52413n, 'aether', [seller, buyer, admin], { staticDir: join(here, '..', 'public') });
const BNB = 56n;
const USDT = '0x55d398326f99059fF775485246999027B3197955';
const USD = 10n ** 18n;
const shots = process.env.P2P_SHOTS;

let failed = 0;
let page;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`[OK  ] ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}`);
    if (page) console.log('Stránka:', await page.evaluate(() => document.getElementById('app').innerText.slice(0, 400)).catch(() => ''));
  }
};

let browser;
try {
  await A.start();
  A.state.clock = Math.max(A.state.clock, Math.floor(Date.now() / 1000) - 6 * 3600);   // offers and the 24 h figures are judged by the visitor's clock
  await A.mine();
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { if (!localStorage.getItem('aether.lang')) localStorage.setItem('aether.lang', 'cs'); });
  let deployments = {};
  await page.route('**/deployments.json', (r) => r.fulfill({ json: deployments }));
  const url = `http://127.0.0.1:${A.node.rpc.port}`;
  const go = async (path) => {
    await page.goto(`${url}${path}`);
    await page.locator('#app h1').first().waitFor();
    await page.waitForFunction(() => !document.querySelector('#app .skel'));
    await page.waitForTimeout(200);
  };

  await step('without a deployment the page offers to deploy the contract', async () => {
    await go('/p2p');
    assert.ok(await page.locator('#p2p-deploy').isVisible());
  });

  const ex = await A.deploy('P2PExchange', admin);
  const as = (w) => ex.connect(A.connect(w));
  const offer = async (w, sells, qu, price, token = USDT) => A.ok(as(w).postOffer(sells, qu * WEI, 0n, price, BNB, token, w.address, A.state.clock + 30 * 86400));
  // Three completed trades with a rising price, one that never finished and open offers on both sides.
  const trade = async (qu, price, finish = true) => {
    const r = await offer(seller, true, qu, price);
    const offerId = ex.interface.parseLog(r.logs[0]).args.id;
    const s = randomBytes(32);
    const hash = `0x${createHash('sha256').update(s).digest('hex')}`;
    await A.ok(as(buyer).take(offerId, qu * WEI, buyer.address, hash));
    const lock = await A.ok(as(seller).lock(buyer.address, ethers.ZeroAddress, qu * WEI, hash, A.state.clock + 6 * 3600, ethers.ZeroHash, { value: qu * WEI }));
    const id = ex.interface.parseLog(lock.logs.find((l) => ex.interface.parseLog(l)?.name === 'Locked')).args.id;
    if (finish) await A.ok(as(buyer).claim(id, ethers.hexlify(s)));
    await A.mine(3600);
  };
  await trade(100n, USD / 200n);
  await trade(50n, USD / 180n);
  await trade(80n, USD / 160n);
  await trade(70n, USD / 100n, false);
  await offer(seller, true, 500n, USD / 150n);
  await offer(seller, true, 300n, USD / 140n);
  await offer(buyer, false, 400n, USD / 170n);
  await offer(seller, true, 10n, 10n ** 9n, '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d');        // another token on the same chain: not on this page
  deployments = { [A.id]: { p2pExchange: ex.target, p2pPairs: [{ chainId: 56, network: 'BNB Chain', token: USDT, symbol: 'USDT', decimals: 18, swap: ethers.ZeroAddress }] } };

  await step('the market shows only completed trades and the open offers', async () => {
    await go('/p2p');
    const text = await page.locator('#app').innerText();
    assert.match(text, /QU \/ USDT/);
    assert.equal(await page.locator('.trades-card tbody tr').count(), 3, 'unfinished trade is not counted');
    const [asks, bids] = await page.locator('.p2p-book .card').all();
    assert.equal(await asks.locator('tbody tr').count(), 2);
    assert.equal(await bids.locator('tbody tr').count(), 1);
    assert.match(await asks.locator('tbody tr').first().innerText(), /0,00666|0,0066/, 'cheapest ask first');
    assert.ok(await page.locator('#p2p-plot svg').count() > 0, 'chart is drawn');
    assert.match(await page.locator('.market-price strong').innerText(), /0,00625/);
    if (shots) await page.screenshot({ path: join(shots, 'p2p-desktop.png'), fullPage: true });
  });

  await step('all languages and a narrow screen', async () => {
    for (const [lang, word] of [['en', 'Completed trades'], ['de', 'Abgeschlossene'], ['ja', '完了した取引'], ['ar', 'الصفقات المكتملة']]) {
      await page.evaluate((l) => localStorage.setItem('aether.lang', l), lang);
      await go('/p2p');
      await page.locator('h2', { hasText: word }).waitFor();
    }
    await page.evaluate(() => localStorage.setItem('aether.lang', 'cs'));
    await page.setViewportSize({ width: 390, height: 800 });
    await go('/p2p');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'přetéká');
    if (shots) await page.screenshot({ path: join(shots, 'p2p-mobile.png'), fullPage: true });
  });

  await step('the page reports no error', async () => assert.deepEqual(errors, []));
} finally {
  await browser?.close().catch(() => {});
  await A.stop().catch(() => {});
}
console.log(failed ? 'Selhalo.' : 'Vše prošlo.');
process.exit(failed ? 1 : 0);

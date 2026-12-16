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
  A.state.clock = Math.max(A.state.clock, Math.floor(Date.now() / 1000) - 16 * 3600);   // offers and the 24 h figures are judged by the visitor's clock
  await A.mine();
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // A page of 4 logs makes the page read the trade history in several calls, as it does with thousands of trades.
  await page.addInitScript(() => { window.AETHER_TEST_P2P_PAGE = 4; if (!localStorage.getItem('aether.lang')) localStorage.setItem('aether.lang', 'cs'); });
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
  // Sales hold their QU in the exchange; a purchase names a deposit on the other chain (unknown here: no RPC of that chain).
  const offer = async (w, sells, qu, price, token = USDT) => A.ok(sells
    ? as(w).postSellOffer(qu * WEI, 0n, price, BNB, token, w.address, A.state.clock + 30 * 86400, { value: qu * WEI })
    : as(w).postBuyOffer(qu * WEI, 0n, price, BNB, token, w.address, A.state.clock + 30 * 86400, 1n));
  // Three completed trades with a rising price, one that never finished and open offers on both sides.
  const trade = async (qu, price, finish = true, quick = false) => {
    const r = await offer(seller, true, qu, price);
    const offerId = ex.interface.parseLog(r.logs[0]).args.id;
    const s = randomBytes(32);
    const hash = `0x${createHash('sha256').update(s).digest('hex')}`;
    const taken = await A.ok(as(buyer).take(offerId, qu * WEI, buyer.address, hash));
    const tradeId = ex.interface.parseLog(taken.logs[0]).args.id;
    const lock = await A.ok(as(seller).lockFromOffer(tradeId, A.state.clock + 6 * 3600, ethers.ZeroHash));
    const id = ex.interface.parseLog(lock.logs.find((l) => ex.interface.parseLog(l)?.name === 'Locked')).args.id;
    if (finish || quick) await A.ok(as(buyer).claim(id, ethers.hexlify(s)));
    if (!quick) await A.mine(3600);
  };
  // Prices per hour and trade: rising with dips, so candles go both ways.
  const prices = [[200n, 190n], [185n], [195n, 180n, 175n], [170n], [178n, 172n], [165n], [168n, 160n], [158n], [162n, 155n], [150n], [152n, 148n], [145n], [150n, 160n]];
  for (const hour of prices) {
    for (const p of hour) await trade(20n + (p % 7n) * 10n, USD / p, false, true);
    await A.mine(3600);
  }
  await trade(70n, USD / 100n, false);
  await offer(seller, true, 500n, USD / 150n);
  await offer(seller, true, 300n, USD / 140n);
  await offer(buyer, false, 400n, USD / 170n);
  // A deep book: 20 sell levels (two offers at each of the first five) and an offer that gets cancelled.
  for (let i = 0n; i < 20n; i++) await offer(seller, true, 10n + i, USD / (139n - i));
  for (let i = 0n; i < 5n; i++) await offer(buyer, true, 5n, USD / (139n - i));
  // An offer cannot be cancelled; one that expired is closed by anyone and leaves the book.
  const gone = await A.ok(as(seller).postSellOffer(WEI, 0n, USD / 300n, BNB, USDT, seller.address, A.state.clock + 1800, { value: WEI }));
  await A.mine(3600);
  await A.ok(as(admin).closeExpired(ex.interface.parseLog(gone.logs[0]).args.id));
  await offer(seller, true, 10n, 10n ** 9n, '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d');        // another token on the same chain: not on this page
  deployments = { [A.id]: { p2pExchange: ex.target, p2pPairs: [{ chainId: 56, network: 'BNB Chain', token: USDT, symbol: 'USDT', decimals: 18, swap: ethers.ZeroAddress }] } };

  await step('the market shows only completed trades and the open offers', async () => {
    await go('/p2p');
    const text = await page.locator('#app').innerText();
    assert.match(text, /QU \/ USDT/);
    assert.equal(await page.locator('#p2p-done tbody tr').count(), 21, 'all 21 completed trades, read in pages of 4');
    const stats = await page.locator('.mk-stats').innerText(); assert.match(stats, /Obchody: 21/, `unfinished trade is not counted: ${stats}`);
    const asks = page.locator('.ob-list.asks');
    const bids = page.locator('.ob-list.bids');
    assert.equal(await asks.locator('.ob-row').count(), 15, 'the first 15 price levels');
    assert.equal(await bids.locator('.ob-row').count(), 1);
    // Sells are listed from the highest price down: the cheapest one is last, just above the middle of the book.
    assert.match(await asks.locator('.ob-row').last().innerText(), /^0,00666667\s+500\s/, 'cheapest ask next to the spread, the cancelled one is gone');
    assert.match(await page.locator('.p2p-book .pc-meta').innerText(), /^27 prodej · 1 nákup$/);
    const twice = asks.locator('.ob-row', { hasText: /^0,00719424/ });
    assert.match(await twice.innerText(), /^0,00719424\s+15\s+0,1079$/, 'two offers at one price are one level');
    assert.match(await twice.getAttribute('title'), /^Nabídek: 2 · /, 'the level says how many offers it joins');
    // The bar behind a level is the depth of the book up to its price: the whole shown depth at the top, less toward the middle.
    const depth = await asks.locator('.ob-row').evaluateAll((rows) => rows.map((r) => parseFloat(r.style.getPropertyValue('--d'))));
    assert.equal(depth[0], 100, `the shown level farthest from the middle has the whole depth: ${depth}`);
    assert.ok(depth.every((d, i) => !i || d < depth[i - 1]), `the depth shrinks toward the middle: ${depth}`);
    await asks.locator('[data-expand]').click();
    assert.equal(await page.locator('.ob-list.asks .ob-row').count(), 22, 'show all: 22 levels');
    const up = await page.locator('#p2p-plot rect.candle.up:not(.vol)').count();
    const down = await page.locator('#p2p-plot rect.candle.down:not(.vol)').count();
    assert.ok(up > 0 && down > 0 && up + down >= 13 && up + down <= 15, `candles: ${up} up, ${down} down`);
    assert.match(await page.locator('.mk-price strong').innerText(), /0,00625/);
    await page.click('[data-interval="14400"]');
    assert.ok(await page.locator('#p2p-plot rect.candle:not(.vol)').count() < up + down, '4H candles join hours');
    await page.click('[data-interval="3600"]');
    if (shots) await page.screenshot({ path: join(shots, 'p2p-desktop.png'), fullPage: true });
  });

  await step('a new trade shows up without reloading the page', async () => {
    await trade(30n, USD / 120n, true, true);
    await A.mine();
    await page.waitForFunction(() => document.querySelector('.mk-price strong')?.textContent.includes('0,00833'), null, { timeout: 20000 });
  });

  await step('a sale holds its QU in the exchange: a wallet cannot offer more than it sends', async () => {
    const poor = ethers.Wallet.createRandom();
    await A.ok(A.connect(admin).sendTransaction({ to: poor.address, value: 5n * WEI }));
    await assert.rejects(as(poor).postSellOffer(1000n * WEI, 0n, USD / 400n, BNB, USDT, poor.address, A.state.clock + 30 * 86400, { value: 4n * WEI }));
    const before = await A.provider.getBalance(ex.target);
    await A.ok(as(poor).postSellOffer(4n * WEI, 0n, USD / 400n, BNB, USDT, poor.address, A.state.clock + 30 * 86400, { value: 4n * WEI }));
    assert.equal(await A.provider.getBalance(ex.target) - before, 4n * WEI);
    await go('/p2p');
    assert.match(await page.locator('.ob-list.asks .ob-row').last().innerText(), /^0,0025\s+4\s/, 'the offer is in the book with what it holds');
  });

  await step('all languages and a narrow screen', async () => {
    for (const [lang, word] of [['en', 'P2P market'], ['de', 'P2P-Markt'], ['ja', 'P2Pマーケット'], ['ar', 'سوق P2P']]) {
      await page.evaluate((l) => localStorage.setItem('aether.lang', l), lang);
      await go('/p2p');
      await page.locator('h1', { hasText: word }).waitFor();
      await page.locator('.p2p-book .ob-row').first().waitFor();
    }
    await page.evaluate(() => localStorage.setItem('aether.lang', 'cs'));
    await page.setViewportSize({ width: 390, height: 800 });
    await go('/p2p');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'přetéká');
    if (shots) await page.screenshot({ path: join(shots, 'p2p-mobile.png'), fullPage: true });
  });

  await step('in the app the page takes the app\'s look and fonts, on the website and on other pages it keeps its own', async () => {
    await page.setViewportSize({ width: 1040, height: 800 });
    const look = () => page.evaluate(async () => {
      await document.fonts.ready;
      const sora = [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Sora' && f.status === 'loaded');
      return { hive: document.body.classList.contains('hive'), bg: getComputedStyle(document.body).backgroundColor, sora };
    });
    await go('/p2p');
    assert.deepEqual(await look(), { hive: false, bg: 'rgb(244, 246, 249)', sora: false });
    await go('/p2p?embedded=1');
    assert.deepEqual(await look(), { hive: true, bg: 'rgb(233, 235, 238)', sora: true });
    await go('/blocks?embedded=1');
    assert.equal((await look()).hive, false);
  });

  await step('the page reports no error', async () => assert.deepEqual(errors, []));
} finally {
  await browser?.close().catch(() => {});
  await A.stop().catch(() => {});
}
console.log(failed ? 'Selhalo.' : 'Vše prošlo.');
process.exit(failed ? 1 : 0);

// /p2p on the public Explorer (p2pMarket: false in config.js) in real Chromium with two real chains: no order book, chart, or
// offer form, while a trade started before is finished, expired offers and deposits are taken back, and the previous
// exchange stays reachable. The same browsers first use the full page, as visitors did before the market left the website.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { WEI, makeChain } from '../../bridge/test/helpers/chains.js';

const here = dirname(fileURLToPath(import.meta.url));
const [seller, buyer, admin] = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
const A = makeChain(52416n, 'aether', [seller, buyer, admin], { staticDir: join(here, '..', 'public') });
const B = makeChain(52417n, 'bnb', [seller, buyer, admin]);
const USD = 10n ** 18n;
const DAY = 86400;
const shots = process.env.P2P_SHOTS;

let failed = 0;
const pages = {};
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`[OK  ] ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}`);
    for (const [who, p] of Object.entries(pages)) console.log(`${who}:`, await p.evaluate(() => document.getElementById('app')?.innerText.slice(0, 600)).catch(() => ''));
  }
};

let browser;
let stopping = false;
let beat = null;
try {
  await A.start();
  await B.start();
  const now = Math.floor(Date.now() / 1000);
  A.state.clock = Math.max(A.state.clock, now - 60);
  B.state.clock = Math.max(B.state.clock, now - 60);
  await A.mine();
  await B.mine();
  const ex = await A.deploy('P2PExchange', admin);
  const exBefore = await A.deploy('P2PExchange', admin);
  const vault = await B.deploy('P2PVault', admin);
  const usdt = await B.deploy('StableToken', admin, 'Tether USD', 'USDT', 18, admin.address);
  await B.ok(usdt.configureMinter(admin.address, 10n ** 30n));
  await B.ok(usdt.mint(buyer.address, 100n * USD));
  const deployments = {
    [A.id]: { p2pExchange: ex.target, p2pPrevious: exBefore.target, p2pPairs: [{ chainId: Number(B.id), network: 'BNB Chain', token: usdt.target, symbol: 'USDT', decimals: 18, swap: vault.target, rpc: `http://127.0.0.1:${B.node.rpc.port}`, currency: { name: 'BNB', symbol: 'BNB', decimals: 18 } }] },
  };
  const until = () => A.state.clock + DAY;
  const asSeller = (c) => c.connect(A.connect(seller));
  // The seller's offers: one that is taken below, and one on the previous exchange.
  await A.ok(asSeller(ex).postSellOffer(1000n * WEI, 0n, USD / 200n, B.id, usdt.target, seller.address, until(), { value: 1000n * WEI }));
  await A.ok(asSeller(exBefore).postSellOffer(50n * WEI, 0n, USD / 200n, B.id, usdt.target, seller.address, until(), { value: 50n * WEI }));
  // The buyer's coins on the other chain: 4 USDT behind a buy offer and 3 USDT in a deposit whose offer was never posted.
  const there = B.connect(buyer);
  await B.ok(usdt.connect(there).approve(vault.target, 7n * USD));
  const depositOf = async (amount) => {
    const r = await B.ok(vault.connect(there).deposit(usdt.target, amount, until()));
    return r.logs.map((l) => { try { return vault.interface.parseLog(l); } catch { return null; } }).find((x) => x?.name === 'Deposited').args.id;
  };
  const backing = await depositOf(4n * USD);
  const loose = await depositOf(3n * USD);
  const { unlockAt } = await vault.getDeposit(backing);
  await A.ok(ex.connect(A.connect(buyer)).postBuyOffer(1000n * WEI, 0n, USD / 250n, B.id, usdt.target, buyer.address, unlockAt, backing));

  // Advance simulated chain time by the target interval. One-second blocks
  // drive the local difficulty up until the test stops making timely blocks.
  beat = (async () => {
    while (!stopping) {
      await A.mine(15);
      await B.mine(15);
      await new Promise((r) => { setTimeout(r, 400); });
    }
  })();

  const sides = { [A.id]: A, [B.id]: B };
  const rpc = async (side, method, params) => (await fetch(`http://127.0.0.1:${side.node.rpc.port}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
  browser = await chromium.launch();
  const errors = [];
  const base = `http://127.0.0.1:${A.node.rpc.port}`;
  let market = true;
  const open = async (who, w) => {
    let active = A.id;
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
    page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
    if (w) {
      await page.exposeFunction('walletBridge', async (method, params = []) => {
        switch (method) {
          case 'eth_accounts':
          case 'eth_requestAccounts': return { result: [w.address] };
          case 'eth_chainId': return { result: ethers.toQuantity(active) };
          case 'wallet_switchEthereumChain': active = BigInt(params[0].chainId); return { result: null };
          case 'eth_sendTransaction': {
            const { from: _from, gas, ...tx } = params[0];
            try {
              return { result: (await w.connect(sides[active].provider).sendTransaction({ ...tx, gasLimit: gas })).hash };
            } catch (e) { return { error: { code: -32000, message: e.shortMessage ?? e.message, data: e.data } }; }
          }
          default: return rpc(sides[active], method, params);
        }
      });
      await page.addInitScript(() => {
        localStorage.setItem('aether.wallet', 'injected');
        window.AETHER_TEST_BELL_MS = 2000;
        window.ethereum = {
          async request({ method, params }) {
            const r = await window.walletBridge(method, params);
            if (r.error) throw Object.assign(new Error(r.error.message), r.error);
            return r.result;
          },
          on() {}, removeListener() {},
        };
      });
    }
    await page.addInitScript(() => { if (!localStorage.getItem('aether.lang')) localStorage.setItem('aether.lang', 'en'); });
    await page.route('**/deployments.json', (r) => r.fulfill({ json: deployments }));
    await page.route('**/config.js*', async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: `${await res.text()}\nwindow.AETHER_CONFIG.p2pMarket = ${market};` });
    });
    await page.goto(`${base}/p2p`);
    pages[who] = page;
    return page;
  };
  const S = await open('seller', seller);
  const K = await open('buyer', buyer);
  const mine = (p) => p.locator('#p2p-mine');
  const button = (p, name) => mine(p).getByRole('button', { name });
  const says = (p, re, timeout = 60000) => mine(p).getByText(re).or(mine(p).getByTitle(re)).or(p.locator('#toasts').getByText(re)).first().waitFor({ timeout });
  const noMarket = async (p) => {
    for (const sel of ['#p2p-market', '#p2p-lists', '#p2p-act', '#p2p-form', '#p2p-how', '#p2p-videos', '#p2p-done', '.ob-row', 'video']) assert.equal(await p.locator(sel).count(), 0, sel);
    assert.equal(await p.locator('.main-nav a[href="/p2p"], .app-footer a[href="/p2p"]').count(), 0, 'no link in the menu and the footer');
  };

  await step('where the market runs, the page has the order book and the menu links it; the buyer takes 400 QU', async () => {
    await K.locator('#p2p-form').waitFor();
    assert.equal(await K.locator('.main-nav a[href="/p2p"]').count(), 1);
    await K.locator('.ob-list.asks .ob-row').first().click();
    const dialog = K.locator('.p2p-take');
    await dialog.locator('[name=amount]').fill('400');
    await dialog.getByRole('button', { name: /Buy d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    await button(K, 'Lock USDT').waitFor({ timeout: 30000 });
  });

  market = false;
  await step('without the market a visitor sees only what /p2p is still for', async () => {
    const V = await open('visitor', null);
    await V.locator('h1', { hasText: 'My P2P trades' }).waitFor();
    await mine(V).getByText(/Connect the wallet you traded with/).waitFor();
    await noMarket(V);
    if (shots) await V.screenshot({ path: join(shots, 'only-visitor.png'), fullPage: true });
    await V.goto(`${base}/token/qu`);
    await V.locator('.metric-grid').waitFor();
    assert.equal(await V.locator('#app a[href="/p2p"]').count(), 0, 'the QU page does not lead to a market');
    if (shots) await V.screenshot({ path: join(shots, 'only-qu.png'), fullPage: true });
    for (const lang of ['cs', 'de', 'es', 'fr', 'ja', 'zh', 'ar']) {
      await V.evaluate((l) => localStorage.setItem('aether.lang', l), lang);
      await V.goto(`${base}/p2p`);
      await mine(V).waitFor();
      assert.doesNotMatch(await V.locator('#app').innerText(), /My P2P trades|no longer on this website|p2p\./, lang);
    }
    await V.setViewportSize({ width: 390, height: 800 });
    await V.reload();
    await mine(V).waitFor();
    assert.ok(await V.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'a narrow screen overflows');
  });

  await step('the trade that was running is finished from both sides', async () => {
    await Promise.all([S.reload(), K.reload()]);
    await button(K, 'Lock USDT').click({ timeout: 30000 });
    await noMarket(K);
    await says(S, /The buyer locked 2 USDT for you|buyer locked 2 USDT/);
    // The bell is the way here now that the menu has no link.
    await S.locator('#bell-badge:not([hidden])').waitFor({ timeout: 20000 });
    await S.goto(`${base}/`);
    await S.locator('#bell-badge:not([hidden])').waitFor({ timeout: 20000 });
    await S.click('#bell-btn');
    await S.locator('#bell-pop .bell-item.act').click();
    await button(S, /Lock d?QU/).waitFor({ timeout: 30000 });
    await noMarket(S);
    if (shots) await S.screenshot({ path: join(shots, 'only-seller.png'), fullPage: true });
    await button(S, /Lock d?QU/).click();
    await button(K, /Claim d?QU/).click({ timeout: 60000 });
    await button(S, 'Claim USDT').click({ timeout: 60000 });
    await says(S, /2 USDT is in your wallet/);
    assert.equal(await usdt.balanceOf(seller.address), 2n * USD);
  });

  await step('expired offers and deposits go back to their owners, also from the previous exchange', async () => {
    assert.equal(await button(S, 'Take back').count(), 0, 'nothing to take back before the offer expires');
    A.state.clock += 2 * DAY;
    B.state.clock += 2 * DAY;
    await new Promise((r) => { setTimeout(r, 1500); });
    // The page offers a deposit once the visitor's own clock is past its unlock time.
    await K.clock.setFixedTime(new Date(Date.now() + 2 * DAY * 1000));
    await Promise.all([S.reload(), K.reload()]);
    await button(S, 'Take back').click({ timeout: 30000 });
    await button(K, 'Take back').waitFor({ timeout: 30000 });
    if (shots) await K.screenshot({ path: join(shots, 'only-buyer.png'), fullPage: true });
    await mine(K).locator(`[data-withdraw="${loose}"]`).click();
    for (let i = 0; i < 100 && (await vault.getDeposit(loose)).amount > 0n; i += 1) await new Promise((r) => { setTimeout(r, 300); });
    assert.equal((await vault.getDeposit(loose)).amount, 0n, 'the deposit without an offer is withdrawn');
    await K.reload();
    await button(K, 'Take back').click({ timeout: 30000 });
    for (let i = 0; i < 100 && (await vault.getDeposit(backing)).amount > 0n; i += 1) await new Promise((r) => { setTimeout(r, 300); });
    assert.equal(await usdt.balanceOf(buyer.address), 98n * USD, 'all but the 2 USDT paid');
    for (let i = 0; i < 100 && await A.provider.getBalance(ex.target) > 0n; i += 1) await new Promise((r) => { setTimeout(r, 300); });
    assert.equal(await A.provider.getBalance(ex.target), 0n);

    await S.locator('#p2p-previous a').click();
    await S.getByText(/finish your trades and cancel your offers here/).waitFor();
    await noMarket(S);
    await button(S, 'Take back').click({ timeout: 30000 });
    for (let i = 0; i < 100 && await A.provider.getBalance(exBefore.target) > 0n; i += 1) await new Promise((r) => { setTimeout(r, 300); });
    assert.equal(await A.provider.getBalance(exBefore.target), 0n);
  });

  await step('the pages report no error', async () => assert.deepEqual(errors, []));
} finally {
  stopping = true;
  await beat?.catch(() => {});
  await browser?.close().catch(() => {});
  await A.stop().catch(() => {});
  await B.stop().catch(() => {});
}
console.log(failed ? 'Selhalo.' : 'Vše prošlo.');
process.exit(failed ? 1 : 0);

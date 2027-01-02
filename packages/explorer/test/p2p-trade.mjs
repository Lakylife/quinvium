// A whole P2P trade in real Chromium: two real chains (Quinvium and a second one standing in for BNB Chain),
// a seller and a buyer, each in their own browser with their own wallet. Everything goes through the page's buttons.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { WEI, makeChain } from '../../bridge/test/helpers/chains.js';

const here = dirname(fileURLToPath(import.meta.url));
const [seller, buyer, admin] = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
// A buyer with USDT and BNB but not a single QU: the page asks for a little QU before the trade and before the claim.
const poor = ethers.Wallet.createRandom();
const A = makeChain(52414n, 'aether', [seller, buyer, admin], { staticDir: join(here, '..', 'public') });
const B = makeChain(52415n, 'bnb', [seller, buyer, admin]);
const USD = 10n ** 18n;
const HOUR = 3600;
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
    for (const [who, p] of Object.entries(pages)) console.log(`${who}:`, await p.evaluate(() => document.getElementById('p2p-act')?.innerText.slice(0, 600)).catch(() => ''));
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
  // P2PVault: AtomicSwap with the deposits that pay for buy offers.
  const swapB = await B.deploy('P2PVault', admin);
  const usdt = await B.deploy('StableToken', admin, 'Tether USD', 'USDT', 18, admin.address);
  await B.ok(usdt.configureMinter(admin.address, 10n ** 30n));
  await B.ok(usdt.mint(buyer.address, 100n * USD));
  await B.ok(usdt.mint(poor.address, 100n * USD));
  await B.ok(B.connect(admin).sendTransaction({ to: poor.address, value: ethers.parseEther('1') }));
  const deployments = {
    [A.id]: { p2pExchange: ex.target, p2pPairs: [{ chainId: Number(B.id), network: 'BNB Chain', token: usdt.target, symbol: 'USDT', decimals: 18, swap: swapB.target, rpc: `http://127.0.0.1:${B.node.rpc.port}`, currency: { name: 'BNB', symbol: 'BNB', decimals: 18 } }] },
  };

  // Blocks keep coming on both chains, one target interval of chain time each.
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
  const open = async (who, w) => {
    let active = A.id;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
    await page.exposeFunction('walletBridge', async (method, params = []) => {
      switch (method) {
        case 'eth_accounts':
        case 'eth_requestAccounts': return { result: [w.address] };
        case 'eth_chainId': return { result: ethers.toQuantity(active) };
        case 'wallet_switchEthereumChain': active = BigInt(params[0].chainId); return { result: null };
        case 'eth_signTypedData_v4': {
          const { domain, types, message } = JSON.parse(params[1]);
          delete types.EIP712Domain;
          return { result: await w.signTypedData(domain, types, message) };
        }
        case 'eth_sendTransaction': {
          const { from: _from, gas, ...tx } = params[0];
          try {
            const sent = await w.connect(sides[active].provider).sendTransaction({ ...tx, gasLimit: gas });
            return { result: sent.hash };
          } catch (e) { return { error: { code: -32000, message: e.shortMessage ?? e.message, data: e.data } }; }
        }
        default: return rpc(sides[active], method, params);
      }
    });
    await page.addInitScript(() => {
      if (!localStorage.getItem('aether.lang')) localStorage.setItem('aether.lang', 'cs');
      localStorage.setItem('aether.wallet', 'injected');
      window.AETHER_TEST_BELL_MS = 2000;   // the bell reads the chain every minute; here every two seconds
      window.ethereum = {
        async request({ method, params }) {
          const r = await window.walletBridge(method, params);
          if (r.error) throw Object.assign(new Error(r.error.message), r.error);
          return r.result;
        },
        on() {}, removeListener() {},
      };
    });
    await page.route('**/deployments.json', (r) => r.fulfill({ json: deployments }));
    await page.goto(`http://127.0.0.1:${A.node.rpc.port}/p2p`);
    await page.locator('#p2p-form').waitFor();
    pages[who] = page;
    return { page, chain: () => active };
  };
  const S = await open('prodávající', seller);
  const K = await open('kupující', buyer);
  const mine = (p) => p.locator('#p2p-mine');
  const button = (p, name) => mine(p).getByRole('button', { name });
  // A step's progress and result are notifications in the corner; an ended trade is a row of the history, its story in the row's title.
  const waitText = (p, re, timeout = 30000) => mine(p).getByText(re).or(mine(p).getByTitle(re)).or(p.locator('#toasts').getByText(re)).first().waitFor({ timeout });

  await step('the seller posts an offer of 1000 QU at 0.005 USDT', async () => {
    const f = S.page.locator('#p2p-form');
    await f.locator('[name=amount]').fill('1000');
    await f.locator('[name=price]').fill('0,005');
    await f.locator('details.adv summary').click();
    await f.locator('[name=min]').fill('100');
    assert.match(await S.page.locator('#p2p-total').innerText(), /Dostanete 5 USDT/);
    await S.page.click('#p2p-post');
    await S.page.locator('.txn-toast').getByText('Nabídka je v knize nabídek.').waitFor({ timeout: 30000 });
    await mine(S.page).getByText('Moje nabídky').waitFor();
    const o = (await ex.userOffers(seller.address, ethers.MaxUint256, 5n))[0];
    assert.equal(o.length, 1);
    const offer = await ex.getOffer(o[0]);
    assert.equal(offer.price, USD / 200n);
    assert.equal(offer.minAmount, 100n * WEI);
    assert.equal(offer.counterChainId, B.id);
    assert.equal(await A.provider.getBalance(ex.target), 1000n * WEI, 'the offer holds its QU in the exchange');
    assert.match(await mine(S.page).locator('[data-trade^=o]').innerText(), /Zamčeno/, 'the offer says it is locked and has no cancel button');
    assert.equal(await mine(S.page).getByRole('button', { name: 'Zrušit' }).count(), 0);
  });

  await step('Max fills the amount: all QU less the fees when selling, what the USDT pays for when buying; the button keeps the site colour', async () => {
    const f = K.page.locator('#p2p-form');
    const amount = () => f.locator('[name=amount]').inputValue();
    const colour = () => K.page.evaluate(() => getComputedStyle(document.getElementById('p2p-post')).backgroundColor);
    await f.locator('#p2p-max').click();
    await K.page.waitForFunction(() => document.querySelector('#p2p-form [name=amount]').value !== '');
    const all = await A.provider.getBalance(buyer.address) - 2n * 10n ** 16n;
    assert.equal(ethers.parseEther(await amount()), all - (all % 10n ** 12n));
    assert.match(await K.page.locator('#p2p-bal').innerText(), /d?QU$/);
    assert.equal(await colour(), 'rgb(11, 107, 203)');
    await f.locator('[data-side=buy]').click();
    await f.locator('[name=price]').fill('0,005');
    await f.locator('#p2p-max').click();
    await K.page.waitForFunction(() => document.querySelector('#p2p-form [name=amount]').value === '20000');
    assert.equal(await K.page.locator('#p2p-bal').innerText(), '100 USDT');
    assert.equal(await colour(), 'rgb(11, 107, 203)');
    assert.match(await K.page.locator('#p2p-total').innerText(), /^Zaplatíte 100 USDT a dostanete 20\s000 d?QU$/);
  });

  await step('an offer above the balance is refused before the wallet is asked', async () => {
    const f = K.page.locator('#p2p-form');
    const count = await A.provider.send('eth_getTransactionCount', [buyer.address, 'latest']);
    await f.locator('[name=amount]').fill('20001');
    await K.page.click('#p2p-post');
    await K.page.locator('.txn-toast').getByText(/nejvýš 20\s000 d?QU/).last().waitFor({ timeout: 10000 });
    await f.locator('[data-side=sell]').click();
    await f.locator('[name=amount]').fill('1000000');
    await K.page.click('#p2p-post');
    await K.page.locator('.txn-toast').getByText(/nejvýš 9\s\d{3}(,\d+)? d?QU/).last().waitFor({ timeout: 10000 });
    assert.equal(await A.provider.send('eth_getTransactionCount', [buyer.address, 'latest']), count, 'nothing was sent');
    await f.locator('[name=amount]').fill('');
  });

  const quBefore = await A.provider.getBalance(buyer.address);
  await step('the buyer clicks the price, takes 400 QU and locks 2 USDT on the other chain', async () => {
    await K.page.reload();
    const row = K.page.locator('.ob-list.asks .ob-row').first();
    await row.waitFor();
    // A book with few offers is only as tall as they are, also beside the taller form: no empty band above or below them.
    const band = await K.page.evaluate(() => [...document.querySelectorAll('.p2p-book .ob-list')].map((list) => {
      const css = getComputedStyle(list);
      const inside = list.lastElementChild.getBoundingClientRect().bottom - list.firstElementChild.getBoundingClientRect().top;
      return Math.round(list.getBoundingClientRect().height - inside - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom));
    }));
    assert.deepEqual(band, [0, 0], `empty band in the sell and buy offers, px: ${band}`);
    const height = (sel) => K.page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().height);
    assert.ok(await height('.p2p-book') < await height('.p2p-act > .card'), 'the book is not stretched to the height of the form');
    await row.click();
    const dialog = K.page.locator('.p2p-take');
    await dialog.locator('[name=amount]').fill('400');
    assert.match(await dialog.locator('[data-total]').innerText(), /Zaplatíte 2 USDT a dostanete 400 d?QU/);
    await dialog.getByRole('button', { name: /Koupit d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    await waitText(K.page, /Krok 2 ze 3/);
    await mine(K.page).getByText('Tajný klíč je jen v tomto prohlížeči').waitFor();
    await button(K.page, 'Zamknout USDT').click();
    await waitText(K.page, /Čeká se, až prodávající zamkne d?QU/, 60000);
    await mine(K.page).locator('[data-refund-route]').filter({ hasText: /vrátit do peněženky/ }).first().waitFor();
    if (shots) await mine(K.page).locator('.pt').first().screenshot({ path: join(shots, 'p2p-card-buyer.png') });
    assert.equal(K.chain(), A.id, 'the wallet is back on Quinvium');
    assert.equal(await usdt.balanceOf(swapB.target), 2n * USD);
    const [[id]] = await ex.userTrades(buyer.address, ethers.MaxUint256, 1n);
    assert.notEqual((await ex.getTrade(id)).counterLockId, ethers.ZeroHash);
  });

  await step('the seller sees the checked USDT lock and locks 400 QU', async () => {
    await waitText(S.page, /Kupující zamkl 2 USDT pro vás/, 30000);
    if (shots) await S.page.screenshot({ path: join(shots, 'p2p-seller.png'), fullPage: true });
    // The bell in the header counts the trade that waits for the seller and names what to do.
    await S.page.locator('#bell-badge:not([hidden])').waitFor({ timeout: 20000 });
    assert.equal(await S.page.locator('#bell-badge').innerText(), '1');
    await S.page.click('#bell-btn');
    await S.page.locator('#bell-pop .bell-item.act').getByText(/Kupující pro vás zamkl 2 USDT/).waitFor();
    if (shots) await S.page.screenshot({ path: join(shots, 'p2p-bell.png') });
    await S.page.keyboard.press('Escape');
    // The card shows the stage: reserved and USDT locked are done, locking QU is now.
    assert.equal(await mine(S.page).locator('.pt-steps li.done').count(), 2);
    assert.match(await mine(S.page).locator('.pt-steps li.now').innerText(), /d?QU zamčeno/);
    await button(S.page, /Zamknout d?QU/).click();
    await S.page.locator('.txn-toast').first().waitFor({ timeout: 30000 });
    if (shots) { await S.page.waitForTimeout(400); await S.page.screenshot({ path: join(shots, 'p2p-toast.png') }); }
    await waitText(S.page, /Čeká se, až kupující vyzvedne d?QU/, 30000);
  });

  await step('the buyer claims the QU with the secret', async () => {
    await button(K.page, /Vyzvednout d?QU/).click({ timeout: 30000 });
    await waitText(K.page, /Hotovo, 400 d?QU je ve vaší peněžence/, 30000);
    const got = await A.provider.getBalance(buyer.address) - quBefore;
    assert.ok(got > 399n * WEI && got <= 400n * WEI, `buyer got ${ethers.formatEther(got)} QU`);
  });

  await step('without BNB for the fee the seller is told so before the wallet tries the claim', async () => {
    const fee = await B.provider.getFeeData();
    const price = fee.maxFeePerGas ?? fee.gasPrice;
    const bnb = await B.provider.getBalance(seller.address);
    // The block loop is running. B.ok starts an extra miner and can race that loop.
    const drain = await B.connect(seller).sendTransaction({
      to: admin.address, value: bnb - 21000n * price - 1000n, gasLimit: 21000n,
      maxFeePerGas: price, maxPriorityFeePerGas: 0n,
    });
    const low = await drain.wait(2, 30000);
    assert.equal(low?.status, 1);
    assert.ok(await B.provider.getBalance(seller.address, low.blockNumber) <= 10n ** 15n);
    await button(S.page, 'Vyzvednout USDT').click({ timeout: 30000 });
    await waitText(S.page, /Na poplatek za síť BNB Chain potřebujete asi/, 30000);
    assert.equal(await usdt.balanceOf(seller.address), 0n);
    const topUp = await B.connect(admin).sendTransaction({ to: seller.address, value: ethers.parseEther('1') });
    const funded = await topUp.wait(2, 30000);
    assert.equal(funded?.status, 1);
    assert.ok(await B.provider.getBalance(seller.address, funded.blockNumber) >= ethers.parseEther('1'));
  });

  await step('the seller claims the USDT on the other chain with the revealed secret', async () => {
    await button(S.page, 'Vyzvednout USDT').click({ timeout: 30000 });
    try {
      await waitText(S.page, /Hotovo, 2 USDT je ve vaší peněžence na síti BNB Chain/, 60000);
    } catch (error) {
      console.error('Seller token balance after claim', String(await usdt.balanceOf(seller.address)));
      console.error('Seller status', await S.page.locator('#toasts, #p2p-mine').allInnerTexts());
      throw error;
    }
    assert.equal(await usdt.balanceOf(seller.address), 2n * USD);
    assert.equal(S.chain(), A.id);
  });

  await step('the completed trade is on the chart and the offer has 600 QU left', async () => {
    // The seller's own trades are shown first; the completed ones are one click away.
    await S.page.locator('[data-tlist=done]').click();
    await S.page.locator('#p2p-done tbody tr').first().waitFor({ timeout: 20000 });
    assert.equal(await S.page.locator('#p2p-done tbody tr').count(), 1);
    assert.match(await S.page.locator('.mk-price strong').innerText(), /0,005/);
    assert.match(await S.page.locator('.ob-list.asks .ob-row').first().innerText(), /600/);
    await S.page.locator('[data-tlist=mine]').click();
    await mine(S.page).waitFor();
  });

  await step('the seller never locks: after the deadlines the buyer takes the USDT back with one button', async () => {
    await K.page.locator('.ob-list.asks .ob-row').first().click();
    const dialog = K.page.locator('.p2p-take');
    await dialog.getByRole('button', { name: /Koupit d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    await button(K.page, 'Zamknout USDT').click({ timeout: 30000 });
    await waitText(K.page, /Čeká se, až prodávající zamkne d?QU/, 60000);
    const before = await usdt.balanceOf(buyer.address);
    A.state.clock += 5 * HOUR;
    B.state.clock += 13 * HOUR;
    await waitText(K.page, /Rezervace vypršela/, 30000);
    await button(K.page, 'Vrátit USDT').click({ timeout: 30000 });
    await waitText(K.page, /USDT jsou vrácené/, 60000);
    assert.equal(await usdt.balanceOf(buyer.address) - before, 3n * USD);
    // The seller's page offers to give the reservation back to the offer.
    await button(S.page, 'Uvolnit rezervaci').click({ timeout: 30000 });
    await waitText(S.page, /rezervace je uvolněná/, 30000);
    if (shots) await K.page.screenshot({ path: join(shots, 'p2p-buyer.png'), fullPage: true });
  });

  await step('a seller who let a paid trade expire is grey in the book, warned about and listed after one who answers', async () => {
    await K.page.reload();
    const row = K.page.locator('.ob-list.asks .ob-row').first();
    await K.page.locator('.ob-list.asks .ob-row.slow').first().waitFor({ timeout: 30000 });
    await K.page.locator('[data-slow-note]').getByText(/Šedé ceny/).waitFor();
    await row.click();
    const dialog = K.page.locator('.p2p-take');
    await dialog.locator('[data-history].need').getByText(/nechal 1 z posledních 2 zaplacených obchodů vypršet/).waitFor({ timeout: 30000 });
    await dialog.locator('[data-close]').click();
    // Another seller at the same price, with a smaller offer: the level is no longer grey and that offer is chosen.
    const until = BigInt(Number((await A.provider.getBlock('latest')).timestamp) + HOUR);
    await (await ex.postSellOffer(50n * WEI, 0n, USD / 200n, B.id, usdt.target, admin.address, until, { value: 50n * WEI })).wait();
    const other = (await ex.userOffers(admin.address, ethers.MaxUint256, 1n))[0][0];
    await K.page.reload();
    await row.getByText('650').waitFor({ timeout: 30000 });
    await row.click();
    await dialog.locator('[data-resp].need').getByText('QU zamčeno v 1 z 2').waitFor({ timeout: 30000 });
    assert.equal(await dialog.locator('tbody tr').first().getAttribute('data-row'), '1', 'the smaller offer of the seller who answers comes first');
    assert.equal(await dialog.locator('[name=amount]').inputValue(), '50', 'and it is the chosen one');
    assert.equal(await row.evaluate((e) => e.classList.contains('slow')), false);
    if (shots) await K.page.screenshot({ path: join(shots, 'p2p-slow-seller.png'), fullPage: true });
    await dialog.locator('[data-close]').click();
    A.state.clock += 2 * HOUR;
    B.state.clock += 2 * HOUR;
    await new Promise((r) => { setTimeout(r, 1500); });
    await (await ex.closeExpired(other)).wait();
  });

  await step('a payment lock that does not exist does not count against the seller', async () => {
    const asBuyer = ex.connect(buyer.connect(A.provider));
    const offer = (await ex.userOffers(seller.address, ethers.MaxUint256, 1n))[0][0];
    const fake = ethers.id('no such lock');
    await (await asBuyer.take(offer, 100n * WEI, buyer.address, ethers.id('fake'))).wait();
    const [[id]] = await ex.userTrades(buyer.address, ethers.MaxUint256, 1n);
    await (await asBuyer.reportCounterLock(id, fake)).wait();
    A.state.clock += 5 * HOUR;
    B.state.clock += 5 * HOUR;
    await new Promise((r) => { setTimeout(r, 1500); });
    await K.page.reload();
    await K.page.locator('.ob-list.asks .ob-row').first().click();
    await K.page.locator('.p2p-take [data-history].need').getByText(/nechal 1 z posledních 2 /).waitFor({ timeout: 30000 });
    await K.page.locator('.p2p-take [data-close]').click();
    await (await ex.release(id)).wait();
  });

  const P = await open('kupující bez QU', poor);
  // QU the buyer's own Quinvium steps need at today's fee, as the page counts it (take, report and claim, gas twice over).
  const stepsFee = async () => {
    const f = await A.provider.getFeeData();
    return (320000n + 90000n + 160000n) * 2n * (f.maxFeePerGas ?? f.gasPrice);
  };
  // Blocks keep coming from the loop above, so a transfer only waits for its receipt (a second miner here would race it).
  const fund = async (value) => (await A.connect(admin).sendTransaction({ to: poor.address, value })).wait();
  await step('a buyer with no QU is told how much QU buying needs; nothing is signed and no trade starts', async () => {
    assert.equal(await A.provider.getBalance(poor.address), 0n);
    await P.page.locator('.ob-list.asks .ob-row').first().click();
    const dialog = P.page.locator('.p2p-take');
    await dialog.getByText(/Na nákup potřebuje tato peněženka asi/).waitFor({ timeout: 30000 });
    await dialog.locator('[name=amount]').fill('200');
    await dialog.getByRole('button', { name: /Koupit d?QU/ }).click();
    await P.page.locator('.txn-toast').getByText(/Nákup úplně bez d?QU je pozastavený/).waitFor({ timeout: 30000 });
    assert.deepEqual((await rpc(A, 'quinvium_signedCalls', [ex.target])).result, []);
    assert.equal((await ex.userTrades(poor.address, ethers.MaxUint256, 20))[0].length, 0);
    await dialog.locator('[data-close]').click();
    await dialog.waitFor({ state: 'detached' });
  });

  await step('with a little QU the same buyer takes, locks USDT and records it; the seller locks QU', async () => {
    await fund(3n * await stepsFee());
    await P.page.reload();
    await P.page.locator('#p2p-form').waitFor();
    await P.page.locator('.ob-list.asks .ob-row').first().click();
    const dialog = P.page.locator('.p2p-take');
    await dialog.locator('[name=amount]').fill('200');
    assert.equal(await dialog.locator('[data-need]').isHidden(), true);
    await dialog.getByRole('button', { name: /Koupit d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    await button(P.page, 'Zamknout USDT').click({ timeout: 30000 });
    await waitText(S.page, /Kupující zamkl 1 USDT pro vás/, 60000);
    await button(S.page, /Zamknout d?QU/).click();
    await waitText(S.page, /Čeká se, až kupující vyzvedne d?QU/, 30000);
  });

  await step('a buyer who ran out of QU is asked for some; the claim is not signed, so the secret stays in the browser', async () => {
    // Everything but the fee of this transfer leaves the wallet: what stays is far below the claim's fee.
    const f = await A.provider.getFeeData();
    const price = f.maxFeePerGas ?? f.gasPrice;
    const gasFields = f.maxFeePerGas ? { maxFeePerGas: f.maxFeePerGas, maxPriorityFeePerGas: f.maxPriorityFeePerGas ?? 0n } : { gasPrice: f.gasPrice, type: 0 };
    const have = await A.provider.getBalance(poor.address);
    await (await A.connect(poor).sendTransaction({ to: admin.address, value: have - 21000n * price, gasLimit: 21000n, ...gasFields })).wait();
    await button(P.page, /Vyzvednout d?QU/).click({ timeout: 30000 });
    await waitText(P.page, /Na vyzvednutí potřebuje tato peněženka asi/, 30000);
    assert.deepEqual((await rpc(A, 'quinvium_signedCalls', [ex.target])).result, []);
    await waitText(S.page, /Čeká se, až kupující vyzvedne d?QU/, 30000);
  });

  await step('with QU for the fee the buyer claims; the seller claims the USDT', async () => {
    await fund(await stepsFee());
    await button(P.page, /Vyzvednout d?QU/).click({ timeout: 30000 });
    await waitText(P.page, /Hotovo, 200 d?QU je ve vaší peněžence/, 60000);
    await waitText(S.page, /Kupující vyzvedl d?QU/, 30000);
    await button(S.page, 'Vyzvednout USDT').click({ timeout: 30000 });
    await waitText(S.page, /Hotovo, 1 USDT je ve vaší peněžence/, 60000);
  });

  await step('a buy offer locks USDT in a deposit; the seller takes it and the maker pays the trade from the deposit', async () => {
    const f = K.page.locator('#p2p-form');
    await K.page.reload();
    await f.waitFor();
    await f.locator('[data-side=buy]').click();
    await f.locator('[name=amount]').fill('1000');
    await f.locator('[name=price]').fill('0,004');
    await K.page.getByText(/jdou hned do zálohy na síti BNB Chain/).waitFor();
    const usdtBefore = await usdt.balanceOf(buyer.address);
    await K.page.click('#p2p-post');
    await K.page.locator('.txn-toast').getByText('Nabídka je v knize nabídek.').waitFor({ timeout: 60000 });
    assert.equal(usdtBefore - await usdt.balanceOf(buyer.address), 4n * USD, '4 USDT went into the deposit');
    const [[offerId]] = await ex.userOffers(buyer.address, ethers.MaxUint256, 1n);
    const dep = await ex.counterDepositOf(offerId);
    const d = await swapB.getDeposit(dep);
    assert.equal(d.owner, buyer.address);
    assert.equal(d.amount, 4n * USD);
    assert.equal(d.unlockAt, (await ex.getOffer(offerId)).expiresAt, 'the deposit unlocks when the offer expires');
    assert.equal(K.chain(), A.id);

    await S.page.reload();
    const bid = S.page.locator('.ob-list.bids .ob-row').first();
    await bid.waitFor({ timeout: 30000 });
    assert.match(await bid.innerText(), /^0,004\s+1\s?000\s/);
    await bid.click();
    const dialog = S.page.locator('.p2p-take');
    await dialog.locator('[name=amount]').fill('500');
    await dialog.getByRole('button', { name: /Prodat d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    await button(K.page, 'Potvrdit obchod').click({ timeout: 30000 });
    await button(K.page, 'Zamknout USDT').click({ timeout: 30000 });
    await waitText(S.page, /Kupující zamkl 2 USDT pro vás/, 60000);
    await mine(K.page).locator('[data-refund-route]').filter({ hasText: /vrátit do zálohy nabídky/ }).first().waitFor();
    assert.equal((await swapB.getDeposit(dep)).amount, 2n * USD, 'the lock came out of the deposit');
    assert.equal(await usdt.balanceOf(buyer.address), usdtBefore - 4n * USD, 'nothing more left the wallet');
    await button(S.page, /Zamknout d?QU/).click();
    await button(K.page, /Vyzvednout d?QU/).click({ timeout: 30000 });
    await waitText(K.page, /Hotovo, 500 d?QU je ve vaší peněžence/, 60000);
    await button(S.page, 'Vyzvednout USDT').click({ timeout: 30000 });
    await waitText(S.page, /Hotovo, 2 USDT je ve vaší peněžence/, 60000);
  });

  await step('an offer cannot be cancelled; once it expires its maker takes back what nobody took', async () => {
    await S.page.reload();
    await mine(S.page).getByText('Moje nabídky').waitFor({ timeout: 30000 });
    assert.equal(await mine(S.page).getByRole('button', { name: 'Zrušit' }).count(), 0);
    const left = (await ex.getOffer((await ex.userOffers(seller.address, ethers.MaxUint256, 1n))[0][0])).remaining;
    A.state.clock += 8 * 24 * HOUR;
    B.state.clock += 8 * 24 * HOUR;
    await new Promise((r) => { setTimeout(r, 1500); });
    for (const [P_, who] of [[S, seller], [K, buyer]]) {
      await P_.page.reload();
      await mine(P_.page).getByRole('button', { name: 'Vzít zpět' }).click({ timeout: 30000 });
      await P_.page.locator('.txn-toast').getByText('To, co nikdo nevzal, je zpět ve vaší peněžence.').waitFor({ timeout: 60000 });
      void who;
    }
    assert.equal(await ex.openOfferCount(), 0n);
    assert.equal(left, 400n * WEI);
    assert.equal(await A.provider.getBalance(ex.target), 0n, 'the exchange keeps nothing once the offers are back');
    const [[depId]] = await swapB.userDeposits(buyer.address, ethers.MaxUint256, 1n);
    assert.equal((await swapB.getDeposit(depId)).amount, 0n, `the deposit is back with the buyer (vault holds ${await usdt.balanceOf(swapB.target)}, deposit ${(await swapB.getDeposit(depId)).amount}, unlock ${(await swapB.getDeposit(depId)).unlockAt}, B now ${B.state.clock})`);
  });

  await step('a narrow screen does not overflow', async () => {
    await K.page.setViewportSize({ width: 390, height: 800 });
    await K.page.reload();
    await K.page.locator('#p2p-form').waitFor();
    assert.ok(await K.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'přetéká');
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

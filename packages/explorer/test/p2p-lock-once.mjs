// A USDT lock that went through must never be asked for again (issue #246, 21 December 2026): the step that records it
// on Quinvium did not follow, a second attempt replaced the remembered lock, and the page asked for "Lock USDT" for ever.
// Same two real chains and real Chromium as p2p-trade.mjs, in its own run: that suite already makes many blocks.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { makeChain } from '../../bridge/test/helpers/chains.js';

const here = dirname(fileURLToPath(import.meta.url));
const [seller, buyer, admin] = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
const A = makeChain(52414n, 'aether', [seller, buyer, admin], { staticDir: join(here, '..', 'public') });
const B = makeChain(52415n, 'bnb', [seller, buyer, admin]);
const USD = 10n ** 18n;

let failed = 0;
const pages = {};
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`[OK  ] ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`[FAIL] ${name}: ${e.stack.split('\n').filter((l) => l.includes('p2p-lock-once.mjs') || l.includes('Timeout')).join(' ')}`);
    for (const [who, p] of Object.entries(pages)) console.log(`${who}:`, await p.evaluate(() => ({
      trade: document.querySelector('#p2p-mine .pt-status')?.innerText,
      actions: [...document.querySelectorAll('#p2p-mine [data-run]')].map((b) => b.dataset.run),
      pending: Object.keys(localStorage).filter((k) => k.startsWith('quinvium.p2p.sent.')).map((k) => JSON.parse(localStorage[k]).step),
    })).catch(() => ''));
  }
};

let browser;
let stopping = false;
let holdA = false;   // while set, Quinvium makes no blocks: a sent transaction waits
let holdB = false;   // likewise for the USDT chain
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
  const deployments = {
    [A.id]: { p2pExchange: ex.target, p2pPairs: [{ chainId: Number(B.id), network: 'BNB Chain', token: usdt.target, symbol: 'USDT', decimals: 18, swap: swapB.target, rpc: `http://127.0.0.1:${B.node.rpc.port}`, currency: { name: 'BNB', symbol: 'BNB', decimals: 18 } }] },
  };

  // Blocks keep coming on both chains, one target interval of chain time each.
  // Advance simulated chain time by the target interval. One-second blocks
  // drive the local difficulty up until the test stops making timely blocks.
  beat = (async () => {
    while (!stopping) {
      if (!holdA) await A.mine(15);
      if (!holdB) await B.mine(15);
      await new Promise((r) => { setTimeout(r, 400); });
    }
  })();

  const sides = { [A.id]: A, [B.id]: B };
  const rpc = async (side, method, params) => (await fetch(`http://127.0.0.1:${side.node.rpc.port}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
  browser = await chromium.launch();
  const errors = [];
  const open = async (who, w) => {
    let active = A.id;
    const broadcasts = [];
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
          // A step the person turned down in the wallet (or that the wallet lost): w.decline holds its selector.
          if (w.decline && String(tx.data ?? '').startsWith(w.decline)) return { error: { code: 4001, message: 'User rejected the request.' } };
          try {
            const chain = active;
            const sent = await w.connect(sides[chain].provider).sendTransaction({ ...tx, gasLimit: gas });
            broadcasts.push({ chain, selector: tx.data.slice(0, 10), hash: sent.hash });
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
    return { page, chain: () => active, broadcasts };
  };
  const S = await open('prodávající', seller);
  const K = await open('kupující', buyer);
  const mine = (p) => p.locator('#p2p-mine');
  const button = (p, name) => mine(p).getByRole('button', { name });
  // A step's progress and result are notifications in the corner; an ended trade is a row of the history, its story in the row's title.
  const waitText = (p, re, timeout = 30000) => mine(p).getByText(re).or(mine(p).getByTitle(re)).or(p.locator('#toasts').getByText(re)).first().waitFor({ timeout });

  // The old 15-minute timeout offered a second payment even though the first was still pending.
  // Age just the saved broadcast, leaving both chain clocks and the trade deadlines alone.
  const pendingAfterReload = async (tradeId, step, side) => {
    const key = `quinvium.p2p.sent.${A.id}.${ex.target}.${tradeId}`.toLowerCase();
    const sent = await K.page.waitForFunction(([k, expected]) => {
      const tx = JSON.parse(localStorage.getItem(k));
      if (tx?.step !== expected) return false;
      tx.at = Date.now() - 16 * 60 * 1000;
      localStorage.setItem(k, JSON.stringify(tx));
      return tx.hash;
    }, [key, step], { timeout: 30000 });
    const hash = await sent.jsonValue();
    assert.equal(hash, K.broadcasts.at(-1).hash);
    assert.equal(K.chain(), side.id);
    await K.page.reload();
    await K.page.getByRole('button', { name: 'Moje obchody' }).click();
    const card = mine(K.page).locator(`#trade-${tradeId}`);
    await card.getByText(/čeká na blok/).waitFor({ timeout: 30000 });
    assert.equal(await card.locator('[data-run]').count(), 0, `${step} must not be offered twice`);
    assert.equal(await side.provider.getTransactionReceipt(hash), null);
  };

  await step('the seller posts an offer of 1000 QU at 0.005 USDT', async () => {
    const f = S.page.locator('#p2p-form');
    await f.locator('[name=amount]').fill('1000');
    await f.locator('[name=price]').fill('0,005');
    await S.page.click('#p2p-post');
    await S.page.locator('.txn-toast').getByText('Nabídka je v knize nabídek.').waitFor({ timeout: 30000 });
  });

  await step('a USDT lock that is not recorded yet and that the other chain does not show is checked again, never locked twice', async () => {
    // Reported 21 December 2026 (trade #16): the USDT left the wallet, the step on Quinvium did not follow, and the page
    // offered "Lock USDT" again and then said there was no USDT left.
    const vaultBefore = await usdt.balanceOf(swapB.target);
    await K.page.locator('.ob-list.asks .ob-row').first().click();
    const dialog = K.page.locator('.p2p-take');
    await dialog.locator('[name=amount]').fill('100');
    await dialog.getByRole('button', { name: /Koupit d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    const [[tradeId]] = await ex.userTrades(buyer.address, ethers.MaxUint256, 1n);
    // Simulate another same-origin tab holding this trade while its user is in the wallet.
    const before = K.broadcasts.length;
    await K.page.evaluate((key) => new Promise((ready) => {
      navigator.locks.request(key, () => new Promise((release) => {
        window.releaseTrade = release;
        ready();
      }));
    }), `quinvium.p2p.running.${A.id}.${ex.target}.${tradeId}`.toLowerCase());
    try {
      await button(K.page, 'Zamknout USDT').click();
      await waitText(K.page, /Jiný krok ještě běží/);
    } finally { await K.page.evaluate(() => window.releaseTrade()); }
    // Fail the journal capacity check before a wallet prompt, then restore storage.
    await K.page.evaluate(() => {
      const set = Storage.prototype.setItem;
      window.restoreStorage = () => { Storage.prototype.setItem = set; };
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('quinvium.p2p.probe.')) throw new DOMException('Full', 'QuotaExceededError');
        return set.call(this, key, value);
      };
    });
    try {
      await button(K.page, 'Zamknout USDT').click();
      await waitText(K.page, /Prohlížeč nemůže načíst nebo uložit stav obchodu/);
    } finally { await K.page.evaluate(() => window.restoreStorage()); }
    assert.equal(K.broadcasts.length, before, 'a busy trade or unavailable storage must prevent sending');
    holdB = true;
    try {
      await button(K.page, 'Zamknout USDT').click({ timeout: 30000 });
      await pendingAfterReload(tradeId, 'approve', B);
    } finally { holdB = false; }
    // The reload interrupted the switch back from B. Continue with the confirmed allowance.
    buyer.decline = ex.interface.getFunction('reportCounterLock').selector;
    await button(K.page, 'Zamknout USDT').click({ timeout: 30000 });
    await waitText(K.page, /USDT jsou zamčené. Zbývá to zapsat/, 60000);
    assert.equal(K.chain(), A.id, 'the wallet returned to Quinvium after the USDT lock');
    assert.equal(await usdt.balanceOf(swapB.target) - vaultBefore, USD / 2n);
    // A second attempt that never reached the chain adds its id; the lock that went through is still found.
    const hash = (await ex.getTrade(tradeId)).hashlock;
    await K.page.evaluate(([h, bogus]) => {
      const k = Object.keys(localStorage).find((x) => x.startsWith('quinvium.p2p.counter.') && x.endsWith(h.toLowerCase()));
      localStorage.setItem(k, `${localStorage.getItem(k)},${bogus}`);
    }, [hash, ethers.hexlify(ethers.randomBytes(32))]);
    await K.page.reload();
    await waitText(K.page, /USDT jsou zamčené. Zbývá to zapsat/, 30000);
    // The other chain's node now fails every read of a lock.
    const getLock = swapB.interface.getFunction('getLock').selector.slice(2);
    const other = `http://127.0.0.1:${B.node.rpc.port}/**`;
    await K.page.route(other, (r) => (r.request().postData() ?? '').includes(getLock) ? r.abort() : r.continue());
    await K.page.reload();
    await waitText(K.page, /zatím neukázala/, 30000);
    assert.equal(await button(K.page, 'Zamknout USDT').count(), 0, 'no second lock is offered');
    // Still unreadable: the button refuses to lock anything.
    await button(K.page, 'Dokončit krok 2').click();
    await waitText(K.page, /teď neodpovídá, proto se nic nezamklo/, 30000);
    assert.equal(await usdt.balanceOf(swapB.target) - vaultBefore, USD / 2n);
    await K.page.unroute(other);
    delete buyer.decline;
    await button(K.page, 'Dokončit krok 2').click({ timeout: 30000 });
    await waitText(K.page, /Čeká se, až prodávající zamkne d?QU/, 60000);
    assert.equal(await usdt.balanceOf(swapB.target) - vaultBefore, USD / 2n, 'the USDT was locked once');
    await waitText(S.page, /Kupující zamkl 0,5 USDT pro vás/, 30000);
    // The desktop app opens the P2P page again after the wallet confirms. While the transaction waits for a block,
    // the new page must not offer the same step again (21 December 2026: Lock and Claim were sent twice).
    holdA = true;
    await button(S.page, /Zamknout d?QU/).click();
    await S.page.locator('.txn-toast').getByText(/Transakce odeslána/).waitFor({ timeout: 30000 });
    await S.page.evaluate(() => window.explorerGo('/'));
    await S.page.evaluate(() => window.explorerGo('/p2p'));
    await S.page.locator('#p2p-mine').waitFor({ state: 'attached' });
    await S.page.getByRole('button', { name: 'Moje obchody' }).click();
    await waitText(S.page, /čeká na blok/, 30000);
    assert.equal(await button(S.page, /Zamknout d?QU/).count(), 0, 'the step is not offered again while its transaction waits');
    holdA = false;
    const claim = button(K.page, /Vyzvednout d?QU/);
    await claim.waitFor({ timeout: 60000 });
    holdA = true;
    try {
      await claim.click();
      await pendingAfterReload(tradeId, 'claimQu', A);
    } finally { holdA = false; }
    await waitText(K.page, /Hotovo, 100 d?QU je ve vaší peněžence/, 60000);
    await button(S.page, 'Vyzvednout USDT').click({ timeout: 30000 });
    const sellerClaims = () => S.broadcasts.filter((tx) => tx.chain === B.id && tx.selector === swapB.interface.getFunction('claim').selector);
    try {
      await waitText(S.page, /Hotovo, 0,5 USDT je ve vaší peněžence/, 60000);
    } catch (e) {
      console.log('Seller claims:', sellerClaims().length, 'payment state:', String((await swapB.getLock((await ex.getTrade(tradeId)).counterLockId)).state));
      throw e;
    }
    assert.equal(sellerClaims().length, 1, 'one seller claim after returning to the trade');
    assert.equal(await usdt.balanceOf(seller.address), USD / 2n);
    for (const [side, contract, name] of [[B, usdt, 'approve'], [B, swapB, 'lock'], [A, ex, 'claim']]) {
      const selector = contract.interface.getFunction(name).selector;
      assert.equal(K.broadcasts.filter((tx) => tx.chain === side.id && tx.selector === selector).length, 1, `one buyer ${name} broadcast`);
    }
  });

  await step('an interrupted buy offer uses its existing deposit even with no USDT left in the wallet', async () => {
    const f = K.page.locator('#p2p-form');
    const buy = async () => {
      await f.locator('[data-side=buy]').click();
      await f.locator('[name=amount]').fill('9950');
      await f.locator('[name=price]').fill('0,01');
      await K.page.click('#p2p-post');
    };
    const before = await swapB.depositCount();
    assert.equal(await usdt.balanceOf(buyer.address), 995n * USD / 10n);
    buyer.decline = ex.interface.getFunction('postBuyOffer').selector;
    await buy();
    await K.page.waitForFunction(() => Object.keys(localStorage).some((k) =>
      k.startsWith('quinvium.p2p.purchase.') && JSON.parse(localStorage.getItem(k))?.id) && !document.querySelector('#p2p-post').disabled,
    null, { timeout: 60000 });
    assert.equal(await usdt.balanceOf(buyer.address), 0n);
    assert.equal(await swapB.depositCount(), before + 1n);
    delete buyer.decline;
    await K.page.reload();
    await buy();
    await K.page.locator('.txn-toast').getByText('Nabídka je v knize nabídek.').waitFor({ timeout: 60000 });
    const [[offerId]] = await ex.userOffers(buyer.address, ethers.MaxUint256, 1n);
    assert.equal(await ex.counterDepositOf(offerId), before + 1n);
    assert.equal(await swapB.depositCount(), before + 1n);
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

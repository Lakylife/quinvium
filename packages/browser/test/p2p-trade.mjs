// A P2P trade in the real Quinvium Browser: quinvium://p2p and the built-in wallet against two real chains (a Quinvium node
// under the mainnet's chain ID and one in the place of BNB Chain). The browser runs from a copy of its source where only
// the addresses of nodes and contracts are changed; the other side of the trade calls the contracts directly.
//   node scripts/prepare.mjs && xvfb-run -a node test/p2p-trade.mjs      (P2P_SHOTS=folder saves screenshots)
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { _electron } from 'playwright';
import { WEI, makeChain } from '../../bridge/test/helpers/chains.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const electronPath = createRequire(import.meta.url)('electron');
const work = mkdtempSync(join(tmpdir(), 'qb-p2p-'));
const shots = process.env.P2P_SHOTS;
const [seller, buyer, admin] = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
const A = makeChain(52401n, 'aether', [seller, buyer, admin]);
const B = makeChain(56n, 'bnb', [seller, buyer, admin]);
const USD = 10n ** 18n;
const DAY = 86400;
const PASSWORD = 'correct horse battery';

let browser;
let site;
let stopping = false;
let beat = null;
let failed = 0;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`[OK  ] ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`[FAIL] ${name}: ${e.stack.split('\n').slice(0, 6).join('\n')}`);
    for (const p of browser?.windows() ?? []) console.log(' ', p.url(), '|', (await p.evaluate(() => `${document.querySelector('#toasts')?.innerText ?? ''} ${document.querySelector('#p2p-form')?.innerText ?? ''} ${document.body.innerText.slice(0, 300)}`).catch(() => '')).replace(/\s+/g, ' '));
    throw e;
  }
};
const until = async (fn, what, ms = 40000) => {
  for (const end = Date.now() + ms; Date.now() < end;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    await new Promise((r) => { setTimeout(r, 150); });
  }
  throw new Error(`Waited in vain: ${what}`);
};

try {
  await Promise.all([A.start(), B.start()]);
  const now = Math.floor(Date.now() / 1000);
  for (const side of [A, B]) side.state.clock = Math.max(side.state.clock, now - 60);
  await Promise.all([A.mine(), B.mine()]);
  const ex = await A.deploy('P2PExchange', admin);
  const vault = await B.deploy('P2PVault', admin);
  const usdt = await B.deploy('StableToken', admin, 'Tether USD', 'USDT', 18, admin.address);
  await B.ok(usdt.configureMinter(admin.address, 10n ** 30n));
  await B.ok(usdt.mint(buyer.address, 100n * USD));
  const asSeller = ex.connect(A.connect(seller));
  await A.ok(asSeller.postSellOffer(1000n * WEI, 0n, USD / 200n, B.id, usdt.target, seller.address, A.state.clock + DAY, { value: 1000n * WEI }));

  // ---- a copy of the browser that talks to these two chains ----
  const app = join(work, 'app');
  mkdirSync(app);
  cpSync(join(root, 'src'), join(app, 'src'), { recursive: true });
  writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'quinvium-browser-test', version: '0.0.1', main: 'src/main.cjs' }));
  const [qu, bnb] = [A, B].map((s) => `http://127.0.0.1:${s.node.rpc.port}`);
  const change = (file, pairs) => {
    const path = join(app, 'src', file);
    let text = readFileSync(path, 'utf8');
    for (const [from, to] of pairs) { assert.ok(text.includes(from), `${file}: ${from}`); text = text.replaceAll(from, to); }
    writeFileSync(path, text);
  };
  const deployments = JSON.parse(readFileSync(join(app, 'src/vendor/p2p/deployments.json'), 'utf8'));
  const main = deployments['52401'];
  const pair = main.p2pPairs[0];
  change('vendor/wallet/background.js', [
    ['https://rpc.quinvium.com', qu], [pair.rpc, bnb], ['https://bsc-dataseed.bnbchain.org', bnb], ['https://bsc-dataseed-public.bnbchain.org', bnb],
    [`exchange: '${main.p2pExchange}'`, `exchange: '${ex.target}'`], [`token: '${pair.token}', swap: '${pair.swap}'`, `token: '${usdt.target}', swap: '${vault.target}'`],
  ]);
  change('pages/assets/p2p-config.js', [["'https://rpc.quinvium.com', 'https://rpc-backup.quinvium.com'", `'${qu}'`]]);
  writeFileSync(join(app, 'src/vendor/p2p/deployments.json'), JSON.stringify({ 52401: { p2pExchange: ex.target, p2pPairs: [{ ...pair, token: usdt.target, swap: vault.target, swapPrevious: undefined, rpc: bnb }] } }));
  // Root (a container) cannot run Chromium's sandbox.
  const asRoot = process.getuid?.() === 0;
  if (asRoot) change('main.cjs', [['app.enableSandbox();', '']]);

  site = createServer((_q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>Site</title><a id="p2p" href="quinvium://p2p/">P2P</a><script>localStorage.setItem("mine", "1")</script>'); });
  await new Promise((r) => { site.listen(0, '127.0.0.1', r); });
  const siteUrl = `http://127.0.0.1:${site.address().port}/`;

  beat = (async () => {
    while (!stopping) {
      await A.mine(1).catch(() => {});
      await B.mine(1).catch(() => {});
      await new Promise((r) => { setTimeout(r, 400); });
    }
  })();

  browser = await _electron.launch({ executablePath: electronPath, args: [...(asRoot ? ['--no-sandbox'] : []), `--user-data-dir=${join(work, 'data')}`, app], env: { ...process.env } });
  const errors = [];
  const watched = new Set();
  const at = (test, what) => until(() => {
    for (const p of browser.windows()) if (!watched.has(p)) { watched.add(p); p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`)); }
    return browser.windows().find((p) => test(p.url()));
  }, what);
  const shot = async (name) => {
    if (!shots) return;
    mkdirSync(shots, { recursive: true });
    const { execFileSync } = await import('node:child_process');
    execFileSync('import', ['-window', 'root', join(shots, `${name}.png`)]);
  };
  const ui = await at((u) => u.endsWith('ui/index.html'), 'the window');
  const home = await at((u) => u.startsWith('quinvium://home'), 'the home page');
  const wallet = await at((u) => u.endsWith('wallet/index.html'), 'the wallet pane');
  const click = (p, selector) => p.evaluate((s) => document.querySelector(s).click(), selector);

  let P;
  await step('the P2P tile of the home page opens the market in the browser, without a wallet', async () => {
    await click(home, '#tile-p2p');
    P = await at((u) => u.startsWith('quinvium://p2p'), 'the P2P page');
    await P.locator('.ob-list.asks .ob-row').first().waitFor({ timeout: 40000 });
    assert.match(await P.locator('.ob-list.asks .ob-row').first().innerText(), /1[,\s]?000/);
    assert.equal(await P.locator('.app-header').isVisible(), false, 'only the page itself, without the Explorer’s menu');
    assert.equal(await ui.locator('#address').inputValue(), 'quinvium://p2p');
    assert.equal(await P.evaluate(() => typeof window.quinviumPage), 'undefined', 'no access to the history, bookmarks and settings');
    await shot('1-market');
  });

  await step('the buyer’s account is in the wallet pane', async () => {
    await click(ui, '#wallet');
    await wallet.locator('#imp-key').click();
    await wallet.locator('[name=key]').fill(buyer.privateKey);
    await wallet.locator('[name=p1]').fill(PASSWORD);
    await wallet.locator('[name=p2]').fill(PASSWORD);
    await wallet.locator('#f [type=submit]').click();
    await wallet.locator('#go-p2p').waitFor({ timeout: 20000 });
  });

  await step('the P2P button of the wallet shows the open P2P page', async () => {
    await click(ui, '#tabs-new, #new-tab, [data-i18n-title="tab.new"], [data-i18n-label="tab.new"]');
    await until(async () => (await ui.locator('.tab').count()) === 2, 'a second tab');
    await wallet.locator('#go-p2p').click();
    await until(async () => (await ui.locator('#address').inputValue()) === 'quinvium://p2p', 'the P2P tab in front');
    assert.equal(await ui.locator('.tab').count(), 2, 'no second P2P tab');
  });

  // Every request is approved in the pane, as the user would; what was asked is kept.
  const asked = [];
  let approving = true;
  const approver = (async () => {
    while (approving) {
      const text = await wallet.evaluate(() => {
        const yes = document.querySelector('#yes');
        if (!yes || yes.disabled || !document.querySelector('.origin')) return null;
        const t = document.querySelector('#app').innerText;
        yes.click();
        return t;
      }).catch(() => null);
      if (text) asked.push(text);
      await new Promise((r) => { setTimeout(r, 250); });
    }
  })();
  const mine = P.locator('#p2p-mine');
  const button = (name) => mine.getByRole('button', { name });

  await step('the buyer takes 400 QU; the wallet says the request is from the browser’s own page', async () => {
    await P.locator('.ob-list.asks .ob-row').first().click();
    const dialog = P.locator('.p2p-take');
    await dialog.locator('[name=amount]').fill('400');
    await dialog.getByRole('button', { name: /Buy d?QU/ }).click();
    await dialog.waitFor({ state: 'detached', timeout: 40000 });
    await button('Lock USDT').waitFor({ timeout: 40000 });
    assert.match(asked[0], /quinvium:\/\/p2p/);
    assert.match(asked[0], /Official Quinvium site/);
    await shot('2-taken');
  });

  const [[tradeId]] = await ex.userTrades(buyer.address, ethers.MaxUint256, 1n);
  await step('the buyer locks 2 USDT on the other chain and the wallet comes back to Quinvium', async () => {
    await button('Lock USDT').click();
    await until(async () => (await ex.getTrade(tradeId)).counterLockId !== ethers.ZeroHash, 'the lock reported to the exchange', 60000);
    assert.equal((await vault.getLock((await ex.getTrade(tradeId)).counterLockId)).amount, 2n * USD);
    await until(async () => (await wallet.evaluate(() => new Promise((r) => { chrome.runtime.sendMessage({ cmd: 'status' }, () => r(true)); }))), 'the wallet');
    await shot('3-locked');
  });

  await step('clearing cookies and site data keeps the secret of the running trade, not a website’s data', async () => {
    const secrets = () => P.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('quinvium.p2p.secret.')).length);
    assert.equal(await secrets(), 1);
    await ui.evaluate((url) => { const a = document.getElementById('address'); a.focus(); a.value = url; document.getElementById('address-form').requestSubmit(); }, siteUrl);
    // The address opened in the P2P tab; the page is opened again from the wallet, as after a restart.
    let web = await at((u) => u === siteUrl, 'the website');
    assert.equal(await web.evaluate(() => localStorage.getItem('mine')), '1');
    await click(web, '#p2p');
    await new Promise((r) => { setTimeout(r, 800); });
    assert.equal(web.url(), siteUrl, 'a website cannot open the P2P page');
    await ui.evaluate(() => { const a = document.getElementById('address'); a.focus(); a.value = 'quinvium://history'; document.getElementById('address-form').requestSubmit(); });
    const history = await at((u) => u.startsWith('quinvium://history'), 'the history page');
    assert.deepEqual(await history.evaluate(() => window.quinviumPage.clear({ range: 'all', cookies: true, cache: true })), { ok: true });
    await wallet.evaluate(() => window.openAppTab('p2p'));
    P = await at((u) => u.startsWith('quinvium://p2p'), 'the P2P page again');
    await P.locator('#p2p-mine').waitFor({ state: 'attached', timeout: 40000 });
    assert.equal(await secrets(), 1, 'the secret is still there');
  });

  await step('the seller locks QU and the buyer claims it', async () => {
    const before = await A.provider.getBalance(buyer.address);
    const { timelock } = await vault.getLock((await ex.getTrade(tradeId)).counterLockId);
    await asSeller.lockFromOffer(tradeId, BigInt(A.state.clock) + (timelock - BigInt(A.state.clock)) / 2n, ethers.hexlify(ethers.randomBytes(32)));
    const claim = P.locator('#p2p-mine').getByRole('button', { name: /^Claim/ });
    await claim.waitFor({ timeout: 40000 });
    assert.equal(await wallet.evaluate(() => new Promise((r) => { chrome.runtime.sendMessage({ cmd: 'p2p' }, (x) => r(x.result.waiting.filter((w) => w.act).length)); })), 1, 'the wallet counts the trade that waits');
    await claim.click();
    await until(async () => (await A.provider.getBalance(buyer.address)) > before + 399n * WEI, '400 QU on the account', 60000);
    await shot('4-claimed');
  });

  await step('a new offer: the buyer sells 50 QU', async () => {
    await until(async () => (await P.locator('#p2p-mine').getByRole('button', { name: /^Claim/ }).count()) === 0, 'the claim to finish');
    const f = P.locator('#p2p-form');
    await f.locator('[data-side=sell]').click();
    await f.locator('[name=amount]').fill('50');
    await f.locator('[name=price]').fill('0.006');
    await P.locator('#p2p-post').click();
    await until(async () => (await ex.userOffers(buyer.address, ethers.MaxUint256, 5n))[0].length === 1, 'the offer on chain', 60000);
  });

  await step('links to the rest of the Explorer open on the web in a new tab', async () => {
    const tabs = await ui.locator('.tab').count();
    await P.evaluate(() => { const a = document.createElement('a'); a.href = '/blocks'; a.id = 'to-blocks'; document.body.append(a); a.click(); });
    await until(async () => (await ui.locator('.tab').count()) === tabs + 1, 'a new tab');
    assert.match(P.url(), /^quinvium:\/\/p2p/);
  });

  approving = false;
  await approver;
  assert.deepEqual(errors, [], 'no script errors');
  console.log(`Asked in the wallet: ${asked.length} times`);
} catch (e) {
  if (!failed) { failed += 1; console.log(e); }
} finally {
  stopping = true;
  await beat;
  await browser?.close().catch(() => {});
  site?.close();
  await Promise.all([A.stop(), B.stop()].map((p) => p.catch(() => {})));
  rmSync(work, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);

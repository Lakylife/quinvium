// The windows of the Chrome extension for the other mainnets, coins, nodes and the blog, in a real browser. The
// networks are played by fake-chains.cjs. Run: node test/other-chains-e2e.mjs (CHROME=/path/to/chrome, SHOTS=folder).
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';   // requests of the wallet's worker can be answered here
const { fakeChains, OWN_TOKEN, FAKE_USDC } = createRequire(import.meta.url)('./fake-chains.cjs');
const extension = join(dirname(fileURLToPath(import.meta.url)), '..');
const LANG = process.env.LANG_CODE ?? 'en';
const PHRASE = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const SOL = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';
const net = fakeChains({ solAddress: SOL, tokenAccounts: { '5N3f1tj9v1vc5TUZ8S7mCAnVmjVKrfnzXWhxLaxyZAgt': 7_000_000 } });
const data = mkdtempSync(join(tmpdir(), 'quinvium-chains-'));
const context = await chromium.launchPersistentContext(data, {
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), headless: true, viewport: { width: 375, height: 640 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
let failed = 0;
const errors = [];
try {
  await context.route(/^https?:\/\//, async (route) => {
    const r = route.request();
    const reply = net.answer(r.url(), r.postData());
    if (!reply) return route.abort();
    return route.fulfill({ status: reply.status, body: reply.body, headers: { 'access-control-allow-origin': '*' } });
  });
  context.setDefaultTimeout(8000);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const open = () => page.goto(`chrome-extension://${worker.url().split('/')[2]}/popup.html`);
  await open();
  await page.evaluate((l) => localStorage.setItem('aether.lang', l), LANG);
  await open();
  const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) }); } };
  const text = (s = '#app') => page.textContent(s);
  const step = async (name, fn) => {
    try { await fn(); console.log(`[OK  ] ${name}`); } catch (e) { failed += 1; console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}\n       ${(await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 500)}`); await shot(`fail-${failed}`); }
  };
  // A payment no server knows yet is sent again, the same one, so different ones are counted.
  const payments = () => new Set(net.state.sent.map((s) => s.raw)).size;
  const home = async () => { await open(); await page.waitForSelector('#balance'); };
  const turnOn = async (id) => { await page.selectOption('#net', String(id)); await page.click('#enable'); await page.waitForSelector('#balance'); };

  await page.click('#imp');
  await page.fill('textarea[name=phrase]', PHRASE);
  await page.click('button[type=submit]');
  await page.fill('input[name=p1]', 'long-enough-password');
  await page.fill('input[name=p2]', 'long-enough-password');
  await page.click('button[type=submit]');
  await page.waitForSelector('#balance');

  await step('the home screen has the blog and no P2P', async () => {
    await page.waitForFunction(() => document.querySelector('#balance').textContent.includes('10'));
    assert.equal(await page.locator('#go-p2p').count(), 0);
    assert.ok(await page.locator('#go-news').count());
    await shot('01-home');
  });
  await step('the blog lists the articles of the website only and opens them there', async () => {
    await page.click('#go-news');
    await page.waitForSelector('.news-item');
    assert.equal(await page.locator('.news-item').count(), 2);
    assert.match(await text('.news-item'), /Second <b>article<\/b>/, 'markup in a title stays text');
    await shot('02-blog');
    const [tab] = await Promise.all([context.waitForEvent('page'), page.click('.news-item')]);
    await tab.waitForURL(/quinvium\.com\/blog\/second/).catch(() => {});
    await tab.close();
    // A new article shows a number on the button.
    net.state.feed = net.state.feed.replace('<item>', '<item><title>Third</title><link>https://quinvium.com/blog/third/</link><description>New.</description><pubDate>Wed, 23 Dec 2026 00:00:00 GMT</pubDate></item><item>');
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('quinvium.blog')); d.at = 0; localStorage.setItem('quinvium.blog', JSON.stringify(d)); });
    await home();
    await page.waitForSelector('#go-news .p2p-badge');
    assert.equal(await text('#go-news .p2p-badge'), '1');
    await page.click('#go-news');
    await page.waitForSelector('.news-item');
    await page.click('#back');
    await page.waitForSelector('#balance');
    assert.equal(await page.locator('#go-news .p2p-badge').count(), 0);
  });
  await step('Bitcoin: notice, deposit address, payment', async () => {
    await page.selectOption('#net', 'bitcoin');
    await page.waitForSelector('#enable');
    assert.ok(!net.state.asked.includes('mempool.space'), 'nobody is asked before the user agrees');
    await shot('03-bitcoin-notice');
    await page.click('#enable');
    await page.waitForFunction(() => /0[.,]001/.test(document.querySelector('#balance')?.textContent ?? ''));
    await shot('04-bitcoin-home');
    await page.click('#deposit');
    assert.match(await text(), /bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu/);
    await shot('05-bitcoin-deposit');
    await page.click('#back');
    await page.click('#send');
    await page.fill('[name=to]', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8');
    await page.fill('[name=value]', '0.0002');
    await page.click('button[type=submit]');
    await page.waitForFunction(() => document.querySelector('.err').textContent);
    await page.fill('[name=to]', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq');
    await page.click('button[type=submit]');
    await page.waitForSelector('#confirm');
    assert.equal(await page.locator('.fee-option').count(), 3);
    await page.click('[data-tier=fast]');
    await shot('06-bitcoin-review');
    await page.click('#confirm');
    await page.waitForSelector('#finish');
    await shot('07-bitcoin-sent');
    assert.equal(payments(), 1);
    await page.click('#finish');
    await page.click('[data-view=activity]');
    await page.waitForSelector('.tx-open');
    assert.equal(await page.locator('[data-speed]').count(), 0);
    await shot('08-bitcoin-activity');
    await page.click('.tx-open');
    await page.waitForSelector('.wallet-detail');
    await shot('09-bitcoin-detail');
    await page.click('#back');
    await page.click('#send');
    await page.fill('[name=to]', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq');
    await page.click('#max');
    await page.waitForFunction(() => document.querySelector('[name=value]').value);
    await page.click('button[type=submit]');
    await page.waitForSelector('#confirm');
    await page.click('#confirm');
    await page.waitForSelector('#finish');
    assert.equal(payments(), 2);
  });
  await step('Solana: a token payment that opens the recipient\'s account', async () => {
    await home();
    await turnOn('solana');
    await page.waitForFunction(() => /USDC/.test(document.querySelector('#view').textContent));
    await shot('10-solana-home');
    await page.click('#send');
    await page.click('#asset-pick');
    await page.click('[data-i="1"]');
    await page.fill('[name=to]', 'Hh8QwFUA6MtVu1qAoq12ucvFHNwCcVTV7hpWjeY1Hztb');
    await page.fill('[name=value]', '2.5');
    await page.click('button[type=submit]');
    await page.waitForSelector('#confirm');
    await shot('11-solana-review');
    await page.click('#confirm');
    await page.waitForSelector('#finish');
  });
  await step('Ethereum: finding, adding and removing a coin', async () => {
    await home();
    await turnOn(1);
    await page.waitForSelector('#add-coin');
    await page.click('#add-coin');
    await page.fill('#coin-q', OWN_TOKEN);
    await page.waitForSelector('[data-coin]');
    await shot('12-coin-found');
    await page.click('[data-coin]');
    await page.waitForFunction(() => document.querySelector('[data-coin]')?.textContent.length > 3);
    await page.fill('#coin-q', FAKE_USDC);
    await page.waitForSelector('#coin-found .alert');
    await shot('13-coin-fake');
    await page.click('#back');
    await page.waitForFunction(() => /TKN/.test(document.querySelector('#view')?.textContent ?? ''));
    await shot('14-ethereum-home');
    await page.locator('#view .asset', { hasText: 'TKN' }).click();
    await page.waitForSelector('#a-remove');
    await shot('15-coin-detail');
    await page.click('#a-remove');
    await page.waitForSelector('#view .asset');
    await page.waitForFunction(() => /USDC/.test(document.querySelector('#view').textContent));
    assert.doesNotMatch(await text('#view'), /TKN/);
  });
  await step('Ethereum: a payment', async () => {
    await page.click('#send');
    await page.fill('[name=to]', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8');
    await page.fill('[name=value]', '0.1');
    await page.click('button[type=submit]');
    await page.waitForSelector('#confirm');
    await shot('16-ethereum-review');
    await page.click('#confirm');
    await page.waitForSelector('#finish');
    assert.equal(net.state.sent.at(-1).tx.chainId, 1n);
    await page.click('#finish');
    await page.click('[data-view=activity]');
    await page.waitForSelector('#feed-explorer');
    await shot('17-ethereum-activity');
  });
  await step('the nodes of Quinvium: list, choice and back to automatic', async () => {
    await page.selectOption('#net', '52401');
    await page.waitForFunction(() => /QU/.test(document.querySelector('#balance')?.textContent ?? ''));
    await page.click('#settings');
    await page.waitForSelector('#set-node');
    await shot('18-settings');
    await page.click('#set-node');
    await page.waitForSelector('[data-node*="listed"]');
    await page.waitForFunction(() => [...document.querySelectorAll('[data-state]')].every((x) => /32|\d ms/.test(x.textContent)));
    assert.equal(await page.locator('[data-node]').count(), 4);
    await shot('19-nodes');
    await page.click('[data-node*="shared"]');
    await page.waitForSelector('[data-node*="shared"].on');
    await page.click('#node-auto');
    await page.waitForSelector('#node-auto.on');
  });
  await step('the Explorer can be quinscan.org', async () => {
    await page.click('#back');
    await page.click('#set-explorer');
    await page.locator('.choice', { hasText: 'quinscan.org' }).click();
    await page.waitForFunction(() => /quinscan/.test(document.querySelector('.choice.on')?.textContent ?? ''));
    await shot('20-explorer');
  });
  assert.deepEqual(errors, []);
} finally {
  await context.close();
  rmSync(data, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'All steps passed');
process.exit(failed ? 1 : 0);

// Pools with one summary per round (version 3): without the factory the page offers to deploy it; with it a new pool gets a
// server account and a bond deposited right after creation, and the operator deposits and withdraws the bond on the pool page.
// Real Chromium against a real dev node; deployments.json is replaced by the test, as the Explorer would get it after an update.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', '..', 'node', 'package.json'));
const { ethers } = require('ethers');
const artifacts = JSON.parse(readFileSync(join(here, '..', '..', 'contracts', 'dist', 'artifacts.json'), 'utf8'));
const nodeCli = join(here, '..', '..', 'node', 'src', 'cli.js');
const PORT = 8747;
const RPC = `http://127.0.0.1:${PORT}`;
const wallet = ethers.Wallet.fromPhrase('test test test test test test test test test test test junk');
const server = ethers.Wallet.createRandom();
const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true, pollingInterval: 200 });
const until = async (fn, ms = 60000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn().catch(() => null);
    if (v) return v;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('timed out');
};
let failed = 0;
const step = async (name, fn) => {
  try { await fn(); console.log(`[OK  ] ${name}`); } catch (e) { failed += 1; console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}`); }
};

const node = spawn(process.execPath, ['--no-warnings', nodeCli, '--network', 'dev', '--data-dir', mkdtempSync(join(tmpdir(), 'aether-poolv3-')), '--dev-mine', '--miner-address', wallet.address,
  '--rpc-port', String(PORT), '--p2p-port', String(PORT + 1), '--stratum-port', String(PORT + 2)], { stdio: 'ignore' });
let browser;
try {
  await until(async () => (await provider.getBalance(wallet.address)) >= 12n * 10n ** 18n, 120000);
  const signer = wallet.connect(provider);
  let factoryAddress = null;

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1300, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/deployments.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(factoryAddress ? { 52403: { poolFactory3: factoryAddress } } : {}) }));
  await page.exposeFunction('__wallet', async (method, params) => {
    switch (method) {
      case 'eth_requestAccounts': case 'eth_accounts': return { result: [wallet.address] };
      case 'eth_chainId': return { result: '0xccb3' };
      case 'eth_sendTransaction': { const t = params[0]; const tx = await signer.sendTransaction({ to: t.to ?? null, data: t.data, value: t.value ?? 0n, gasLimit: t.gas }); return { result: tx.hash }; }
      default: { const res = await fetch(RPC, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: params ?? [] }) }); return res.json(); }
    }
  });
  await page.addInitScript(() => {
    const request = async ({ method, params }) => { const r = await window.__wallet(method, params); if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.result; };
    window.ethereum = { request, on() {}, removeListener() {} };
    try { localStorage.setItem('aether.lang', 'en'); localStorage.setItem('aether.wallet', 'injected'); } catch { /* test only */ }
  });

  await step('without the version 3 factory the new pool page offers to deploy it', async () => {
    await page.goto(`${RPC}/pools/new`);
    await page.waitForSelector('#pool-v3-deploy', { timeout: 30000 });
    assert.equal(await page.$('input[name=bond]'), null);
    await page.click('#pool-v3-deploy');
    await page.waitForFunction(() => /Transaction confirmed/.test(document.getElementById('pool-v3-out')?.textContent ?? ''), null, { timeout: 60000 });
    factoryAddress = await page.$eval('#pool-v3-out a.hash', (a) => a.textContent.trim());
    const code = await provider.getCode(factoryAddress);
    const hash = Buffer.from(await crypto.subtle.digest('SHA-256', ethers.getBytes(code))).toString('hex');
    assert.equal(hash, artifacts.PoolFactory3.runtimeSha256, 'the deployed code is the build');
  });

  let pool;
  const contract = () => new ethers.Contract(pool, artifacts.AetherPool3.abi, provider);
  await step('with the factory a new pool gets the server account and its bond', async () => {
    await page.goto(`${RPC}/pools/new`);
    await page.waitForSelector('input[name=bond]', { timeout: 30000 });
    assert.equal(await page.$('#pool-v3-deploy'), null);
    assert.equal(await page.$('#pool-v2-deploy'), null);
    await page.fill('input[name=name]', 'Summary pool');
    await page.fill('input[name=relayer]', server.address);
    await page.fill('input[name=bond]', '2');
    await page.click('#pool-create');
    await page.waitForURL(/\/pool\/0x/, { timeout: 90000 });
    pool = page.url().match(/0x[0-9a-fA-F]{40}/)[0];
    assert.equal(await contract().relayer(), server.address);
    assert.equal(await contract().bond(), 2n * 10n ** 18n);
    assert.equal(await contract().bondHeld(), 2n * 10n ** 18n, 'the bond went in with the second signature');
    await page.waitForSelector('#op-bond-in', { timeout: 30000 });
    const text = await page.textContent('#app');
    assert.match(text, /Bond/);
    assert.match(text, /Gas paid by the pool/);
  });

  await step('the operator deposits more and withdraws the bond', async () => {
    await page.fill('#op-form input[name=bond]', '1');
    await page.click('#op-bond-in');
    await until(async () => (await contract().bondHeld()) === 3n * 10n ** 18n);
    // The page draws itself again after a confirmed call; fill the form only after that.
    await page.waitForTimeout(2500);
    await page.waitForSelector('#op-bond-out:not([disabled])', { timeout: 30000 });
    await page.fill('#op-form input[name=bond]', '3');
    await page.click('#op-bond-out');
    await until(async () => (await contract().bondHeld()) === 0n);
  });

  await step('the address page of a version 3 pool recognises it as a pool', async () => {
    await page.goto(`${RPC}/address/${pool}`);
    await page.waitForSelector('#app h1', { timeout: 30000 });
    await page.waitForFunction((p) => document.querySelector(`a[href="/pool/${p}"]`), pool, { timeout: 30000 });
  });

  await step('the page reports no JavaScript error', async () => { assert.deepEqual(errors, []); });
} finally {
  await browser?.close();
  node.kill('SIGKILL');
}
console.log(failed ? `FAILED ${failed}` : 'All passed.');
process.exit(failed ? 1 : 0);

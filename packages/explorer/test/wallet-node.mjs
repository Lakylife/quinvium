// A wallet whose own node does not answer (MetaMask keeps the node it got when the network was added, and that node can be
// overloaded): the Explorer gives the wallet the block, the gas and the fee from the node the page reads from, so the wallet
// is asked to sign at once, and the button says right after the click that it waits for the wallet and where its window is.
// Real Chromium against a real dev node; anything the wallet would ask its own node never gets an answer.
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
const PORT = 8783;
const RPC = `http://127.0.0.1:${PORT}`;
const wallet = ethers.Wallet.fromPhrase('test test test test test test test test test test test junk');
const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true, pollingInterval: 200 });
const until = async (fn, ms = 60000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn().catch(() => null);
    if (v) return v;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('timed out');
};
let failed = 0;
const step = async (name, fn) => {
  try { const note = await fn(); console.log(`[OK  ] ${name}${note ? ` (${note})` : ''}`); } catch (e) { failed += 1; console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}`); }
};

const node = spawn(process.execPath, ['--no-warnings', nodeCli, '--network', 'dev', '--data-dir', mkdtempSync(join(tmpdir(), 'aether-walletnode-')), '--dev-mine', '--miner-address', wallet.address,
  '--rpc-port', String(PORT), '--p2p-port', String(PORT + 1), '--stratum-port', String(PORT + 2)], { stdio: 'ignore' });
let browser;
try {
  await until(async () => (await provider.getBalance(wallet.address)) >= 8n * 10n ** 18n, 120000);
  const signer = wallet.connect(provider);
  const factory = new ethers.Contract(artifacts.PoolFactory.address, artifacts.PoolFactory.abi, signer);
  const r = await (await factory.createPool('Test pool', 'http://127.0.0.1:1', 100, 32, 16)).wait();
  const pool = r.logs.map((l) => { try { return factory.interface.parseLog(l); } catch { return null; } }).find((e) => e?.name === 'PoolCreated').args.pool;

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1300, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The wallet: its accounts, its network and sending answer at once; whatever it would ask its own node hangs.
  const asked = [];
  const sent = [];
  await page.exposeFunction('__wallet', async (method, params) => {
    switch (method) {
      case 'eth_requestAccounts': case 'eth_accounts': return { result: [wallet.address] };
      case 'eth_chainId': return { result: '0xccb3' };
      case 'eth_sendTransaction': {
        const t = params[0];
        sent.push({ at: Date.now(), tx: t });
        const tx = await signer.sendTransaction({ to: t.to, data: t.data, value: t.value ?? 0n, gasLimit: t.gas, maxFeePerGas: t.maxFeePerGas, maxPriorityFeePerGas: t.maxPriorityFeePerGas });
        return { result: tx.hash };
      }
      default: asked.push(method); return new Promise(() => {});
    }
  });
  await page.addInitScript(() => {
    const request = async ({ method, params }) => { const r = await window.__wallet(method, params); if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.result; };
    window.ethereum = { request, on() {}, removeListener() {} };
    try { localStorage.setItem('aether.lang', 'en'); localStorage.setItem('aether.wallet', 'injected'); } catch { /* test only */ }
  });
  await page.goto(`${RPC}/pool/${pool}`);
  await page.waitForSelector('#op-url', { timeout: 30000 });
  await page.waitForTimeout(1500);

  let clicked = 0;
  await step('right after the click the button says that it waits for the wallet and where its window is', async () => {
    await page.fill('#op-form input[name=url]', 'https://pool.example.org');
    clicked = Date.now();
    await page.click('#op-url');
    await page.waitForFunction(() => /Waiting for confirmation in your wallet/.test(document.getElementById('op-out')?.textContent ?? ''), null, { timeout: 1500 });
    assert.match(await page.textContent('#op-out'), /No window\?/);
  });
  await step('the wallet is asked to sign at once, with the gas and the fee from the page\'s node', async () => {
    await until(async () => sent.length > 0, 15000);
    const { at, tx } = sent[0];
    assert.ok(tx.gas && BigInt(tx.gas) > 21000n, `gas ${tx.gas}`);
    assert.ok(tx.maxFeePerGas && tx.maxPriorityFeePerGas, 'the fee is filled in');
    assert.ok(BigInt(tx.maxPriorityFeePerGas) <= BigInt(tx.maxFeePerGas) && BigInt(tx.maxFeePerGas) <= 100n * 10n ** 9n, `fee ${tx.maxFeePerGas}`);
    return `${((at - clicked) / 1000).toFixed(1)} s after the click`;
  });
  await step('the transaction is confirmed and the change is on chain', async () => {
    await page.waitForFunction(() => /Transaction confirmed/.test(document.getElementById('op-out')?.textContent ?? ''), null, { timeout: 60000 });
    assert.equal(await new ethers.Contract(pool, artifacts.AetherPool.abi, provider).url(), 'https://pool.example.org');
  });
  await step('the wallet was never made to ask its own node', () => {
    // A transaction the page's node does not have yet may be looked up in the wallet too; that one does not hold anything up.
    assert.deepEqual(asked.filter((m) => m !== 'eth_getTransactionByHash'), []);
  });
  await step('the page reports no JavaScript error', () => { assert.deepEqual(errors, []); });
} finally {
  await browser?.close();
  node.kill('SIGKILL');
}
console.log(failed ? `FAILED ${failed}` : 'All passed.');
process.exit(failed ? 1 : 0);

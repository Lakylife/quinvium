// Pool pages in real Chromium against a real node. The wallet signs real transactions with a key from the test.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { ethers } from 'ethers';

const here = dirname(fileURLToPath(import.meta.url));
const nodeCli = join(here, '..', '..', 'node', 'src', 'cli.js');
const PORT = 8767;
const RPC = `http://127.0.0.1:${PORT}`;
const wallet = ethers.Wallet.createRandom();

let failed = false;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`[OK  ] ${name}`);
  } catch (e) {
    failed = true;
    console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}`);
    throw e;
  }
};

const node = spawn(process.execPath, ['--no-warnings', nodeCli, '--network', 'dev', '--data-dir', mkdtempSync(join(tmpdir(), 'aether-pools-')),
  '--rpc-port', String(PORT), '--p2p-port', String(PORT + 1), '--stratum-port', String(PORT + 2), '--dev-mine', '--miner-address', wallet.address], { stdio: 'ignore' });
const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true, cacheTimeout: -1, pollingInterval: 100 });
const rpc = async (method, params = []) => {
  const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return r.json();
};

async function bridge(method, params = []) {
  switch (method) {
    case 'eth_accounts':
    case 'eth_requestAccounts': return { result: [wallet.address] };
    case 'eth_chainId': return { result: '0xccb3' };
    case 'eth_sendTransaction': {
      const { from: _from, gas, ...tx } = params[0];
      const sent = await wallet.connect(provider).sendTransaction({ ...tx, gasLimit: gas });
      return { result: sent.hash };
    }
    default: return rpc(method, params);
  }
}

let browser;
try {
  for (let i = 0; i < 300; i++) {
    const ok = await rpc('eth_blockNumber').then((r) => BigInt(r.result) >= 3n).catch(() => false);
    if (ok) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.exposeFunction('walletBridge', bridge);
  await page.addInitScript(() => {
    if (!localStorage.getItem('aether.lang')) localStorage.setItem('aether.lang', 'cs');
    localStorage.setItem('aether.wallet', 'injected');
    window.ethereum = {
      async request({ method, params }) {
        const r = await window.walletBridge(method, params);
        if (r.error) throw Object.assign(new Error(r.error.message), r.error);
        return r.result;
      },
      on() {}, removeListener() {},
    };
  });
  let pool;

  await step('an empty list invites creating one', async () => {
    await page.goto(`${RPC}/#/pools`);
    await page.getByText('Zatím tu žádný pool není').waitFor();
    assert.ok(await page.locator('a[data-nav=\"pools\"].active').count());
    assert.equal(await page.locator('#pool-form').count(), 0, 'seznam a založení jsou zvlášť');
    await page.click('a[href="/pools/new"]');
    await page.locator('#pool-form').waitFor();
  });

  await step('the contract rejects an excessive fee and the user understands why', async () => {
    await page.locator('input[name="name"]').fill('Vysoký poplatek');
    await page.locator('input[name="fee"]').fill('9');
    await page.locator('#pool-create').click();
    await page.getByText('Poplatek smí být nejvýše 5').waitFor({ timeout: 20000 });
  });

  await step('creating a pool goes to its page', async () => {
    await page.locator('input[name="name"]').fill('Domácí pool');
    await page.locator('input[name="url"]').fill('http://192.168.1.50:8547');
    await page.locator('input[name="fee"]').fill('1,5');
    await page.locator('#pool-create').click();
    await page.waitForURL(/\/pool\/0x[0-9a-fA-F]{40}\?created=1$/, { timeout: 30000 });
    pool = new URL(page.url()).pathname.split('/').pop();
    await page.getByRole('heading', { name: 'Domácí pool' }).waitFor();
    // The creator immediately sees what next: start the pool server, share mining and publish the address.
    await page.locator('.created-card', { hasText: 'Pool je založený. Co dál' }).waitFor();
    const text = await page.locator('#app').innerText();
    assert.match(text, /1,5 %/);
    assert.match(text, /stratum\+tcp:\/\/192\.168\.1\.50:3335/);
    assert.match(text, /dělí se za posledních/i);
    assert.match(text, /128 min/i, 'okno 16 kol po 32 blocích');
  });

  await step('miner and operator status', async () => {
    await page.locator('#miner-check').click();
    await page.getByText('K výběru: 0').waitFor();
    assert.ok(await page.locator('#op-form').count(), 'provozovatel vidí svou část');
    await page.locator('#op-form input[name="url"]').fill('http://192.168.1.51:8547');
    await page.locator('#op-url').click();
    await page.getByText('Transakce potvrzena').waitFor({ timeout: 20000 });
    const c = new ethers.Contract(pool, ['function url() view returns (string)'], provider);
    assert.equal(await c.url(), 'http://192.168.1.51:8547');
  });

  await step('connection like large pools: server, name, password and commands for programs', async () => {
    await page.goto(`${RPC}/#/pool/${pool}`);
    await page.locator('#connect .badge', { hasText: 'Server neověřen' }).waitFor();
    const card = await page.locator('#connect').innerText();
    assert.match(card, /stratum\+tcp:\/\/192\.168\.1\.51:3335/);
    assert.ok(card.includes('VAŠE_ADRESA.rig1'), 'jméno je adresa peněženky a název zařízení, místo adresy zástupný text');
    assert.ok(!card.includes(wallet.address), 'návod neukazuje adresu připojené peněženky');
    assert.match(card, /Místo VAŠE_ADRESA vložte adresu peněženky/);
    assert.match(card, /Ethash/);
    await page.click('[data-tool="trex"]');
    const trex = await page.locator('[data-tool-body="trex"] pre').innerText();
    assert.equal(trex, 't-rex -a ethash -o stratum+tcp://192.168.1.51:3335 -u VAŠE_ADRESA -w rig1 -p x');
    // An unverified server may speak only Stratum: the Quinvium app and quintium-miner, which need its RPC, are not offered.
    assert.equal(await page.locator('[data-tool="app"], [data-tool="cli"]').count(), 0, 'bez ověřeného serveru jen programy pro Stratum');
    assert.ok(await page.locator('[data-tool-body="lol"]').isHidden(), 'vidět je jen vybraný program');
  });

  await step("one's own address can be found among thousands of miners and the pool list has search", async () => {
    await page.goto(`${RPC}/#/pool/${pool}`);
    await page.fill('#miner-find input[name=miner]', wallet.address);
    await page.press('#miner-find input[name=miner]', 'Enter');
    await page.waitForURL(/\?miner=0x/);
    await page.getByText('Tato adresa v okně poolu neposlala žádný podíl.').waitFor();
    await page.click('text=← Všichni těžaři');
    await page.getByText('V okně poolu zatím nikdo neposlal podíl.').waitFor();
    await page.goto(`${RPC}/#/pools`);
    // A pool without a block or miners in 48 hours is not offered; it can be shown, and its page stays open.
    await page.locator('#all-pools h2', { hasText: /Pooly s kontraktem\s*0$/ }).waitFor();
    assert.equal(await page.locator('#all-pools tr[data-href]', { hasText: 'Domácí pool' }).count(), 0, 'nečinný pool v seznamu není');
    await page.getByText('Skryto poolů bez serveru nebo bez činnosti za posledních 48 hodin: 1.').waitFor();
    await page.fill('#pool-find input[name=q]', pool);
    await page.press('#pool-find input[name=q]', 'Enter');
    await page.locator('#all-pools tr[data-href]', { hasText: 'Domácí pool' }).waitFor();
    await page.goto(`${RPC}/#/pools`);
    await page.click('#all-pools >> text=Zobrazit je');
    await page.locator('#all-pools tr[data-href]', { hasText: 'Domácí pool' }).waitFor();
    assert.match(await page.locator('#all-pools tr[data-href]', { hasText: 'Domácí pool' }).innerText(), /Nečinný 48 h/);
    await page.fill('#pool-find input[name=q]', 'nic takového');
    await page.press('#pool-find input[name=q]', 'Enter');
    await page.getByText('Hledání „nic takového“ neodpovídá žádný pool.').waitFor();
    await page.fill('#pool-find input[name=q]', 'domácí');
    await page.press('#pool-find input[name=q]', 'Enter');
    await page.locator('#all-pools tr[data-href]', { hasText: 'Domácí pool' }).waitFor();
  });

  await step("pool accounts, miners and the pool on the operator's and the contract's page", async () => {
    await page.goto(`${RPC}/#/pool/${pool}`);
    await page.getByText('Hospodaření poolu').waitFor();
    const text = await page.locator('#app').innerText();
    for (const part of ['Odměny za bloky', 'Vyplaceno těžařům', 'Poplatek provozovatele celkem', 'k výběru', 'Těžaři v okně poolu', 'Těžaři za posledních ', 'V okně poolu zatím nikdo neposlal podíl.', 'tvůrce poolu, dostává poplatek 1,5 %']) {
      assert.ok(text.includes(part), `stránka poolu ukazuje ${part}`);
    }
    await page.goto(`${RPC}/#/address/${wallet.address}`);
    await page.getByText('Provozuje pooly').waitFor();
    assert.ok(await page.locator('tr[data-href]', { hasText: 'Domácí pool' }).count(), 'tvůrce má pool u sebe');
    await page.goto(`${RPC}/#/address/${pool}`);
    await page.getByText('Tohle je kontrakt těžebního poolu Domácí pool').waitFor();
    assert.match(await page.locator('#app').innerText(), /Přijato v transakcích/);
    await page.getByText('Přehled poolu →').click();
    await page.getByRole('heading', { name: 'Domácí pool' }).waitFor();
  });

  await step('the pool is in the list and the row leads to its details', async () => {
    await page.goto(`${RPC}/#/pools?all=1`);
    await page.locator('tr[data-href]', { hasText: 'Domácí pool' }).locator('td').nth(1).click();
    await page.getByRole('heading', { name: 'Domácí pool' }).waitFor();
  });

  await step('a foreign address does not pass for a pool', async () => {
    await page.goto(`${RPC}/#/pool/${wallet.address}`);
    await page.getByText('není pool z továrny').waitFor();
  });

  await step('all languages work and the page remembers the choice', async () => {
    for (const [code, text] of [['de', 'Gebühr'], ['es', 'Comisión'], ['fr', 'Frais'], ['en', 'Fee']]) {
      await page.goto(`${RPC}/#/pools`);
      await page.click('#lang-btn');
      await page.click(`[data-lang=${code}]`);
      await page.locator('th', { hasText: text }).first().waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.lang), code);
    }
    await page.reload();
    await page.locator('th', { hasText: 'Fee' }).first().waitFor();
    assert.equal(await page.textContent('#lang-label'), 'EN');
    assert.equal(await page.getAttribute('[data-lang=en]', 'aria-checked'), 'true');
    await page.click('#lang-btn');
    await page.click('[data-lang=de]');
    await page.goto(`${RPC}/#/apps`);
    await page.getByRole('heading', { name: 'Notar' }).waitFor();
  });

  await step('narrow screen: the pool page does not overflow sideways', async () => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`${RPC}/#/pool/${pool}`);
    await page.locator('#miner-check').waitFor();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(wide <= 0, `přesah ${wide} px`);
  });

  await step('the page reports no error', async () => assert.deepEqual(errors, []));
} finally {
  await browser?.close();
  provider.destroy();
  node.kill('SIGTERM');
}
console.log(failed ? 'NEPROŠLO' : 'Vše prošlo.');
process.exit(failed ? 1 : 0);

// A two-chain sell offer. Seller and buyer use independent Chromium profiles.
// The buyer starts without QU and signs only the take on that chain.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { chromium } from 'playwright';
import { makeChain, WEI } from '../../bridge/test/helpers/chains.js';

const [admin, seller, buyer] = Array.from({ length: 3 }, () => ethers.Wallet.createRandom());
const exchange = ethers.getCreateAddress({ from: admin.address, nonce: 0 });
const A = makeChain(52414n, 'aether', [admin, seller], {
  staticDir: fileURLToPath(new URL('../public', import.meta.url)), p2pExchange4: exchange,
});
const B = makeChain(52415n, 'bnb', [admin, seller, buyer]);
const url = (side) => `http://127.0.0.1:${side.node.rpc.port}`;
const broadcasts = [];
const errors = [];
const locked = new Set();   // accounts whose wallet gives no address
let browser, beat, stop = false;
let jump = 0;

async function open(account, deployments) {
  const page = await browser.newPage();
  page.setDefaultTimeout(45000);
  page.on('pageerror', (err) => errors.push(err.name));
  let side = A;
  await page.exposeFunction('walletBridge', async (method, params) => {
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return locked.has(account.address) ? [] : [account.address];
    if (method === 'eth_chainId') return ethers.toQuantity(side.id);
    if (method === 'wallet_switchEthereumChain') {
      const id = BigInt(params[0].chainId);
      assert.ok(id === A.id || id === B.id);
      side = id === A.id ? A : B;
      return null;
    }
    if (method === 'eth_signTypedData_v4') {
      const { domain, types, message } = JSON.parse(params[1]);
      assert.equal(domain.version, '2');
      assert.equal(ethers.getAddress(domain.verifyingContract), exchange);
      assert.equal(BigInt(domain.chainId), A.id);
      delete types.EIP712Domain;
      return account.signTypedData(domain, types, message);
    }
    if (method === 'eth_sendTransaction') {
      const { from, gas, ...tx } = params[0];
      assert.equal(ethers.getAddress(from), account.address);
      const network = side;
      const sent = await network.connect(account).sendTransaction({ ...tx, gasLimit: gas });
      broadcasts.push({ side: network.id, from: account.address, selector: tx.data.slice(0, 10) });
      return sent.hash;
    }
    return side.provider.send(method, params ?? []);
  });
  await page.addInitScript(() => {
    localStorage.setItem('aether.lang', 'en');
    window.AETHER_TEST_BELL_MS = 1000;
    localStorage.setItem('aether.wallet', 'injected');
    window.ethereum = { request: ({ method, params }) => window.walletBridge(method, params), on() {}, removeListener() {} };
  });
  await page.route('**/deployments.json', (r) => r.fulfill({ json: deployments }));
  await page.goto(`${url(A)}/p2p?exchange=4`);
  await page.locator('[data-lab]').waitFor();
  return page;
}

try {
  await A.start();
  await B.start();
  A.state.clock = B.state.clock = Math.floor(Date.now() / 1000) - 60;
  const vault = await B.deploy('P2PVault', admin);
  const token = await B.deploy('StableToken', admin, 'Test USD', 'USDT', 18, admin.address);
  await B.ok(token.configureMinter(admin.address, 1000n * WEI));
  await B.ok(token.mint(buyer.address, 10n * WEI));
  const ex = await A.deploy('P2PExchange4', admin, [B.id], [vault.target]);
  assert.equal(ex.target, exchange);
  const deployments = { [A.id]: { p2pExchange4: ex.target, p2pPairs: [{
    chainId: Number(B.id), network: 'Local B', token: token.target, symbol: 'USDT', decimals: 18,
    swap: vault.target, rpc: url(B), currency: { name: 'dBNB', symbol: 'dBNB', decimals: 18 },
  }] } };
  // Advance simulated chain time by the target interval. One-second blocks
  // drive the local difficulty up until the test stops making timely blocks.
  beat = (async () => {
    while (!stop) {
      const dt = jump || 15;
      jump = 0;
      await A.mine(dt);
      await B.mine(dt);
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  })();
  browser = await chromium.launch();
  const s = await open(seller, deployments);
  const b = await open(buyer, deployments);
  const action = (page, id, run) => page.locator(`#trade-${id} [data-run="${run}"]`);
  const take = async (relay) => {
    await b.locator('.ob-list.asks .ob-row').first().click();
    const form = b.locator('.p2p-take');
    await form.locator('[name=amount]').fill('100');
    if (relay) {
      await form.getByText(/Optional relay fee/).waitFor();
      await form.locator('[data-v4-relay]').check();
    }
    await form.locator('[data-go]').click();
    await form.waitFor({ state: 'detached' });
    if (relay) await s.locator('[data-relay]').first().click();
  };
  await s.locator('#p2p-form [name=amount]').fill('500');
  await s.locator('#p2p-form [name=price]').fill('0.01');
  await s.locator('#p2p-post').click();
  await s.locator('[data-trade="o1"]').waitFor();
  assert.equal((await ex.hashlocksOf(1)).length, 8);
  assert.equal(await A.provider.getBalance(buyer.address), 0n);
  await take(true);
  await action(b, 1, 'v4Pay').waitFor();
  await s.locator('#trade-1').getByText(/Waiting for the buyer/).waitFor();
  const tr = await ex.getTrade(1);
  assert.equal(tr.state, 2n);
  assert.equal((await vault.getLock(tr.counterLockId)).state, 0n);
  assert.equal(await action(s, 1, 'v4Collect').count(), 0);
  assert.equal(await s.locator('#bell-pop .bell-item.act').count(), 0);
  console.log('[OK] A relayed take locks QU without claiming the buyer has paid');
  await action(b, 1, 'v4Pay').click();
  await action(s, 1, 'v4Collect').waitFor();
  await s.reload();
  await s.locator('#bell-badge:not([hidden])').waitFor();
  await action(s, 1, 'v4Collect').click();
  await action(s, 1, 'v4Settle').click();
  await b.locator('tr[data-trade="1"]').waitFor();
  const [fee] = await ex.relayFeesOf(1);
  assert.equal(await A.provider.getBalance(buyer.address), 100n * WEI - fee.amount);
  assert.equal(await token.balanceOf(seller.address), WEI);
  assert.equal(broadcasts.filter((x) => x.side === A.id && x.from === buyer.address).length, 0);
  console.log('[OK] Seller reload, collection and settlement for a buyer without QU');
  await take(false);
  await action(b, 2, 'v4Pay').click();
  await action(s, 2, 'v4Collect').waitFor();
  jump = 4 * 3600 + 300;
  await action(b, 2, 'v4RefundOther').click();
  await b.locator('#trade-2').getByText(/Payment refunded/).waitFor();
  jump = 4 * 3600;
  await action(s, 2, 'v4RefundQu').click();
  await s.locator('tr[data-trade="2"]').waitFor();
  assert.equal((await ex.getTrade(2)).state, 4n);
  assert.equal(await ex.heldOf(1), 400n * WEI);
  assert.equal(await token.balanceOf(buyer.address), 9n * WEI);
  console.log('[OK] Direct take and both manual refunds after the seller remains offline');

  // Automatic collection: the seller turns it on once, then does nothing and the wallet is even locked.
  await s.locator('[data-auto-on]').click();
  await s.locator('[data-auto="on"]').waitFor();
  const helper = await s.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.includes('.auto.') && k.endsWith('.helper'))[1]));
  const helperAddress = new ethers.Wallet(helper.key).address;
  assert.equal(ethers.getAddress(helper.seller), seller.address);
  assert.ok(await B.provider.getBalance(helperAddress) > 0n);
  locked.add(seller.address);
  await s.reload();
  await s.locator('[data-lab]').waitFor();
  const sent = broadcasts.filter((x) => x.from === seller.address).length;
  const before = await token.balanceOf(seller.address);
  await take(false);
  await action(b, 3, 'v4Pay').waitFor();
  // Before the payment exists the secret stays in the seller's browser.
  await new Promise((resolve) => setTimeout(resolve, 3000));
  assert.equal(await vault.revealed((await ex.getTrade(3)).hashlock), ethers.ZeroHash);
  await action(b, 3, 'v4Pay').click();
  await action(b, 3, 'v4Settle').click();
  await b.locator('tr[data-trade="3"]').waitFor();
  assert.equal(await token.balanceOf(seller.address) - before, WEI, 'the payment went to the seller, not to the helper');
  assert.equal(await token.balanceOf(helperAddress), 0n);
  assert.equal(broadcasts.filter((x) => x.from === seller.address).length, sent, 'the seller signed nothing');
  console.log('[OK] A locked seller wallet: the payment is collected automatically and goes to the seller');

  locked.delete(seller.address);
  await s.reload();
  await s.locator('[data-auto-off]').click();
  await s.locator('[data-auto="off"]').waitFor();
  assert.ok(await B.provider.getBalance(helperAddress) < 10n ** 15n, 'the fee money is back');
  assert.equal(await s.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith('.helper')).length), 0);
  assert.deepEqual(errors, []);
  console.log('[OK] Turning it off returns the fee money and forgets the helper key');
} finally {
  stop = true;
  await beat;
  await browser?.close();
  await A.stop();
  await B.stop();
}

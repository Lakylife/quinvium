// Disposable integration fixture. No external RPC, wallet data, peer seeds or persisted configuration.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { ethers } from 'ethers';
import { makeChain, WEI } from '../packages/bridge/test/helpers/chains.js';
import { localPair } from '../packages/mobile/src/core/p2p4-local.js';

const { values } = parseArgs({ options: {
  fund: { type: 'string', multiple: true, default: [] }, check: { type: 'boolean', default: false },
} });
if (values.fund.length > 10) throw Error('Use up to ten disposable test addresses');
const addresses = new Set(values.fund.map((a) => ethers.getAddress(a)));
if (addresses.has(ethers.ZeroAddress)) throw Error('Provide nonzero local test addresses');
if (values.check) addresses.add(ethers.Wallet.createRandom().address);
if (!addresses.size) throw Error('Provide --fund TEST_ADDRESS for each test account or use --check');
const [admin, issuer] = [ethers.Wallet.createRandom(), ethers.Wallet.createRandom()];
const users = [...addresses].map((address) => ({ address }));
const p2pExchange4 = ethers.getCreateAddress({ from: admin.address, nonce: 0 });
const temp = mkdtempSync(join(tmpdir(), 'quinvium-local-exchange-'));
const staticDir = join(temp, 'explorer');
const config = { rpcHost: '127.0.0.1', maxInbound: 0, lan: false, seeds: [], powThreads: 0 };
const Q = makeChain(52414n, 'qu-local', [admin, ...users], { ...config, staticDir, p2pExchange4 });
const B = makeChain(52415n, 'counter-local', [issuer, ...users], config);
const url = (chain) => 'http://127.0.0.1:' + chain.node.rpc.port;
const started = [];
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { stopping = true; });
try {
  cpSync(new URL('../packages/explorer/public/', import.meta.url), staticDir, { recursive: true });
  const deployments = join(staticDir, 'deployments.json');
  writeFileSync(deployments, '{}');
  const start = Math.floor(Date.now() / 1000) - 60 - 15 * users.length;
  for (const chain of [Q, B]) {
    await chain.start();
    started.push(chain);
    chain.state.clock = start;
    await chain.mine();
  }
  const vault = await B.deploy('P2PVault', issuer);
  const token = await B.deploy('StableToken', issuer, 'Local test token', 'dUSDT', 18, issuer.address);
  await B.ok(token.configureMinter(issuer.address, 100000n * WEI));
  for (const address of addresses) await B.ok(token.mint(address, 1000n * WEI));
  const exchange = await Q.deploy('P2PExchange4', admin, [B.id], [vault.target]);
  assert.equal(exchange.target, p2pExchange4);
  assert.equal(await exchange.counterSwapOf(B.id), vault.target);
  await Q.mine(B.state.clock - Q.state.clock);
  const pair = { chainId: Number(B.id), network: 'Local 52415', rpc: url(B), token: token.target,
    swap: vault.target, symbol: 'dUSDT', decimals: 18, currency: { name: 'Local gas', symbol: 'dBNB', decimals: 18 } };
  const manifest = { [Q.id]: { p2pExchange4, p2pPairs: [pair] } };
  writeFileSync(deployments, JSON.stringify(manifest));
  const mobile = JSON.stringify({ rpc: url(Q), counterRpc: url(B), genesis: (await Q.provider.getBlock(0)).hash,
    counterGenesis: (await B.provider.getBlock(0)).hash, p2pExchange4, swap: vault.target, token: token.target });
  assert.equal(localPair(mobile, true).market.exchange, exchange.target);
  assert.equal(localPair(mobile, false), null);
  const page = url(Q) + '/p2p?exchange=4';
  assert.deepEqual(await (await fetch(url(Q) + '/deployments.json')).json(), manifest);
  assert.ok((await (await fetch(page)).text()).includes('app.js'));
  const published = await (await fetch(url(Q) + '/contracts.json')).json();
  for (const [name, chain, address] of [['P2PExchange4', Q, exchange.target], ['P2PVault', B, vault.target]]) {
    const code = await chain.provider.getCode(address);
    assert.notEqual(code, '0x');
    assert.equal(ethers.sha256(code).slice(2), published[name].runtimeSha256);
  }
  for (const address of addresses) assert.equal(await token.balanceOf(address), 1000n * WEI);
  if (values.check) {
    console.log('Both local chains, runtimes, test balances, Explorer and mobile configuration verified.');
  } else {
    console.log('Local test assets only. Stop with Ctrl+C. Restarting resets both chains.');
    console.log(page);
    console.log("EXPO_PUBLIC_P2P4_LOCAL='" + mobile + "'");
    while (!stopping) {
      await sleep(15000);
      if (!stopping) await Promise.all([Q.mine(15), B.mine(15)]);
    }
  }
} finally {
  await Promise.allSettled(started.map((s) => s.stop()));
  for (const chain of [Q, B]) rmSync(chain.node.opts.dataDir, { recursive: true, force: true });
  rmSync(temp, { recursive: true, force: true });
}

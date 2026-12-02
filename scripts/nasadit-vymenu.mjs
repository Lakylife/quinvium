#!/usr/bin/env node
// Deploys the P2P exchange of QU for USDT: P2PExchange on Quinvium and AtomicSwap on the BNB chain, from the same wallet,
// and writes both into packages/explorer/public/deployments.json (p2pExchange and p2pPairs) for the /p2p page.
// Usage: node scripts/nasadit-vymenu.mjs <Quinvium RPC> <BNB RPC> <phrase file> [USDT address on BNB]
// The BNB RPC is also written for the page, so it must be a public one that answers browsers (CORS).
// The phrase is never printed. Testnet and dev only: the script refuses Quinvium mainnet (52401) and BNB Chain (56).
// Neither contract has an owner, a fee or a pause; the deploying wallet gets no rights.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const [quRpc, bnbRpc, phraseFile, usdtArg] = process.argv.slice(2);
if (!quRpc || !bnbRpc || !phraseFile) throw new Error('Použití: nasadit-vymenu.mjs <RPC Quinvia> <RPC BNB> <soubor s frází> [adresa USDT na BNB]');
// USDT that the BNB Chain testnet faucet hands out (https://www.bnbchain.org/en/testnet-faucet).
const USDT_TESTNET = '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = JSON.parse(readFileSync(join(root, 'packages/contracts/dist/artifacts.json'), 'utf8'));
const output = join(root, 'packages/explorer/public/deployments.json');
const words = /(?:\b[a-z]+\b\s+){11,23}\b[a-z]+\b/.exec(readFileSync(phraseFile, 'utf8'));
if (!words) throw new Error('V souboru není fráze peněženky');
const phrase = words[0].trim().replace(/\s+/g, ' ');

const qu = new ethers.JsonRpcProvider(quRpc, undefined, { staticNetwork: true, cacheTimeout: -1 });
const bnb = new ethers.JsonRpcProvider(bnbRpc, undefined, { staticNetwork: true, cacheTimeout: -1 });
const [{ chainId: quChain }, { chainId: bnbChain }] = await Promise.all([qu.getNetwork(), bnb.getNetwork()]);
if (quChain === 52401n || bnbChain === 56n) throw new Error('Na mainnetu se výměna tímto skriptem nenasazuje');
const usdtAddress = ethers.getAddress(usdtArg ?? (bnbChain === 97n ? USDT_TESTNET : ''));
const usdt = new ethers.Contract(usdtAddress, ['function symbol() view returns (string)', 'function decimals() view returns (uint8)'], bnb);
const [symbol, decimals] = await Promise.all([usdt.symbol(), usdt.decimals()]);
console.log(`Token na síti ${bnbChain}: ${symbol}, ${decimals} desetinných míst (${usdtAddress})`);

async function deploy(name, provider) {
  const wallet = ethers.Wallet.fromPhrase(phrase, provider);
  const a = artifacts[name];
  const contract = await new ethers.ContractFactory(a.abi, a.bytecode, wallet).deploy();
  const tx = contract.deploymentTransaction();
  await contract.waitForDeployment();
  const code = await provider.getCode(contract.target);
  const hash = `0x${createHash('sha256').update(ethers.getBytes(code)).digest('hex')}`;
  if (a.runtimeSha256 && hash !== a.runtimeSha256) throw new Error(`${name}: kód v řetězci neodpovídá sestavení (${hash})`);
  console.log(`${name}: ${contract.target} (transakce ${tx.hash}, od ${wallet.address})`);
  return contract.target;
}

const exchange = await deploy('P2PExchange', qu);
const swap = await deploy('AtomicSwap', bnb);
const all = JSON.parse(readFileSync(output, 'utf8'));
const testnet = bnbChain === 97n;
all[quChain.toString()] = {
  ...(all[quChain.toString()] ?? {}),
  p2pExchange: exchange,
  p2pPairs: [{
    chainId: Number(bnbChain),
    network: testnet ? 'BNB Chain Testnet' : `Chain ${bnbChain}`,
    token: usdtAddress,
    symbol,
    decimals: Number(decimals),
    swap,
    rpc: bnbRpc,
    currency: { name: testnet ? 'Test BNB' : 'BNB', symbol: testnet ? 'tBNB' : 'BNB', decimals: 18 },
  }],
};
writeFileSync(output, `${JSON.stringify(all, null, 2)}\n`);
console.log(`Zapsáno do ${output}`);

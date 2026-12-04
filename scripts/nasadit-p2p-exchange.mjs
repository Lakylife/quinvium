#!/usr/bin/env node
// Deploys the P2P exchange (packages/contracts/src/P2PExchange.sol) and writes its address where the apps read it:
// packages/explorer/public/deployments.json (p2pExchange of the chain) and, on mainnet, MARKETS in packages/mobile/src/core/p2p.js
// and P2P_EXCHANGE in packages/announcer/src/p2p.js.
// Usage: node scripts/nasadit-p2p-exchange.mjs <rpc> <phrase file>
// The phrase is never printed. The wallet needs a little QU for the fee; the contract has no owner, so the deploying wallet
// gets no rights over it. Offers of the previous exchange stay there: their makers post them again on the new one.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const [rpc, phraseFile] = process.argv.slice(2);
if (!rpc || !phraseFile) throw new Error('Použití: nasadit-p2p-exchange.mjs <rpc> <soubor s frází>');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artifact = JSON.parse(readFileSync(join(root, 'packages/contracts/dist/artifacts.json'))).P2PExchange;
const provider = new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true, cacheTimeout: -1 });
const { chainId } = await provider.getNetwork();
const words = /(?:\b[a-z]+\b\s+){11,23}\b[a-z]+\b/.exec(readFileSync(phraseFile, 'utf8'));
if (!words) throw new Error('V souboru není fráze peněženky');
const wallet = ethers.Wallet.fromPhrase(words[0].trim().replace(/\s+/g, ' '), provider);
console.log(`Síť ${chainId}, peněženka ${wallet.address}, zůstatek ${ethers.formatEther(await provider.getBalance(wallet.address))}`);

const contract = await new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet).deploy();
const tx = contract.deploymentTransaction();
await contract.waitForDeployment();
console.log(`P2PExchange: ${contract.target} (transakce ${tx.hash})`);

// The Explorer uses the contract only when its code matches the build, and the buyer signs in this EIP-712 domain.
const code = await provider.getCode(contract.target);
const sha = createHash('sha256').update(ethers.getBytes(code)).digest('hex');
if (sha !== artifact.runtimeSha256) throw new Error(`Kód na řetězci (${sha}) nesedí se sestavením (${artifact.runtimeSha256})`);
const expected = ethers.TypedDataEncoder.hashDomain({ name: 'Quinvium P2P', version: '1', chainId, verifyingContract: contract.target });
if ((await contract.domainSeparator()) !== expected) throw new Error('domainSeparator nesedí');
console.log('Kód i doména EIP-712 sedí.');

const deployments = join(root, 'packages/explorer/public/deployments.json');
const all = JSON.parse(readFileSync(deployments, 'utf8'));
all[chainId.toString()] = { ...(all[chainId.toString()] ?? {}), p2pExchange: contract.target };
writeFileSync(deployments, `${JSON.stringify(all, null, 2)}\n`);
console.log(`Zapsáno do ${deployments}`);
if (chainId === 52401n) {
  const swap = (file, re) => {
    const path = join(root, file);
    const src = readFileSync(path, 'utf8');
    const next = src.replace(re, `$1${contract.target}$2`);
    if (next === src) throw new Error(`Adresu v ${path} se nepodařilo přepsat`);
    writeFileSync(path, next);
    console.log(`Zapsáno do ${path}`);
  };
  swap('packages/mobile/src/core/p2p.js', /(\[MAINNET\]: \{\n\s+exchange: ')0x[0-9a-fA-F]{40}(')/);
  swap('packages/announcer/src/p2p.js', /(export const P2P_EXCHANGE = ')0x[0-9a-fA-F]{40}(')/);
}

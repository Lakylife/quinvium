#!/usr/bin/env node
// Deploys the P2P exchange (packages/contracts/src/P2PExchange.sol) and writes its address where the apps read it:
// packages/explorer/public/deployments.json (p2pExchange of the chain) and, on mainnet, MARKETS in packages/mobile/src/core/p2p.js
// and P2P_EXCHANGE in packages/announcer/src/p2p.js.
// Usage: node scripts/nasadit-p2p-exchange.mjs <rpc> <file with phrase or private key>
// The phrase or key is never printed. The wallet needs a little QU for the fee; the contract has no owner, so the deploying wallet
// gets no rights over it. Offers of the previous exchange stay there: their makers post them again on the new one, and the
// Explorer shows them under p2pPrevious. Since offers hold their coins, deploy P2PVault on the other chain first
// (scripts/nasadit-p2p-vault.mjs): buy offers are paid by deposits there.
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
const secret = readFileSync(phraseFile, 'utf8');
const key = /\b(?:0x)?([0-9a-fA-F]{64})\b/.exec(secret);
const words = key ? null : /(?:\b[a-z]+\b\s+){11,23}\b[a-z]+\b/.exec(secret);
if (!key && !words) throw new Error('V souboru není fráze ani privátní klíč peněženky');
const wallet = key
  ? new ethers.Wallet(`0x${key[1]}`, provider)
  : ethers.Wallet.fromPhrase(words[0].trim().replace(/\s+/g, ' '), provider);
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
const before = all[chainId.toString()] ?? {};
all[chainId.toString()] = { ...before, p2pExchange: contract.target, ...(before.p2pExchange ? { p2pPrevious: before.p2pExchange } : {}) };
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
  // The wallet then reads the deposits that pay for buy offers (P2PVault must already be the pair's swap there).
  const mobile = join(root, 'packages/mobile/src/core/p2p.js');
  writeFileSync(mobile, readFileSync(mobile, 'utf8').replace(/(\n\s+held: )false/, '$1true'));
  swap('packages/announcer/src/p2p.js', /(export const P2P_EXCHANGE = ')0x[0-9a-fA-F]{40}(')/);
}

#!/usr/bin/env node
// Deploys P2PVault (packages/contracts/src/P2PVault.sol) on the other chain of the P2P market (BNB Smart Chain) and writes
// it as the pair's swap contract: packages/explorer/public/deployments.json (p2pPairs[].swap, the old AtomicSwap kept as
// swapPrevious for trades of the previous exchange) and, on BNB Chain, MARKETS in packages/mobile/src/core/p2p.js.
// Usage: node scripts/nasadit-p2p-vault.mjs <rpc of the other chain> <file with phrase or private key> [Quinvium chain id, default 52401]
// The phrase or key is never printed. The wallet needs a little BNB for the fee; the contract has no owner, so the deploying
// wallet gets no rights over it.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const [rpc, phraseFile, quinvium = '52401'] = process.argv.slice(2);
if (!rpc || !phraseFile) throw new Error('Použití: nasadit-p2p-vault.mjs <rpc druhé sítě> <soubor s frází> [chainId Quinvia]');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artifact = JSON.parse(readFileSync(join(root, 'packages/contracts/dist/artifacts.json'))).P2PVault;
const provider = new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true, cacheTimeout: -1 });
const { chainId } = await provider.getNetwork();
const deployments = join(root, 'packages/explorer/public/deployments.json');
const all = JSON.parse(readFileSync(deployments, 'utf8'));
const pair = all[quinvium]?.p2pPairs?.find((p) => BigInt(p.chainId) === chainId);
if (!pair) throw new Error(`V deployments.json chybí pár P2P pro síť ${chainId} na Quinviu ${quinvium}`);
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
console.log(`P2PVault: ${contract.target} (transakce ${tx.hash})`);

// The Explorer uses the contract only when its code matches the build.
const code = await provider.getCode(contract.target);
const sha = createHash('sha256').update(ethers.getBytes(code)).digest('hex');
if (sha !== artifact.runtimeSha256) throw new Error(`Kód na řetězci (${sha}) nesedí se sestavením (${artifact.runtimeSha256})`);
console.log('Kód sedí se sestavením.');

if (!pair.swapPrevious && pair.swap) pair.swapPrevious = pair.swap;
pair.swap = contract.target;
writeFileSync(deployments, `${JSON.stringify(all, null, 2)}\n`);
console.log(`Zapsáno do ${deployments}`);
if (quinvium === '52401') {
  const path = join(root, 'packages/mobile/src/core/p2p.js');
  const src = readFileSync(path, 'utf8');
  const next = src.replace(/(\n\s+swap: ')0x[0-9a-fA-F]{40}(')/, `$1${contract.target}$2`);
  if (next === src) throw new Error(`Adresu v ${path} se nepodařilo přepsat`);
  writeFileSync(path, next);
  console.log(`Zapsáno do ${path}`);
}

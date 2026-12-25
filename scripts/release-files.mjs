// Final desktop/node/wallet release inventory. Local files only. No signing or publishing.
import { createHash, createPublicKey, verify } from 'node:crypto';
import { createReadStream, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { nodeVersion } from './npm-node.mjs';

const SUMS = 'SHA256SUMS.txt';
export function inventory(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid release version');
  return [
    `Quinvium-${version}-Windows-x64.exe`,
    `Quinvium-${version}-Windows-x64.zip`,
    `Quinvium-${version}-macOS-x64.zip`,
    `Quinvium-Node-${version}.tar.gz`,
    `Quinvium-Node-${version}-Windows-x64.zip`,
    `Quinvium-Node-Miner-${version}-Windows-x64.zip`,
    `Quinvium-Wallet-Chrome-${version}.zip`,
  ];
}

function regular(path) {
  const stat = lstatSync(path);
  if (!stat.isFile() || !stat.size) throw new Error(`Expected a nonempty regular file: ${path}`);
}

async function sha256(path) {
  regular(path);
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

// Use the checksum-list fingerprint independently obtained from a trusted Notary record.
export async function checkDownload(path, list, expected, version) {
  const name = basename(path);
  if (!inventory(version).includes(name)) throw new Error('Unexpected artifact or version');
  if (!/^(?:0x)?[0-9a-f]{64}$/i.test(expected)) throw new Error('Expected the trusted SHA-256 of SHA256SUMS.txt');
  regular(list);
  const data = readFileSync(list);
  if (createHash('sha256').update(data).digest('hex') !== expected.toLowerCase().replace(/^0x/, ''))
    throw new Error('Checksum list does not match the trusted fingerprint');
  const matches = data.toString('utf8').split('\n').filter(line => line.endsWith(`  ${name}`));
  if (matches.length !== 1 || matches[0] !== `${await sha256(path)}  ${name}`) throw new Error('Download checksum mismatch or duplicate entry');
}

export async function checksums(dir, version) {
  const files = inventory(version);
  const extra = readdirSync(dir).filter(name => name !== SUMS && !files.includes(name));
  if (extra.length) throw new Error(`Unexpected release files: ${extra.join(', ')}`);
  let text = '';
  for (const name of files) {
    text += `${await sha256(join(dir, name))}  ${name}\n`;
  }
  return Buffer.from(text);
}

// Compare exact bytes, including line endings and order. The Notary record covers the whole file.
export async function checkRelease(dir, version, { create = false, copies = [] } = {}) {
  const data = await checksums(dir, version);
  const path = join(dir, SUMS);
  if (create) writeFileSync(path, data, { flag: 'wx' });
  for (const file of [path, ...copies]) {
    regular(file);
    if (!readFileSync(file).equals(data)) throw new Error(`Release checksum list mismatch: ${file}`);
  }
  return createHash('sha256').update(data).digest('hex');
}

// Detached approvals cover a fixed-purpose statement, never an arbitrary message supplied by the release.
export function statement(version, commit, sha256) {
  inventory(version);
  if (!/^[0-9a-f]{40}$/.test(commit) || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error('Expected full commit and SHA-256');
  return Buffer.from(`Lakylife/quinvium release approval v1\nversion=${version}\ncommit=${commit}\nsha256sums=${sha256}\n`);
}

// Optional preparatory check for a separately agreed roster. Each custody role must have its own public key.
export function checkApprovals(message, roster, approvals) {
  if (!Array.isArray(roster) || roster.length !== 3 || !Array.isArray(approvals)) throw new Error('Expected three reviewers and a list of approvals');
  const keys = new Map();
  const fingerprints = new Set();
  for (const { id, publicKey } of roster) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || keys.has(id)) throw new Error('Invalid or duplicate reviewer');
    if (typeof publicKey !== 'string' || !publicKey.startsWith('-----BEGIN PUBLIC KEY-----')) throw new Error('Expected a public key');
    const key = createPublicKey(publicKey);
    if (key.asymmetricKeyType !== 'ed25519') throw new Error('Expected an Ed25519 public key');
    const fp = key.export({ type: 'spki', format: 'der' }).toString('hex');
    if (fingerprints.has(fp)) throw new Error('Duplicate reviewer key');
    fingerprints.add(fp);
    keys.set(id, key);
  }
  const seen = new Set();
  for (const { id, signature } of approvals) {
    if (!keys.has(id) || seen.has(id)) throw new Error('Unknown or duplicate approval');
    if (typeof signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(signature) ||
        !verify(null, message, keys.get(id), Buffer.from(signature, 'base64'))) throw new Error(`Invalid signature for ${id}`);
    seen.add(id);
  }
  if (seen.size < 2) throw new Error('At least two independent approvals required');
  return [...seen];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  if (process.argv[2] === 'download') {
    if (process.argv.length !== 6) throw new Error('Usage: download <file> <SHA256SUMS.txt> <trusted-list-digest>');
    await checkDownload(process.argv[3], process.argv[4], process.argv[5], nodeVersion());
    console.log('The download matches the supplied checksum-list fingerprint.');
    process.exit(0);
  }
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    copy: { type: 'string', multiple: true }, commit: { type: 'string' },
    roster: { type: 'string' }, approvals: { type: 'string' },
  } });
  const [action, dir] = positionals;
  const quorum = action === 'quorum';
  const review = action === 'statement' || quorum;
  if (positionals.length !== 2 || !['create', 'verify', 'statement', 'quorum'].includes(action) ||
      (review ? !values.commit : values.commit !== undefined) ||
      (quorum ? !values.roster || !values.approvals : values.roster !== undefined || values.approvals !== undefined) ||
      (action === 'create' && values.copy)) throw new Error('Usage: see docs/RELEASING.md for release-files.mjs');
  const version = nodeVersion();
  const digest = await checkRelease(dir, version, { create: action === 'create', copies: values.copy });
  if (review) {
    const message = statement(version, values.commit, digest);
    if (quorum) {
      const json = file => JSON.parse(readFileSync(file, 'utf8'));
      const ids = checkApprovals(message, json(values.roster), json(values.approvals));
      console.log(`Approved by ${ids.join(', ')}. SHA-256 of ${SUMS} = 0x${digest}`);
    } else process.stdout.write(message);
  } else console.log(`Local inventory v${version} verified. SHA-256 of ${SUMS} = 0x${digest}. Approvals and platform signatures not checked.`);
}

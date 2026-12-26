// Run from an independently trusted checkout, never from the update media.
// Only "sign" runs the offline Ed25519 signer (offline-update.md).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants, copyFileSync, createReadStream, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyManifest } from '../packages/desktop/src/updater.cjs';

const MAX_MANIFEST = 16 * 1024;
const MAX_ZIP = 1024 * 1024 * 1024;
export const fingerprint = bytes => createHash('sha256').update(bytes).digest('hex');

export function archiveName(version) {
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version) || !version.split('.').every(n => Number.isSafeInteger(Number(n))))
    throw new Error('Invalid update version');
  return `quintium-${version}.zip`; // keep the existing testnet feed name
}

function regular(path, max) {
  const stat = lstatSync(path);
  if (!stat.isFile() || !stat.size || stat.size > max) throw new Error('Expected a nonempty regular file within size limit: ' + path);
  return stat.size;
}

// Reconstruct the document instead of signing unchecked fields, paths or ambiguous JSON.
export async function manifest(dir, version, notes) {
  const file = archiveName(version);
  if (typeof notes !== 'string') throw new Error('Invalid update notes');
  const path = join(dir, file);
  const size = regular(path, MAX_ZIP);
  const hash = createHash('sha256');
  const zip = createReadStream(path);
  for await (const chunk of zip) hash.update(chunk);
  if (zip.bytesRead !== size) throw new Error('ZIP size changed during review');
  const sha256 = hash.digest('hex');
  const bytes = Buffer.from(JSON.stringify({ version, file, sha256, size, platform: 'win32', notes }));
  if (bytes.length > MAX_MANIFEST) throw new Error('Update manifest too large');
  return bytes;
}

export async function review(dir, approved) {
  const path = join(dir, 'manifest.json');
  regular(path, MAX_MANIFEST);
  const bytes = readFileSync(path);
  if (fingerprint(bytes) !== approved) throw new Error('Update manifest differs from the independently approved fingerprint');
  const { version, notes } = JSON.parse(bytes.toString('utf8'));
  if (!bytes.equals(await manifest(dir, version, notes))) throw new Error('Windows update manifest or ZIP mismatch');
  return bytes;
}

// OpenSSL reads the private key on the offline machine. Sign only the bytes already reviewed,
// never a path that could have changed on the transfer medium.
export async function signOffline(dir, approved, key, output) {
  const bytes = await review(dir, approved);
  const work = mkdtempSync(join(tmpdir(), 'qu-sign-'));
  try {
    const input = join(work, 'manifest.json');
    writeFileSync(input, bytes, { flag: 'wx' });
    const raw = execFileSync('openssl', ['pkeyutl', '-sign', '-rawin', '-inkey', resolve(key), '-in', input],
      { stdio: ['inherit', 'pipe', 'inherit'] });
    verifyManifest(bytes, raw.toString('base64'), undefined, 'win32');
    writeFileSync(output, raw, { flag: 'wx', mode: 0o600 });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// Only the desktop verifier's built-in key can authorize a local handoff. No override or upload.
export async function stage(dir, approved, signatureFile, out) {
  const bytes = await review(dir, approved);
  if (regular(signatureFile, 64) !== 64) throw new Error('Expected a raw 64-byte Ed25519 signature');
  const signature = readFileSync(signatureFile).toString('base64');
  const { file } = verifyManifest(bytes, signature, undefined, 'win32');
  mkdirSync(out, { mode: 0o700 });
  copyFileSync(join(dir, file), join(out, file), constants.COPYFILE_EXCL);
  writeFileSync(join(out, 'manifest.json'), bytes, { flag: 'wx' });
  await review(out, approved);
  writeFileSync(join(out, 'manifest.sig'), signature, { flag: 'wx' });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [action, dir, approved, input, out] = process.argv.slice(2);
  if (action === 'review' && process.argv.length === 5) {
    console.log((await review(dir, approved)).toString('utf8'));
  } else if (action === 'sign' && process.argv.length === 7) {
    await signOffline(dir, approved, input, out);
    console.log('Verified detached signature written locally.');
  } else if (action === 'stage' && process.argv.length === 7) {
    await stage(dir, approved, input, out);
    console.log('Verified Windows testnet files staged locally. Nothing was published.');
  } else throw new Error('Expected review, sign or stage. See scripts/offline-update.md');
}

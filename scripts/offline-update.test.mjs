import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { verifyManifest } from '../packages/desktop/src/updater.cjs';
import { archiveName, fingerprint, manifest, review, signOffline, stage } from './offline-update.mjs';

const version = '2.21.1';
async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'qu-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const zip = join(dir, archiveName(version));
  const path = join(dir, 'manifest.json');
  writeFileSync(zip, 'archive contents');
  const bytes = await manifest(dir, version, 'Update');
  writeFileSync(path, bytes);
  return { dir, zip, bytes, path, digest: fingerprint(bytes) };
}

test('the existing desktop accepts the format but the staging tool refuses a foreign key', async t => {
  const { dir, bytes, digest } = await fixture(t);
  assert.deepEqual(await review(dir, digest), bytes);
  const { publicKey, privateKey } = generateKeyPairSync('ed25519'); // memory only
  const raw = sign(null, bytes, privateKey);
  const item = verifyManifest(bytes.toString(), raw.toString('base64'), publicKey, 'win32');
  assert.equal(item.version, version);
  assert.equal(item.file, 'quintium-2.21.1.zip');
  const sig = join(dir, 'test.sig');
  const out = join(dir, 'output');
  writeFileSync(sig, raw);
  await assert.rejects(stage(dir, digest, sig, out), /signature does not match/);
  writeFileSync(sig, raw.subarray(1));
  await assert.rejects(stage(dir, digest, sig, out), /64-byte/);
  assert.ok(!existsSync(out));
});

test('wrong approval or archive stops before asking a signer for credentials', async t => {
  const { dir, zip, digest } = await fixture(t);
  const sig = join(dir, 'test.sig');
  await assert.rejects(signOffline(dir, 'unapproved', 'missing-key', sig), /fingerprint/);
  writeFileSync(zip, 'changed contents');
  await assert.rejects(signOffline(dir, digest, 'missing-key', sig), /mismatch/);
  assert.ok(!existsSync(sig));
});

test('review rejects ambiguous documents even if their supplied fingerprints match', async t => {
  const { dir, path, bytes } = await fixture(t);
  for (const text of [bytes + '\n', bytes.toString().replace('win32', 'darwin'),
    bytes.toString().replace('quintium-', '../quintium-'), '{"notes":"other",' + bytes.toString().slice(1)]) {
    writeFileSync(path, text);
    await assert.rejects(review(dir, fingerprint(text)), /mismatch/);
  }
  await assert.rejects(manifest(dir, version, 'x'.repeat(16384)), /too large/);
  assert.throws(() => archiveName('../2.0.0'), /Invalid/);
});

test('review rejects a symlinked ZIP', { skip: process.platform === 'win32' }, async t => {
  const { dir, zip, path, digest } = await fixture(t);
  rmSync(zip);
  symlinkSync(path, zip);
  await assert.rejects(review(dir, digest), /regular file/);
});

test('the old single-step command never starts a build', () => {
  const build = fileURLToPath(new URL('./publish-update.mjs', import.meta.url));
  assert.throws(() => execFileSync(process.execPath, [build, version, 'notes'], { stdio: 'pipe' }), /Usage/);
});

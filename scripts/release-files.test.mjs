import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkApprovals, checkDownload, checkRelease, inventory, statement } from './release-files.mjs';
import { preflight } from './release-platform.mjs';
import { parseSums } from '../packages/desktop/src/release-check.cjs';
import { sha256From } from './winget-manifest.mjs';

const version = '2.21.0';
const files = inventory(version);
const create = { create: true };
const commit = 'a'.repeat(40);
const digest = 'b'.repeat(64);

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'qu-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of files) writeFileSync(join(dir, name), name);
  return dir;
}

test('the inventory follows the seven shipped assets, and desktop and winget can read new lists', async t => {
  const shipped = readFileSync(new URL('../packages/website/src/downloads/2.21.0/SHA256SUMS.txt', import.meta.url), 'utf8');
  assert.deepEqual(files, Object.keys(parseSums(shipped)));
  const dir = fixture(t);
  const hash = await checkRelease(dir, version, create);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(await checkRelease(dir, version), hash);
  const text = readFileSync(join(dir, 'SHA256SUMS.txt'), 'utf8');
  const sums = parseSums(text);
  assert.deepEqual(Object.keys(sums), files);
  assert.equal(sha256From(text, version), sums[files[4]].toUpperCase());
  await assert.rejects(checkRelease(dir, version, create), /EEXIST/);
});

test('missing, empty, unlisted, and mismatched-version artifacts stop finalization', async t => {
  const dir = fixture(t);
  const archive = join(dir, files[3]);
  rmSync(archive);
  await assert.rejects(checkRelease(dir, version, create), /ENOENT/);
  writeFileSync(archive, '');
  await assert.rejects(checkRelease(dir, version, create), /nonempty/);
  writeFileSync(archive, 'portable');
  await assert.rejects(checkRelease(dir, '2.21.1', create), /Unexpected/);
  writeFileSync(join(dir, 'forgotten-file'), 'x');
  await assert.rejects(checkRelease(dir, version, create), /Unexpected/);
  assert.throws(() => inventory('../2.21.0'), /Invalid/);
});

test('symlinks are refused', { skip: process.platform === 'win32' }, async t => {
  const dir = fixture(t);
  rmSync(join(dir, files[0]));
  symlinkSync(files[1], join(dir, files[0]));
  await assert.rejects(checkRelease(dir, version, create), /regular/);
});

test('modified artifacts, duplicate entries and different line endings stop verification', async t => {
  const dir = fixture(t);
  await checkRelease(dir, version, create);
  const manifest = join(dir, 'SHA256SUMS.txt');
  const original = readFileSync(manifest, 'utf8');
  const copy = join(fixture(t), 'copy');
  writeFileSync(copy, original);
  await checkRelease(dir, version, { copies: [copy] });
  writeFileSync(copy, original.replaceAll('\n', '\r\n'));
  await assert.rejects(checkRelease(dir, version, { copies: [copy] }), /mismatch/);
  writeFileSync(manifest, original + original);
  await assert.rejects(checkRelease(dir, version), /mismatch/);
  writeFileSync(manifest, original);
  writeFileSync(join(dir, files[2]), 'new macOS build');
  await assert.rejects(checkRelease(dir, version), /mismatch/);
});

test('a quorum binds distinct reviewers to the exact release, commit, and inventory', () => {
  // Throwaway test fixtures generated in memory. No credentials or key files.
  const pairs = ['one', 'two', 'three'].map(id => ({ id, ...generateKeyPairSync('ed25519') }));
  const roster = pairs.map(({ id, publicKey }) => ({ id, publicKey: publicKey.export({ type: 'spki', format: 'pem' }) }));
  const doc = statement(version, commit, digest);
  const [a, b, c] = pairs.map(({ id, privateKey }) => ({ id, signature: sign(null, doc, privateKey).toString('base64') }));
  assert.deepEqual(checkApprovals(doc, roster, [a, c]), ['one', 'three']);
  assert.deepEqual(checkApprovals(doc, roster, [a, b, c]), ['one', 'two', 'three']);
  assert.throws(() => checkApprovals(doc, roster, [a]), /two/);
  assert.throws(() => checkApprovals(doc, roster, [a, a]), /duplicate/);
  assert.throws(() => checkApprovals(doc, roster, [a, { ...b, id: 'outsider' }]), /Unknown/);
  assert.throws(() => checkApprovals(doc, roster, [a, { ...a, id: 'two' }]), /Invalid/);
  assert.throws(() => checkApprovals(doc, [roster[0], roster[1], { ...roster[0], id: 'clone' }], [a, b]), /Duplicate/);
  for (const changed of [statement('2.21.1', commit, digest), statement(version, 'c'.repeat(40), digest), statement(version, commit, '0'.repeat(64))])
    assert.throws(() => checkApprovals(changed, roster, [a, b]), /Invalid/);
  assert.throws(() => statement(version, 'abc', digest), /full commit/);
});

test('platform preflight forwards pinned identities, requires native checks and propagates failures', t => {
  const dir = fixture(t);
  const calls = [];
  const run = (...args) => calls.push(args);
  const mac = join(dir, 'Quinvium.app');
  mkdirSync(mac);
  preflight('darwin', 'TEAM123456', mac, run);
  assert.equal(calls.length, 4);
  assert.match(calls[1][1][2], /TEAM123456/);
  assert.ok(calls[3][1].includes('stapler'));
  const win = join(dir, files[0]);
  preflight('win32', digest, win, run);
  assert.equal(calls[4][2].env.QU_FILE, win);
  assert.equal(calls[4][2].env.QU_CERT_SHA256, digest);
  assert.throws(() => preflight('win32', 'wrong', win, run), /fingerprint/);
  assert.throws(() => preflight('linux', digest, win, run), /macOS or Windows/);
  assert.throws(() => preflight('darwin', 'TEAM123456', mac, () => { throw new Error('bad signature'); }), /bad signature/);
});

test('a single download must match the independently trusted list digest, exact name and file contents', async t => {
  const dir = fixture(t);
  const hash = await checkRelease(dir, version, create);
  const manifest = join(dir, 'SHA256SUMS.txt');
  const file = join(dir, files[0]);
  await checkDownload(file, manifest, `0x${hash}`, version);
  await assert.rejects(checkDownload(file, manifest, hash, '2.21.1'), /version/);
  await assert.rejects(checkDownload(file, manifest, digest, version), /fingerprint/);
  writeFileSync(file, 'changed');
  await assert.rejects(checkDownload(file, manifest, hash, version), /mismatch/);
});

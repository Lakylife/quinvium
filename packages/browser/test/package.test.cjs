// The release archives (scripts/package.mjs) must have the names and the checksum list the updater looks for.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const updater = require('../src/updater.cjs');

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

test('the checksum list of a release lists every archive of the version in the format the updater reads', async () => {
  const { writeSums } = await import('../scripts/package.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qb-package-'));
  try {
    for (const n of ['Quinvium-Browser-1.2.3-macOS-x64.zip', 'Quinvium-Browser-1.2.3-Linux-x64.tar.gz', 'Quinvium-Browser-1.2.2-Linux-x64.tar.gz', 'notes.md']) {
      fs.writeFileSync(path.join(dir, n), n);
    }
    const { names, fingerprint } = writeSums(dir, '1.2.3');
    assert.deepEqual(names, ['Quinvium-Browser-1.2.3-Linux-x64.tar.gz', 'Quinvium-Browser-1.2.3-macOS-x64.zip']);
    const text = fs.readFileSync(path.join(dir, 'SHA256SUMS.txt'), 'utf8');
    const sums = updater.parseSums(text);
    assert.deepEqual(Object.keys(sums).sort(), names);
    for (const n of names) assert.equal(sums[n], sha256(n));
    assert.equal(fingerprint, `0x${sha256(text)}`);   // what the release address records on chain
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('archives are built for the systems the updater knows, and a wrong build is refused before it starts', async () => {
  const { options } = await import('../scripts/package.mjs');
  for (const platform of Object.keys(updater.LAYOUT)) {
    for (const arch of ['x64', 'arm64']) assert.match(updater.assetNames('1.2.3', platform, arch)[0], /^Quinvium-Browser-1\.2\.3-(macOS|Windows|Linux)-(x64|arm64)\.(zip|tar\.gz)$/);
  }
  assert.throws(() => options(['--platform', 'beos']), /No browser for beos/);
  assert.throws(() => options(['--arch', 'ia32']), /No browser for ia32/);
  assert.throws(() => options(['--colour', 'yellow']), /Unknown option/);
  assert.throws(() => options(['--platform']), /Unknown option/);
  if (process.platform !== 'darwin') assert.throws(() => options(['--platform', 'darwin']), /built on a Mac/);
  const other = process.platform === 'win32' ? 'linux' : 'win32';
  assert.throws(() => options(['--platform', other]), /--electron/);
  const o = options(['--platform', other, '--electron', '/tmp/electron-dist', '--out', 'release']);
  assert.equal(o.electron, path.resolve('/tmp/electron-dist'));
  assert.equal(o.out, path.resolve('release'));
});

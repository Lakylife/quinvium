// winget manifest of Quinvium.Node: the hash is taken from SHA256SUMS.txt and the files point at the release.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installerUrl, manifests, sha256From } from './winget-manifest.mjs';

const H = 'ab'.repeat(32);
const SUMS = `${'0'.repeat(64)}  ./Quinvium-Node-Miner-2.20.0-Windows-x64.zip\n${H}  ./Quinvium-Node-2.20.0-Windows-x64.zip\n`;

test('the hash of the node zip, not of the Node-Miner zip', () => {
  assert.equal(sha256From(SUMS, '2.20.0'), H.toUpperCase());
  assert.throws(() => sha256From(SUMS, '2.21.0'), /not in SHA256SUMS/);
});

test('the three manifests', () => {
  const m = manifests({ version: '2.20.0', sha256: H.toUpperCase(), releaseDate: '2026-12-20' });
  assert.deepEqual(Object.keys(m).sort(), ['Quinvium.Node.installer.yaml', 'Quinvium.Node.locale.en-US.yaml', 'Quinvium.Node.yaml']);
  const inst = m['Quinvium.Node.installer.yaml'];
  assert.match(inst, /InstallerUrl: https:\/\/github\.com\/Lakylife\/quinvium\/releases\/download\/v2\.20\.0\/Quinvium-Node-2\.20\.0-Windows-x64\.zip/);
  assert.match(inst, new RegExp(`InstallerSha256: ${H.toUpperCase()}`));
  assert.match(inst, /RelativeFilePath: quinvium-node\\quinvium-node\.exe/);
  assert.match(inst, /ArchiveBinariesDependOnPath: true/);
  for (const text of Object.values(m)) {
    assert.match(text, /^PackageIdentifier: Quinvium\.Node$/m);
    assert.match(text, /^PackageVersion: 2\.20\.0$/m);
    assert.match(text, /^ManifestVersion: 1\.10\.0$/m);
    assert.ok(!text.includes('\t'));
  }
  assert.equal(installerUrl('2.20.0'), 'https://github.com/Lakylife/quinvium/releases/download/v2.20.0/Quinvium-Node-2.20.0-Windows-x64.zip');
  assert.throws(() => manifests({ version: '2.20', sha256: H.toUpperCase() }), /Bad version/);
});

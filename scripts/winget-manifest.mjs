// winget manifest of the standalone node for Windows (package Quinvium.Node, `winget install Quinvium.Node`).
// Writes the three files microsoft/winget-pkgs expects into dist/winget/manifests/q/Quinvium/Node/<version>/.
// The installer is Quinvium-Node-<version>-Windows-x64.zip from the GitHub release (built by scripts/release.sh from
// 2.19.1 on); its SHA-256 comes from that release's SHA256SUMS.txt.
// Run: node scripts/winget-manifest.mjs <version> [--sums SHA256SUMS.txt] [--date YYYY-MM-DD]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PACKAGE_ID = 'Quinvium.Node';
const SCHEMA = '1.10.0';
const REPO = 'https://github.com/Lakylife/quinvium';

export const installerName = (version) => `Quinvium-Node-${version}-Windows-x64.zip`;
export const installerUrl = (version) => `${REPO}/releases/download/v${version}/${installerName(version)}`;

/** The SHA-256 of the Windows node zip from a SHA256SUMS.txt written by `shasum -a 256 ./*` (names may start with ./). */
export function sha256From(sums, version) {
  const want = installerName(version);
  for (const line of sums.split('\n')) {
    const m = line.trim().match(/^([0-9a-fA-F]{64})\s+\*?(?:\.\/)?(.+)$/);
    if (m && m[2] === want) return m[1].toUpperCase();
  }
  throw new Error(`${want} is not in SHA256SUMS.txt`);
}

const header = (type) => `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${type}.${SCHEMA}.schema.json\n`;

export function manifests({ version, sha256, releaseDate }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Bad version ${version}`);
  if (!/^[0-9A-F]{64}$/.test(sha256)) throw new Error('Bad SHA-256');
  const base = `PackageIdentifier: ${PACKAGE_ID}\nPackageVersion: ${version}\n`;
  return {
    [`${PACKAGE_ID}.yaml`]: `${header('version')}
${base}DefaultLocale: en-US
ManifestType: version
ManifestVersion: ${SCHEMA}
`,
    [`${PACKAGE_ID}.installer.yaml`]: `${header('installer')}
${base}InstallerType: zip
NestedInstallerType: portable
NestedInstallerFiles:
- RelativeFilePath: quinvium-node\\quinvium-node.exe
# The whole folder goes on PATH (not a link to the exe): the node finds its Explorer next to itself,
# and quinvium.cmd (the command line) works too.
ArchiveBinariesDependOnPath: true
Commands:
- quinvium-node
- quinvium
${releaseDate ? `ReleaseDate: ${releaseDate}\n` : ''}Installers:
- Architecture: x64
  InstallerUrl: ${installerUrl(version)}
  InstallerSha256: ${sha256}
ManifestType: installer
ManifestVersion: ${SCHEMA}
`,
    [`${PACKAGE_ID}.locale.en-US.yaml`]: `${header('defaultLocale')}
${base}PackageLocale: en-US
Publisher: Quinvium
PublisherUrl: https://quinvium.com
PublisherSupportUrl: ${REPO}/issues
Author: Quinvium contributors
PackageName: Quinvium Node
PackageUrl: https://quinvium.com
License: MIT
LicenseUrl: ${REPO}/blob/main/LICENSE
Copyright: Copyright (c) 2026 Lakylife
ShortDescription: Full node of the Quinvium network, a decentralized proof-of-work blockchain with an EVM.
Description: |-
  Quinvium is a decentralized proof-of-work (Ethash) blockchain with an EVM, run by its community without a company behind it.
  The node keeps a copy of the chain, checks every block, serves JSON-RPC for wallets and has the Explorer built in
  (http://127.0.0.1:8545). Start it with quinvium-node (mainnet) or quinvium-node --network testnet.
Moniker: quinvium-node
Tags:
- blockchain
- cryptocurrency
- ethash
- evm
- full-node
- mining
- proof-of-work
- quinvium
ReleaseNotesUrl: ${REPO}/releases/tag/v${version}
Documentations:
- DocumentLabel: Running a public node
  DocumentUrl: ${REPO}/blob/main/docs/RUNNING-A-PUBLIC-NODE.md
ManifestType: defaultLocale
ManifestVersion: ${SCHEMA}
`,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { values: v, positionals } = parseArgs({ allowPositionals: true, options: { sums: { type: 'string' }, date: { type: 'string' } } });
  const version = positionals[0];
  if (!version) { console.error('usage: node scripts/winget-manifest.mjs <version> [--sums SHA256SUMS.txt] [--date YYYY-MM-DD]'); process.exit(1); }
  const sums = v.sums
    ? readFileSync(v.sums, 'utf8')
    : await (await fetch(`${REPO}/releases/download/v${version}/SHA256SUMS.txt`)).text();
  const out = join(root, 'dist', 'winget', 'manifests', 'q', 'Quinvium', 'Node', version);
  mkdirSync(out, { recursive: true });
  for (const [name, text] of Object.entries(manifests({ version, sha256: sha256From(sums, version), releaseDate: v.date }))) writeFileSync(join(out, name), text);
  console.log(`winget manifest ${PACKAGE_ID} ${version} -> ${out}`);
}

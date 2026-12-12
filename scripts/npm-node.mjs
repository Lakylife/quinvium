// Builds the npm package `quinvium-node` (the full node, so that `npx quinvium-node` starts it) into dist/npm-node.
// The package carries npm-shrinkwrap.json taken from the repository's package-lock.json: whoever installs it gets exactly
// the dependency versions the node is tested with, the same as the Docker image and the release tarball.
// Run: node scripts/npm-node.mjs [output folder]   Publishing: .github/workflows/npm.yml (docs/RELEASING.md).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteManifest } from './site-manifest.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PACKAGE_NAME = 'quinvium-node';
const read = (f) => readFileSync(join(root, f), 'utf8');

/** The release version: the one the node reports (packages/node/package.json is not versioned). */
export function nodeVersion() {
  const m = read('packages/node/src/node.js').match(/export const VERSION = 'quintium-node\/(\d+\.\d+\.\d+)'/);
  if (!m) throw new Error('VERSION not found in packages/node/src/node.js');
  const desktop = JSON.parse(read('packages/desktop/package.json')).version;
  if (desktop !== m[1]) throw new Error(`node.js says ${m[1]}, packages/desktop/package.json says ${desktop}`);
  return m[1];
}

/**
 * The production dependency tree of packages/node from the workspace lockfile, as a standalone npm-shrinkwrap.json.
 * Packages are found the way Node finds them (nearest node_modules upwards); the workspace's own node_modules folder
 * becomes the top level. Two different packages landing on the same place is an error rather than a guess.
 */
export function shrinkwrap(lock, version, meta) {
  const pkgs = lock.packages;
  const ws = 'packages/node';
  const parentOf = (p) => {
    const i = p.lastIndexOf('/node_modules/');
    if (i >= 0) return p.slice(0, i);
    return p === ws || p.startsWith('node_modules/') ? '' : null;
  };
  const find = (name, from) => {
    for (let p = from; p !== null; p = parentOf(p)) {
      const at = p === '' ? `node_modules/${name}` : `${p}/node_modules/${name}`;
      if (pkgs[at]) return pkgs[at].link ? null : at;
      if (p === '') break;
    }
    return null;
  };
  const needed = new Set();
  const visit = (from) => {
    const e = pkgs[from];
    const deps = { ...e.dependencies, ...e.optionalDependencies };
    for (const name of Object.keys(e.peerDependencies ?? {})) if (!e.peerDependenciesMeta?.[name]?.optional) deps[name] ??= '*';
    for (const name of Object.keys(deps)) {
      const at = find(name, from);
      if (!at) {
        if (e.optionalDependencies?.[name] || e.peerDependencies?.[name]) continue;
        throw new Error(`${from} needs ${name}, which is not in package-lock.json`);
      }
      if (!needed.has(at)) { needed.add(at); visit(at); }
    }
  };
  visit(ws);
  const out = {};
  for (const at of [...needed].sort()) {
    const to = at.startsWith(`${ws}/`) ? at.slice(ws.length + 1) : at;
    if (out[to] && out[to].version !== pkgs[at].version) throw new Error(`Two versions of ${to} in the package tree`);
    const entry = { ...pkgs[at] };
    delete entry.dev; delete entry.devOptional; delete entry.peer;
    out[to] = entry;
  }
  return {
    name: PACKAGE_NAME,
    version,
    lockfileVersion: 3,
    requires: true,
    packages: { '': { name: PACKAGE_NAME, version, license: meta.license, dependencies: meta.dependencies, bin: meta.bin, engines: meta.engines }, ...out },
  };
}

export function packageJson(version) {
  const node = JSON.parse(read('packages/node/package.json'));
  return {
    name: PACKAGE_NAME,
    version,
    description: 'Full node of the Quinvium network: a decentralized proof-of-work (Ethash) blockchain with an EVM. Run it with npx quinvium-node.',
    keywords: ['quinvium', 'blockchain', 'node', 'full-node', 'ethash', 'proof-of-work', 'evm', 'mining', 'json-rpc'],
    homepage: 'https://quinvium.com',
    bugs: { url: 'https://github.com/Lakylife/quinvium/issues' },
    // Trusted publishing and provenance check that the package comes from this repository.
    repository: { type: 'git', url: 'git+https://github.com/Lakylife/quinvium.git', directory: 'packages/node' },
    license: 'MIT',
    type: 'module',
    bin: { [PACKAGE_NAME]: 'src/cli.js' },
    engines: node.engines,
    dependencies: node.dependencies,
  };
}

const README = (version) => `# quinvium-node

The full node of [Quinvium](https://quinvium.com), a decentralized proof-of-work blockchain (Ethash, GPU mining) with an
EVM. Version ${version}. It keeps a copy of the chain, checks every block, serves JSON-RPC for wallets and has the
Explorer built in. Source code: <https://github.com/Lakylife/quinvium>.

Requires **Node.js 24** or newer. The node has no native dependencies.

## Start

\`\`\`sh
npx quinvium-node                     # mainnet (chain id 52401)
npx quinvium-node --network testnet   # testnet (chain id 52402)
npx quinvium-node --help              # all options
\`\`\`

Or install it once: \`npm install -g quinvium-node\`, then run \`quinvium-node\`.

- JSON-RPC and the Explorer: <http://127.0.0.1:8545> (testnet 8546). Add it to a wallet as an RPC address.
- Peer-to-peer port: 30524 (testnet 30525). Stratum for miners (\`--stratum-port\`): 3333 (testnet 3334).
- Data: \`~/.aether/<network>\` (change with \`--data-dir\`).
- \`--public\` opens the ports in the router (UPnP) so others can connect; RPC stays on 127.0.0.1 unless you choose otherwise.

Messages are in English; set \`QUINTIUM_LANG=cs\` for Czech.

## More

- Running a public node: <https://github.com/Lakylife/quinvium/blob/main/docs/RUNNING-A-PUBLIC-NODE.md>
- Mining and pools: <https://github.com/Lakylife/quinvium/blob/main/docs/POOLS.md>
- Desktop app, Windows and macOS downloads: <https://quinvium.com>
- Container image: \`ghcr.io/lakylife/quinvium-node:${version}\`

Every release is built from a tagged commit by GitHub Actions and published with npm provenance.
`;

export function build(outDir = join(root, 'dist', 'npm-node')) {
  const version = nodeVersion();
  const pkg = packageJson(version);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'packages/node/src'), join(outDir, 'src'), { recursive: true });
  // cli.js looks for the Explorer next to itself first (src/explorer).
  cpSync(join(root, 'packages/explorer/public'), join(outDir, 'src', 'explorer'), { recursive: true });
  // releaseHashes() in node.js reads site-manifest.json from the package root: the website files of this release.
  writeFileSync(join(outDir, 'site-manifest.json'), `${JSON.stringify(siteManifest(version), null, 1)}\n`);
  writeFileSync(join(outDir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
  const lock = JSON.parse(read('package-lock.json'));
  writeFileSync(join(outDir, 'npm-shrinkwrap.json'), `${JSON.stringify(shrinkwrap(lock, version, pkg), null, 2)}\n`);
  writeFileSync(join(outDir, 'README.md'), README(version));
  cpSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));
  return { outDir, version };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { outDir, version } = build(process.argv[2] ? resolve(process.argv[2]) : undefined);
  if (!existsSync(join(outDir, 'src', 'cli.js'))) throw new Error('src/cli.js missing');
  console.log(`${PACKAGE_NAME}@${version} -> ${outDir}`);
}

// Local, unsigned Intel Mac packaging. Never installs the result or starts an Electron process.
import { execFileSync } from 'node:child_process';
import { accessSync, constants, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nodeVersion } from './npm-node.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const sources = ['package.json', 'package-lock.json', 'scripts/site-manifest.mjs',
  'packages/desktop', 'packages/cli', 'packages/node', 'packages/contracts', 'packages/extension',
  // The embedded CLI imports bridge address helpers when bundling the desktop node.
  'packages/bridge/src/bitcoin.js', 'packages/miner', 'packages/explorer/public', 'packages/website/public'];

export function validateVersions(version, desktop, cli, extension, lock) {
  if (!/^\d+\.\d+\.\d+$/.test(version) ||
      [desktop.version, cli.version, extension.version, lock.packages['packages/desktop'].version].some(v => v !== version))
    throw new Error('Node, desktop, CLI, extension and desktop lock versions must agree');
  const runtime = desktop.build.electronVersion;
  if (!runtime || runtime !== desktop.devDependencies.electron || runtime !== lock.packages['node_modules/electron'].version)
    throw new Error('Electron runtime and lock versions must agree');
  if (desktop.build.mac.identity !== null || desktop.build.appId !== 'org.aether.desktop' || desktop.build.directories.output !== 'release')
    throw new Error('Expected the unsigned Quinvium desktop configuration');
  return runtime;
}

export function destination(folder, repo = root, home = homedir()) {
  if (!isAbsolute(folder) || resolve(folder) === sep) throw new Error('Specify a new absolute output directory');
  const path = join(realpathSync(dirname(resolve(folder))), basename(resolve(folder)));
  const inside = parent => {
    const p = path.toLowerCase(), base = resolve(parent).toLowerCase();
    return p === base || p.startsWith(base + sep);
  };
  if (inside(realpathSync(repo)) || inside('/Applications') || inside(join(home, 'Applications')) || inside(join(home, 'Library')))
    throw new Error('Output must be outside the checkout, Applications and the user Library');
  if (lstatSync(path, { throwIfNoEntry: false })) throw new Error('Output already exists');
  return path; // mkdir without recursive mode reserves it atomically at build time.
}

export function buildPlan(stage, modules, node = process.execPath) {
  const desktop = join(stage, 'packages/desktop');
  return [
    { cwd: join(stage, 'packages/miner'), tool: 'cargo', args: ['build', '--frozen', '--release'] },
    { cwd: desktop, tool: node, args: ['scripts/prepare.mjs', 'mac'] },
    { cwd: desktop, tool: node, args: [join(modules, 'electron-builder/cli.js'), '--mac', 'dir', '--x64',
      '--publish', 'never', '-c.electronDist=' + join(modules, 'electron/dist')] },
  ];
}

// Pass only the local tools and cache locations. Never inherit publishing or signing credentials.
export function buildEnvironment(stage, path, home) {
  return {
    PATH: path, HOME: join(stage, '.home'), TMPDIR: join(stage, '.tmp'),
    CARGO_HOME: join(home, '.cargo'), RUSTUP_HOME: join(home, '.rustup'), CARGO_NET_OFFLINE: 'true',
    npm_config_offline: 'true', npm_config_userconfig: '/dev/null', CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    ELECTRON_SKIP_BINARY_DOWNLOAD: '1',
  };
}

function check() {
  const version = nodeVersion();
  const electron = validateVersions(version, json(join(root, 'packages/desktop/package.json')), json(join(root, 'packages/cli/package.json')),
    json(join(root, 'packages/extension/manifest.json')), json(join(root, 'package-lock.json')));
  if (process.platform !== 'darwin' || process.arch !== 'x64' || process.versions.node.split('.')[0] !== '24')
    throw new Error('Use an Intel Mac with x64 Node 24');
  const modules = join(root, 'node_modules');
  const dist = join(modules, 'electron/dist');
  const exe = join(dist, 'Electron.app/Contents/MacOS/Electron');
  if (json(join(modules, 'electron/package.json')).version !== electron || !lstatSync(dist, { throwIfNoEntry: false })?.isDirectory() ||
      read(join(dist, 'version')).trim().replace(/^v/, '') !== electron)
    throw new Error('Provide the local Intel Electron ' + electron + ' runtime in node_modules/electron/dist');
  accessSync(exe, constants.X_OK);
  execFileSync('/usr/bin/lipo', [exe, '-verify_arch', 'x86_64']);
  accessSync(join(modules, 'electron-builder/cli.js'), constants.R_OK);
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  if (git(['--no-optional-locks', 'status', '--porcelain', '--', ...sources])) throw new Error('Commit or set aside pending build inputs before packaging HEAD');
  return { version, modules, commit: git(['rev-parse', 'HEAD']) };
}

export function verifyBundle(app, version, run = execFileSync) {
  const contents = join(app, 'Contents');
  const info = key => run('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', join(contents, 'Info.plist')], { encoding: 'utf8' }).trim();
  if (info('CFBundleShortVersionString') !== version || info('CFBundleIdentifier') !== 'org.aether.desktop')
    throw new Error('Packaged identity or version mismatch');
  const resources = join(contents, 'Resources');
  for (const name of ['app.asar', 'explorer/index.html', 'bin/quintium-node.cjs', 'bin/pow-worker.cjs', 'bin/vm-worker.cjs', 'bin/quinvium', 'bin/quintium']) {
    const stat = lstatSync(join(resources, name));
    if (!stat.isFile() || !stat.size) throw new Error('Missing app resource ' + name);
  }
  if (json(join(resources, 'bin/site-manifest.json')).version !== version) throw new Error('Site manifest version mismatch');
  for (const bin of [join(contents, 'MacOS/Quinvium'), join(resources, 'bin/quintium-miner')]) {
    accessSync(bin, constants.X_OK);
    run('/usr/bin/lipo', [bin, '-verify_arch', 'x86_64']);
  }
}

function build(folder, { version, modules, commit }) {
  const out = destination(folder);
  mkdirSync(out, { mode: 0o700 });
  const stage = mkdtempSync(join(out, '.work-'));
  try {
    const archive = join(stage, 'input.tar');
    execFileSync('git', ['archive', '--format=tar', '--output', archive, commit, '--', ...sources], { cwd: root });
    execFileSync('/usr/bin/tar', ['-xf', archive, '-C', stage]);
    symlinkSync(modules, join(stage, 'node_modules'), 'dir');
    const env = buildEnvironment(stage, process.env.PATH, homedir());
    mkdirSync(env.HOME);
    mkdirSync(env.TMPDIR);
    accessSync(join(stage, 'packages/bridge/src/bitcoin.js'), constants.R_OK);
    for (const { cwd, tool, args } of buildPlan(stage, modules)) {
      execFileSync(tool, args, { cwd, env, stdio: 'inherit' });
    }
    const app = join(stage, 'packages/desktop/release/mac/Quinvium.app');
    verifyBundle(app, version);
    renameSync(app, join(out, 'Quinvium.app'));
    console.log('Unsigned local build only. No app installed or opened. Output:', out);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [action, folder, ...extra] = process.argv.slice(2);
  if (extra.length || !(action === '--check' && !folder || action === '--out' && folder))
    throw new Error('Usage: node scripts/desktop-rc.mjs --check | --out /absolute/new-directory');
  const config = check();
  console.log('Desktop v' + config.version + ', commit ' + config.commit + '. Local Electron checked. Rust cache and build not tested.');
  if (action === '--out') build(folder, config);
}

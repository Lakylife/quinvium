import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildEnvironment, buildPlan, destination, validateVersions, verifyBundle } from './desktop-rc.mjs';

const version = '2.21.1';
const runtime = '45.2.1';
const inputs = () => [
  version,
  { version, devDependencies: { electron: runtime }, build: {
    appId: 'org.aether.desktop', mac: { identity: null }, directories: { output: 'release' }, electronVersion: runtime,
  } },
  { version }, { version },
  { packages: { 'packages/desktop': { version }, 'node_modules/electron': { version: runtime } } },
];

test('the node, desktop, embedded CLI, browser extension and desktop lock entry agree', () => {
  assert.equal(validateVersions(...inputs()), runtime);
  for (const index of [1, 2, 3, 4]) {
    const args = inputs();
    (index === 4 ? args[index].packages['packages/desktop'] : args[index]).version = '2.21.0';
    assert.throws(() => validateVersions(...args), /versions must agree/);
  }
  assert.throws(() => validateVersions('2.21.1-rc', ...inputs().slice(1)), /versions must agree/);
});

test('refuse a signing identity, changed app ID, unexpected output directory or runtime drift', () => {
  for (const change of [
    a => { a[1].build.mac.identity = 'example'; },
    a => { a[1].build.appId = 'other'; },
    a => { a[1].build.directories.output = '../somewhere'; },
    a => { a[4].packages['node_modules/electron'].version = '45.2.0'; },
  ]) {
    const args = inputs();
    change(args);
    assert.throws(() => validateVersions(...args), /configuration|runtime/);
  }
});

test('output must be new and outside the source and user data, including through directory aliases', t => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'quinvium-rc-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'checkout');
  for (const sub of [repo, join(dir, 'Library'), join(dir, 'Applications')]) mkdirSync(sub);
  const root = dir;
  const out = folder => destination(folder, repo, root);
  mkdirSync(join(root, 'existing'));
  assert.throws(() => out(join(root, 'existing')), /already exists/);
  assert.equal(out(join(root, 'New build')), join(root, 'New build'));
  assert.throws(() => out('relative'), /absolute/);
  for (const sub of [repo, join(root, 'Library'), join(root, 'Applications')])
    assert.throws(() => out(join(sub, 'Somewhere')), /outside/);
  if (process.platform !== 'win32') {
    symlinkSync(repo, join(root, 'alias'), 'dir');
    assert.throws(() => out(join(root, 'alias', 'Subfolder')), /outside/);
  }
});

test('packaging uses a frozen miner build and local tools only, with no install, launch or publication step', () => {
  const plan = buildPlan('scratch', 'modules', 'node');
  assert.deepEqual(plan.map(p => p.tool), ['cargo', 'node', 'node']);
  assert.deepEqual(plan[0].args, ['build', '--frozen', '--release']);
  assert.deepEqual(plan[1].args, ['scripts/prepare.mjs', 'mac']);
  assert.deepEqual(plan[2].args, [join('modules', 'electron-builder/cli.js'), '--mac', 'dir', '--x64',
    '--publish', 'never', '-c.electronDist=' + join('modules', 'electron/dist')]);
  for (const step of plan) assert.ok(step.cwd.startsWith('scratch'));
  const env = buildEnvironment('scratch', 'tools', 'profile');
  assert.equal(env.CSC_IDENTITY_AUTO_DISCOVERY, 'false');
  assert.equal(env.CARGO_NET_OFFLINE, 'true');
  assert.equal(env.npm_config_offline, 'true');
  assert.equal(env.HOME, join('scratch', '.home'));
  assert.equal(env.CSC_LINK, undefined);
  assert.equal(env.GH_TOKEN, undefined);
});

test('bundle checks reject missing workers, wrong versions and unexpected app identity without launching anything', t => {
  const app = mkdtempSync(join(tmpdir(), 'quinvium-rc-'));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  const files = join(app, 'Contents', 'Resources');
  for (const dir of ['MacOS', 'Resources/explorer', 'Resources/bin']) mkdirSync(join(app, 'Contents', dir), { recursive: true });
  const put = file => writeFileSync(file, 'fixture', { mode: 0o700 });
  put(join(app, 'Contents/MacOS/Quinvium'));
  for (const name of ['app.asar', 'explorer/index.html', 'bin/quintium-node.cjs', 'bin/pow-worker.cjs',
    'bin/vm-worker.cjs', 'bin/quinvium', 'bin/quintium', 'bin/quintium-miner']) put(join(files, name));
  const manifest = join(files, 'bin/site-manifest.json');
  writeFileSync(manifest, JSON.stringify({ version }));
  let id = 'org.aether.desktop';
  const inspect = (tool, args) => {
    if (tool === '/usr/bin/plutil') return args[1] === 'CFBundleIdentifier' ? id : version;
    assert.equal(tool, '/usr/bin/lipo');
    assert.deepEqual(args.slice(1), ['-verify_arch', 'x86_64']);
  };
  verifyBundle(app, version, inspect);
  assert.throws(() => verifyBundle(app, '2.21.0', inspect), /identity or version/);
  id = 'other';
  assert.throws(() => verifyBundle(app, version, inspect), /identity or version/);
  id = 'org.aether.desktop';
  writeFileSync(manifest, JSON.stringify({ version: '2.21.0' }));
  assert.throws(() => verifyBundle(app, version, inspect), /manifest version/);
  writeFileSync(manifest, JSON.stringify({ version }));
  writeFileSync(join(files, 'bin/vm-worker.cjs'), '');
  assert.throws(() => verifyBundle(app, version, inspect), /Missing app resource/);
});

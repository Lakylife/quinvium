// Builds the release archive of Quinvium Browser for one system and writes SHA256SUMS.txt next to it, in the layout
// the browser's own updater expects (src/updater.cjs: assetNames and LAYOUT).
//
//   node scripts/package.mjs                                    this computer's system, Electron from node_modules
//   node scripts/package.mjs --platform win32 --arch x64 --electron ~/electron-v45.7.0-win32-x64
//   node scripts/package.mjs --platform linux --arch x64 --electron ~/electron-v45.7.0-linux-x64 --out release
//
// The macOS archive is built on a Mac (ditto, plutil and codesign; the app gets an ad hoc signature). For another
// system, unpack Electron's zip for it (electron-v<version>-<platform>-<arch>.zip from the Electron release on GitHub,
// checked against that release's SHASUMS256.txt) and pass the folder with --electron. SHA256SUMS.txt lists every
// archive of this version in the output folder, so build all systems into one folder and publish them together.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare } from './prepare.mjs';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const { assetNames, LAYOUT, BUNDLE_ID } = require('../src/updater.cjs');

function options(argv) {
  const out = { platform: process.platform, arch: process.arch, electron: null, out: join(root, 'release') };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    if (!(key in out) || argv[i + 1] == null) throw new Error(`Unknown option ${argv[i]} (use --platform, --arch, --electron, --out)`);
    out[key] = argv[i + 1];
  }
  if (!LAYOUT[out.platform]) throw new Error(`No browser for ${out.platform}`);
  if (!['x64', 'arm64'].includes(out.arch)) throw new Error(`No browser for ${out.arch}`);
  if (out.platform === 'darwin' && process.platform !== 'darwin') throw new Error('The macOS archive is built on a Mac');
  if (!out.electron) {
    if (out.platform !== process.platform || out.arch !== process.arch) throw new Error('Pass the Electron folder for that system with --electron');
    out.electron = join(root, 'node_modules', 'electron', 'dist');
  }
  out.electron = resolve(out.electron.replace(/^~(?=\/)/, process.env.HOME ?? '~'));
  out.out = resolve(out.out);
  return out;
}

/** Runs a program (in folder `cwd`, for zip, which takes paths relative to it) and returns its output. */
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

/** The browser's own files inside the program: its code and a package.json that gives the version. */
function appFiles(resources, pkg) {
  const app = join(resources, 'app');
  rmSync(app, { recursive: true, force: true });
  cpSync(join(root, 'src'), join(app, 'src'), { recursive: true });
  const { name, productName, version, description, author, license } = pkg;
  writeFileSync(join(app, 'package.json'), `${JSON.stringify({ name, productName, version, description, author, license, main: 'src/main.cjs' }, null, 2)}\n`);
  rmSync(join(resources, 'default_app.asar'), { force: true });   // Electron's sample app
}

function mac(o, stage, pkg) {
  const source = join(o.electron, 'Electron.app');
  if (!existsSync(source)) throw new Error(`No Electron.app in ${o.electron}`);
  const app = join(stage, LAYOUT.darwin.dir);
  run('/usr/bin/ditto', [source, app]);   // keeps the frameworks' links and the executable bits
  appFiles(join(app, 'Contents', 'Resources'), pkg);
  copyFileSync(join(root, 'build', 'icon.icns'), join(app, 'Contents', 'Resources', 'electron.icns'));
  const plist = join(app, 'Contents', 'Info.plist');
  const set = (key, value) => run('/usr/bin/plutil', ['-replace', key, '-string', value, plist]);
  set('CFBundleName', pkg.productName);
  set('CFBundleDisplayName', pkg.productName);
  set('CFBundleIdentifier', BUNDLE_ID);   // the updater refuses an archive with another identifier
  set('CFBundleShortVersionString', pkg.version);
  set('CFBundleVersion', pkg.version);
  // Not signed with a developer certificate yet: an ad hoc signature keeps the bundle intact and lets the updater
  // check it (codesign --verify --deep) before it swaps the versions.
  run('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', app]);
  run('/usr/bin/codesign', ['--verify', '--deep', app]);
  return (file) => run('/usr/bin/ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', app, file]);
}

/**
 * The program's icon, name and version as Windows shows them (Explorer, the taskbar, the file's properties), written into
 * the copy of electron.exe with resedit, in plain JavaScript as @electron/packager does. Electron's own signature does
 * not survive the change; the browser is not signed with a certificate yet anyway.
 */
async function brandExe(exe, pkg) {
  const ResEdit = await import('resedit');
  const program = ResEdit.NtExecutable.from(readFileSync(exe), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(program);
  const icon = ResEdit.Data.IconFile.from(readFileSync(join(root, 'build', 'icon.ico')));
  const group = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, group?.id ?? 1, group?.lang ?? 1033, icon.icons.map((i) => i.data));
  const info = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] ?? ResEdit.Resource.VersionInfo.createEmpty();
  const [a, b, c] = pkg.version.split('.').map(Number);
  const lang = info.getAllLanguagesForStringValues()[0] ?? { lang: 1033, codepage: 1200 };
  info.setFileVersion(a, b, c, 0, lang.lang);
  info.setProductVersion(a, b, c, 0, lang.lang);
  info.setStringValues(lang, {
    ProductName: pkg.productName, FileDescription: pkg.productName, CompanyName: 'Quinvium',
    InternalName: pkg.productName, OriginalFilename: LAYOUT.win32.exe, LegalCopyright: 'MIT License',
    FileVersion: pkg.version, ProductVersion: pkg.version,
  });
  info.outputToResourceEntries(res.entries);
  res.outputResource(program);
  writeFileSync(exe, Buffer.from(program.generate()));
}

async function windows(o, stage, pkg) {
  if (!existsSync(join(o.electron, 'electron.exe'))) throw new Error(`No electron.exe in ${o.electron}`);
  const dir = join(stage, LAYOUT.win32.dir);
  cpSync(o.electron, dir, { recursive: true, verbatimSymlinks: true });
  renameSync(join(dir, 'electron.exe'), join(dir, LAYOUT.win32.exe));
  appFiles(join(dir, 'resources'), pkg);
  await brandExe(join(dir, LAYOUT.win32.exe), pkg);
  return (file) => run('zip', ['-qry', file, LAYOUT.win32.dir], stage);
}

function linux(o, stage, pkg) {
  if (!existsSync(join(o.electron, 'electron'))) throw new Error(`No electron in ${o.electron}`);
  const dir = join(stage, LAYOUT.linux.dir);
  cpSync(o.electron, dir, { recursive: true, verbatimSymlinks: true });
  renameSync(join(dir, 'electron'), join(dir, LAYOUT.linux.exe));
  chmodSync(join(dir, LAYOUT.linux.exe), 0o755);
  appFiles(join(dir, 'resources'), pkg);
  return (file) => run('tar', ['-czf', file, '-C', stage, LAYOUT.linux.dir]);
}

/** SHA256SUMS.txt of every archive of this version in the folder, in the format the updater reads. */
function writeSums(outDir, version) {
  const names = readdirSync(outDir).filter((n) => n.startsWith(`Quinvium-Browser-${version}-`)).sort();
  const text = names.map((n) => `${sha256(join(outDir, n))}  ${n}\n`).join('');
  writeFileSync(join(outDir, 'SHA256SUMS.txt'), text);
  return { names, fingerprint: `0x${sha256(join(outDir, 'SHA256SUMS.txt'))}` };
}

async function main() {
  const o = options(process.argv.slice(2));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const name = assetNames(pkg.version, o.platform, o.arch)[0];
  console.log(`== Quinvium Browser ${pkg.version} for ${o.platform} ${o.arch}, Electron from ${o.electron}`);
  prepare();
  mkdirSync(o.out, { recursive: true });
  const stage = join(o.out, `.stage-${o.platform}-${o.arch}`);
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(stage, { recursive: true });
  try {
    const pack = await { darwin: mac, win32: windows, linux }[o.platform](o, stage, pkg);
    const file = join(o.out, name);
    rmSync(file, { force: true });
    pack(file);
    console.log(`== ${name}: ${(readFileSync(file).length / 1048576).toFixed(1)} MB`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  const { names, fingerprint } = writeSums(o.out, pkg.version);
  console.log(`== SHA256SUMS.txt lists ${names.join(', ')}`);
  console.log(`== Chain record: SHA-256 of SHA256SUMS.txt = ${fingerprint}`);
}

export { options, writeSums };
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(`Packaging failed: ${e.message}`); process.exit(1); });
}

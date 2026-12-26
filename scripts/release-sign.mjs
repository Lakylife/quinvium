// Explicit native release step for a trusted staging directory. Never invoked by CI or by release.sh.
import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nodeVersion } from './npm-node.mjs';
import { inventory } from './release-files.mjs';
import { preflight } from './release-platform.mjs';

const desktop = resolve(import.meta.dirname, '../packages/desktop');
const fromDesktop = createRequire(join(desktop, 'package.json'));
const native = {
  run: execFileSync,
  async buildWindows(options) {
    const { build, Platform, Arch } = fromDesktop('electron-builder');
    await build({ ...options, targets: Platform.WINDOWS.createTarget(['nsis', 'zip'], Arch.x64) });
  },
  async signMac(options) {
    const fromBuilder = createRequire(fromDesktop.resolve('app-builder-lib'));
    await fromBuilder('@electron/osx-sign').signAsync(options);
  },
};

function requireValue(value, pattern, name) {
  if (!value || !pattern.test(value)) throw new Error(`Missing or invalid ${name}`);
  return value;
}

function file(path) {
  const stat = lstatSync(path);
  if (!stat.isFile() || !stat.size) throw new Error(`Expected regular, nonempty file: ${path}`);
  return path;
}

// Select a usable certificate in CurrentUser/My by its independently pinned SHA-256.
// SignTool uses the certificate's SHA-1 thumbprint solely as the Windows store selector.
const selectCert = String.raw`
$ErrorActionPreference = 'Stop'
$sha = [Security.Cryptography.SHA256]::Create()
$now = Get-Date
$matchesFound = @(Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object {
  $_.HasPrivateKey -and $_.NotBefore -le $now -and $_.NotAfter -gt $now -and
  [BitConverter]::ToString($sha.ComputeHash($_.RawData)).Replace('-', '') -eq $env:QU_WIN_CERT_SHA256
})
if ($matchesFound.Count -ne 1) { throw 'Expected one usable code signing identity in CurrentUser/My' }
$matchesFound[0].Thumbprint`;

async function windows({ source, work, final, version, env, run, buildWindows }) {
  const fingerprint = requireValue(env.QU_WIN_CERT_SHA256, /^[0-9a-f]{64}$/i, 'QU_WIN_CERT_SHA256');
  const tool = requireValue(env.QU_SIGNTOOL_PATH, /^[a-z]:\\.+\\signtool\.exe$/i, 'QU_SIGNTOOL_PATH');
  const tsa = requireValue(env.QU_WIN_TIMESTAMP_URL, /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9_.\/-]*)?$/i, 'QU_WIN_TIMESTAMP_URL');
  const thumbprint = requireValue(run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', selectCert],
    { encoding: 'utf8', env }).trim(), /^[0-9a-f]{40}$/i, 'Windows signing identity');
  const tar = win32.join(env.SystemRoot, 'System32', 'tar.exe');
  const [installer, portable, , , nodeZip, minerZip] = inventory(version);
  const app = join(work, 'app');
  const outputs = join(work, 'builder');
  const expand = (zip, dir) => {
    mkdirSync(dir);
    run(tar, ['-xf', file(zip), '-C', dir]);
  };
  expand(join(source, portable), app);
  const cli = join(work, 'cli');
  const miner = join(work, 'miner');
  expand(join(source, nodeZip), cli);
  expand(join(source, minerZip), miner);

  function check(path) {
    run(tool, ['verify', '/pa', '/v', file(path)]);
    preflight('win32', fingerprint, path, run);
  }
  function sign(path) {
    run(tool, ['sign', '/s', 'My', '/sha1', thumbprint, '/fd', 'SHA256', '/tr', tsa, '/td', 'SHA256', file(path)]);
    check(path);
  }
  const packages = [
    [app, portable, ['Aether.exe', 'resources/bin/quintium-miner.exe']],
    [cli, nodeZip, ['quinvium-node/quinvium-node.exe']],
    [miner, minerZip, ['quintium/quintium-node.exe', 'quintium/quintium-miner.exe']],
  ];
  function executables(dir, names) {
    const expected = names.map(name => file(join(dir, name)));
    const actual = readdirSync(dir, { recursive: true }).filter(name => /\.exe$/i.test(name));
    if (actual.length !== expected.length) throw new Error('Unexpected executable in release archive');
    return expected;
  }
  // Resource editing and SEA injection have already happened on the unsigned builder.
  const inputs = packages.flatMap(([dir, , names]) => executables(dir, names));
  run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    "$ErrorActionPreference = 'Stop'; if ((Get-Item -LiteralPath $env:QU_APP).VersionInfo.ProductVersion -ne $env:QU_VERSION) { throw 'Wrong app version' }"],
    { env: { ...env, QU_APP: inputs[0], QU_VERSION: version } });
  for (const path of inputs) sign(path);
  for (const [dir, zip] of packages.slice(1)) {
    run(tar, ['-a', '-cf', join(final, zip), '-C', dir, dir === cli ? 'quinvium-node' : 'quintium']);
  }
  // Rebuild NSIS around the signed portable payload. Both installer and embedded uninstaller use this hook.
  const signed = new Set();
  await buildWindows({
    projectDir: desktop, prepackaged: app, publish: 'never',
    config: {
      directories: { output: outputs }, forceCodeSigning: true,
      win: { signAndEditExecutable: true, signtoolOptions: {
        certificateSha1: thumbprint, signingHashAlgorithms: ['sha256'],
        sign: async ({ path }) => { sign(path); signed.add(basename(path)); },
      } },
    },
  });
  if (!signed.has(installer) || ![...signed].some(name => name.endsWith('__uninstaller.exe')))
    throw new Error('Expected the NSIS installer and uninstaller signing hooks');
  for (const name of [installer, portable]) copyFileSync(file(join(outputs, name)), join(final, name));
  check(join(final, installer));
  for (const [dir, zip, names] of packages) {
    const extracted = dir + '-check';
    expand(join(final, zip), extracted);
    for (const path of executables(extracted, names)) check(path);
  }
}

async function macos({ source, work, final, version, env, run, signMac }) {
  const team = requireValue(env.QU_MAC_TEAM_ID, /^[A-Z0-9]{10}$/, 'QU_MAC_TEAM_ID');
  const profile = requireValue(env.QU_NOTARY_PROFILE, /^[a-z0-9][a-z0-9._-]{0,99}$/i, 'QU_NOTARY_PROFILE');
  const text = (cmd, args) => run(cmd, args, { encoding: 'utf8' }).trim();
  const ids = text('/usr/bin/security', ['find-identity', '-v', '-p', 'codesigning']);
  const candidates = [...ids.matchAll(/\b([A-F0-9]{40}) "Developer ID Application: [^"\n]+ \(([A-Z0-9]{10})\)"/g)]
    .filter(match => match[2] === team);
  if (candidates.length !== 1) throw new Error('Expected one valid Developer ID Application identity for this team');
  const app = join(work, 'Quinvium.app');
  run('/usr/bin/ditto', [join(source, 'Quinvium.app'), app]);
  const plist = file(join(app, 'Contents/Info.plist'));
  const info = key => text('/usr/libexec/PlistBuddy', ['-c', 'Print :' + key, plist]);
  if (info('CFBundleIdentifier') !== 'org.aether.desktop' || info('CFBundleShortVersionString') !== version)
    throw new Error('Unexpected app identity or version');
  const miner = file(join(app, 'Contents/Resources/bin/quintium-miner'));
  for (const binary of [file(join(app, 'Contents/MacOS/Quinvium')), miner]) {
    run('/usr/bin/lipo', ['-verify_arch', 'x86_64', binary]);
  }
  // The locked Electron signer walks nested Mach-O files before the enclosing bundle.
  await signMac({
    app, identity: candidates[0][1], platform: 'darwin', type: 'distribution',
    preAutoEntitlements: false, preEmbedProvisioningProfile: false,
    optionsForFile(path) {
      // Only the main bundle needs camera access for wallet QR scanning.
      const entitlements = path.endsWith('.app') ? ['com.apple.security.cs.allow-jit'] : [];
      if (path === app) entitlements.push('com.apple.security.device.camera');
      return { hardenedRuntime: true, entitlements };
    },
  });
  const requirement = `anchor apple generic and certificate leaf[subject.OU] = "${team}" and certificate leaf[field.1.2.840.113635.100.6.1.13] exists`;
  for (const path of [miner, app]) run('/usr/bin/codesign', ['--verify', '--strict', '-R', requirement, path]);
  run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);
  const zip = path => run('/usr/bin/ditto', ['-c', '-k', '--keepParent', app, path]);
  const submission = join(work, 'submission.zip');
  zip(submission);
  const report = JSON.parse(text('/usr/bin/xcrun', ['notarytool', 'submit', submission, '--keychain-profile', profile, '--wait', '--output-format', 'json']));
  if (report.status !== 'Accepted' || !report.id) throw new Error(`Apple did not accept submission ${report.id ?? 'unknown'}`);
  run('/usr/bin/xcrun', ['stapler', 'staple', app]);
  const archive = join(final, inventory(version)[2]);
  zip(archive);
  const checkDir = join(work, 'check');
  run('/usr/bin/ditto', ['-x', '-k', file(archive), checkDir]);
  preflight('darwin', team, join(checkDir, 'Quinvium.app'), run);
  return report.id;
}

export async function signRelease(args, host = { platform: process.platform, env: process.env, ...native }) {
  const [target, input, output, consent] = args;
  const mac = target === 'macos';
  if (args.length !== 4 || !(mac || target === 'windows') || !input || !output ||
      consent !== (mac ? '--sign-and-notarize' : '--sign'))
    throw new Error('See docs/RELEASING.md for explicit signing commands');
  if (host.platform !== (mac ? 'darwin' : 'win32')) throw new Error('Use the native signing host');
  const source = resolve(input);
  const destination = resolve(output);
  if (!lstatSync(source).isDirectory() || lstatSync(destination, { throwIfNoEntry: false }))
    throw new Error('Use a trusted input directory and a new output directory');
  const version = nodeVersion();
  const work = mkdtempSync(join(dirname(destination), '.qu-sign-'));
  try {
    const final = join(work, 'finished');
    mkdirSync(final);
    const id = await (mac ? macos : windows)({ ...host, source, work, final, version });
    renameSync(final, destination);
    return id;
  } finally { rmSync(work, { recursive: true, force: true }); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const id = await signRelease(process.argv.slice(2));
  console.log('Verified native packages staged.' + (id ? ' Apple submission ' + id : ''));
}

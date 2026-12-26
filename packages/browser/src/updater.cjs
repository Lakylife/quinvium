// Updates with one click. The browser asks GitHub for the newest browser release (tag browser-vX.Y.Z, published
// without the "latest" mark so that the Quinvium app keeps finding its own releases) and shows an Update button.
// After the click it downloads the build for this computer and uses it only when three places agree on its SHA-256:
// the SHA256SUMS.txt attached to the GitHub release, the same list on quinvium.com, and the record of that list's
// fingerprint in the Notary system contract made by a release address (docs/RELEASING.md). GitHub and quinvium.com
// hang on one GitHub account; the chain record needs a key that never touches GitHub or the build computer, so a
// stolen account alone cannot push a forged browser. The new version is unpacked, checked again (the right app and
// the right version) and put in place by a small script once this browser has quit; if that fails, the old version
// is put back and started. Nothing is downloaded or installed without the click.
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const REPO = 'Lakylife/quinvium';
const FEED = `https://api.github.com/repos/${REPO}/releases?per_page=100`;
const SITE = 'https://quinvium.com/downloads/browser';
const DOWNLOADS = `https://github.com/${REPO}/releases/download/`;
const TAG = /^browser-v(\d+\.\d+\.\d+)$/;
// The Notary system contract and its verify(bytes32 hash, address author) -> (bool exists, uint64 time, uint64 revokedAt, string note).
const NOTARY = '0xae00000000000000000000000000000000000001';
const VERIFY = '0xb88fbd2d';
/** Addresses whose Notary record of a release's SHA256SUMS.txt the browser trusts: the app's release key. */
const RELEASE_NOTARIES = [
  '0x8a92FCDd65435CCb099e9e85F732BF008cdC78af',   // release key since 12 Dec 2026, used for nothing else
];
const BUNDLE_ID = 'org.aether.browser';
const TIMEOUT_MS = 15_000;
const MAX_NOTES = 4000;
const MAX_SIZE = 600 * 1024 * 1024;

/** An error with a code the browser translates (src/pages/assets/settings.js maps it to a text upd.err…). */
const failure = (code, message) => Object.assign(new Error(message), { code });

const numbers = (v) => String(v).split('.').map((n) => Number.parseInt(n, 10) || 0);
/** Whether version a is newer than b (x.y.z). */
function isNewer(a, b) {
  const x = numbers(a);
  const y = numbers(b);
  for (let i = 0; i < 3; i += 1) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** The release files that fit this computer, best first. A Mac with Apple silicon also runs the Intel build. */
function assetNames(version, platform = process.platform, arch = process.arch) {
  const v = `Quinvium-Browser-${version}`;
  if (platform === 'darwin') return [...(arch === 'arm64' ? [`${v}-macOS-arm64.zip`] : []), `${v}-macOS-x64.zip`];
  if (platform === 'win32') return [`${v}-Windows-${arch === 'arm64' ? 'arm64' : 'x64'}.zip`];
  if (platform === 'linux') return [`${v}-Linux-${arch === 'arm64' ? 'arm64' : 'x64'}.tar.gz`];
  return [];
}

/** Checksums from a SHA256SUMS.txt text: file name -> lowercase hex. */
function parseSums(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(\S+)$/.exec(line.trim());
    if (!m) continue;
    if (Object.hasOwn(out, m[2])) throw failure('sums-differ', 'Duplicate file in the release checksum list');
    out[m[2]] = m[1].toLowerCase();
  }
  return out;
}

async function getText(fetchImpl, url, accept = 'text/plain') {
  const r = await fetchImpl(url, {
    headers: { Accept: accept, 'User-Agent': 'quinvium-browser' }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'follow', cache: 'no-store',
  });
  if (!r.ok) throw failure('http', `HTTP ${r.status} ${url}`);
  // The Notary fingerprint covers every byte, including a possible UTF-8 BOM.
  if (accept === 'text/plain') return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await r.arrayBuffer());
  return r.text();
}

/**
 * The newest browser release when it is newer than `current` and has a build for this computer, else null.
 * `test` (only for the browser's own tests) allows a local feed whose files are not on github.com.
 * @returns {Promise<null | {version: string, name: string, size: number, url: string, sums: string, page: string, notes: string}>}
 */
async function latest(current, { fetch: fetchImpl, platform = process.platform, arch = process.arch, feed = FEED, test = false } = {}) {
  const list = JSON.parse(await getText(fetchImpl, feed, 'application/vnd.github+json'));
  if (!Array.isArray(list)) throw failure('feed', 'GitHub gave no list of releases');
  let best = null;
  for (const r of list) {
    const m = TAG.exec(String(r?.tag_name ?? ''));
    if (!m || r.draft || r.prerelease) continue;
    if (!best || isNewer(m[1], best.version)) best = { version: m[1], release: r };
  }
  if (!best || !isNewer(best.version, current)) return null;
  const assets = Array.isArray(best.release.assets) ? best.release.assets : [];
  const sums = assets.find((a) => a?.name === 'SHA256SUMS.txt');
  const asset = assetNames(best.version, platform, arch).map((n) => assets.find((a) => a?.name === n)).find(Boolean);
  if (!asset || !sums) return null;   // no build for this computer in this release
  const fromGitHub = (u) => test || String(u ?? '').startsWith(DOWNLOADS);
  if (!fromGitHub(asset.browser_download_url) || !fromGitHub(sums.browser_download_url)) throw failure('feed', 'The release files are not on GitHub');
  if (!Number.isInteger(asset.size) || asset.size <= 0 || asset.size > MAX_SIZE) throw failure('feed', 'The release file has an unexpected size');
  return {
    version: best.version, name: asset.name, size: asset.size, url: asset.browser_download_url, sums: sums.browser_download_url,
    page: String(best.release.html_url ?? ''), notes: String(best.release.body ?? '').slice(0, MAX_NOTES),
  };
}

const word = (hex, i) => hex.slice(2 + i * 64, 2 + (i + 1) * 64);

/**
 * The Notary record of a checksum list by one of the release addresses: { author, time, hash, node, local }.
 * `call(method, params)` reaches a Quinvium node (the user's own first) and answers with the result, or with
 * { result, node, local } to say which node answered. A withdrawn record stops the update.
 */
async function chainRecord(sumsText, call, notaries = RELEASE_NOTARIES) {
  if (!call) throw failure('chain-unreachable', 'No Quinvium node to check the release on the chain');
  const hash = crypto.createHash('sha256').update(Buffer.from(sumsText, 'utf8')).digest('hex');
  let withdrawn = false;
  for (const author of notaries) {
    const data = `${VERIFY}${hash}${author.toLowerCase().replace(/^0x/, '').padStart(64, '0')}`;
    let answer;
    try {
      answer = await call('eth_call', [{ to: NOTARY, data }, 'latest']);
    } catch {
      throw failure('chain-unreachable', 'No Quinvium node answered, so the release could not be checked on the chain');
    }
    const out = String(answer && typeof answer === 'object' ? answer.result : answer);
    if (!/^0x[0-9a-fA-F]{256,}$/.test(out)) throw failure('chain-bad', 'The Quinvium node gave an unexpected answer about the release');
    const exists = BigInt(`0x${word(out, 0)}`) === 1n;
    const time = Number(BigInt(`0x${word(out, 1)}`));
    const revokedAt = BigInt(`0x${word(out, 2)}`);
    if (exists && revokedAt === 0n) {
      return { author, time, hash: `0x${hash}`, node: answer?.node ?? null, local: !!answer?.local };
    }
    if (exists) withdrawn = true;
  }
  if (withdrawn) throw failure('chain-withdrawn', 'The release key withdrew this release on the Quinvium chain');
  throw failure('chain-missing', 'This release is not confirmed on the Quinvium chain yet');
}

/**
 * The expected checksum, only when the GitHub list and the quinvium.com list agree and the release key recorded the
 * GitHub list on the chain.
 */
async function expectedSum(release, { fetch: fetchImpl, call, notaries = RELEASE_NOTARIES, site = SITE } = {}) {
  const [githubText, siteText] = await Promise.all([
    getText(fetchImpl, release.sums),
    getText(fetchImpl, `${site}/${release.version}/SHA256SUMS.txt`),
  ]);
  const a = parseSums(githubText)[release.name];
  const b = parseSums(siteText)[release.name];
  if (!a || !b) throw failure('sums-missing', 'The checksum of this file is not published on both GitHub and quinvium.com');
  if (githubText !== siteText) throw failure('sums-differ', 'The checksum lists on GitHub and quinvium.com differ');
  const chain = await chainRecord(githubText, call, notaries);
  return { sha256: a, chain };
}

/**
 * Checks the release in all three places first, then downloads it into `dir`. A file that is larger than the release
 * says or does not match the checksum is deleted. Returns { file, sha256, chain }.
 */
async function download(release, dir, { fetch: fetchImpl, call, onProgress = () => {}, notaries, site } = {}) {
  const { sha256, chain } = await expectedSum(release, { fetch: fetchImpl, call, notaries, site });
  const r = await fetchImpl(release.url, { headers: { 'User-Agent': 'quinvium-browser' }, redirect: 'follow', cache: 'no-store' });
  if (!r.ok || !r.body) throw failure('http', `HTTP ${r.status} ${release.url}`);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, release.name);
  const partial = `${file}.part`;
  const out = fs.createWriteStream(partial);
  const hash = crypto.createHash('sha256');
  let got = 0;
  try {
    for await (const chunk of r.body) {
      got += chunk.length;
      if (got > release.size) throw failure('size', 'The download is larger than the release says');
      hash.update(chunk);
      if (!out.write(chunk)) await new Promise((ok) => out.once('drain', ok));
      onProgress(got, release.size);
    }
    await new Promise((ok, fail) => out.end((e) => (e ? fail(e) : ok())));
  } catch (e) {
    out.destroy();
    fs.rmSync(partial, { force: true });
    throw e;
  }
  if (got !== release.size || hash.digest('hex') !== sha256) {
    fs.rmSync(partial, { force: true });
    throw failure('hash', 'The downloaded file does not match the published checksum');
  }
  fs.renameSync(partial, file);
  return { file, sha256, chain };
}

/**
 * This installation: the .app on a Mac, the program folder elsewhere, and a work folder on the same disk (so the
 * old and new version can be swapped by renaming). Throws when the browser cannot replace itself.
 */
function installation({ execPath = process.execPath, platform = process.platform, packaged, userData, env = process.env }) {
  if (!packaged) throw failure('dev', 'This copy runs from the source code; update it with git');
  if (platform === 'linux' && env.APPIMAGE) throw failure('layout', 'An AppImage is updated by replacing the file');
  const target = platform === 'darwin' ? path.resolve(execPath, '..', '..', '..') : path.dirname(execPath);
  if (platform === 'darwin' && !target.endsWith('.app')) throw failure('layout', `The browser is not in an app bundle (${target})`);
  const parent = path.dirname(target);
  try {
    fs.accessSync(parent, fs.constants.W_OK);
    fs.accessSync(target, fs.constants.W_OK);
  } catch {
    throw failure('no-write', `The browser cannot replace itself in ${parent}`);
  }
  let work = path.join(userData, 'updates');
  fs.mkdirSync(work, { recursive: true });
  // Renaming works only on one disk: otherwise the work folder sits next to the browser.
  if (fs.statSync(work).dev !== fs.statSync(parent).dev) work = path.join(parent, '.quinvium-browser-update');
  return { target, parent, work, platform };
}

/** The program inside an unpacked release and the file with its version, per platform. */
const LAYOUT = {
  darwin: { dir: 'Quinvium Browser.app', exe: 'Contents/MacOS/Electron', pkg: 'Contents/Resources/app/package.json' },
  win32: { dir: 'Quinvium Browser', exe: 'Quinvium Browser.exe', pkg: 'resources/app/package.json' },
  linux: { dir: 'quinvium-browser', exe: 'quinvium-browser', pkg: 'resources/app/package.json' },
};

/**
 * Unpacks the downloaded file into a fresh folder and checks that it holds this browser in the release's version
 * (on a Mac also the bundle identifier and an intact signature). `run(file, args)` runs a program and resolves with
 * its output. Returns the path of the new version.
 */
async function unpack(file, release, { dir, platform = process.platform, run }) {
  const layout = LAYOUT[platform];
  if (!layout) throw failure('platform', `No updates for ${platform}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  try {
    if (platform === 'darwin') await run('/usr/bin/ditto', ['-x', '-k', file, dir]);
    else if (platform === 'win32') await run('tar.exe', ['-xf', file, '-C', dir]);
    else await run('tar', ['-xzf', file, '-C', dir]);
  } catch (e) {
    throw failure('unpack', `The release could not be unpacked: ${e.message}`);
  }
  const app = path.join(dir, layout.dir);
  if (!fs.existsSync(path.join(app, layout.exe))) throw failure('not-browser', 'The release does not contain Quinvium Browser');
  let version = null;
  try { version = JSON.parse(fs.readFileSync(path.join(app, layout.pkg), 'utf8')).version; } catch { /* checked below */ }
  if (version !== release.version) throw failure('version', `The release contains version ${version}, not ${release.version}`);
  if (platform === 'darwin') {
    const id = String(await run('/usr/bin/plutil', ['-extract', 'CFBundleIdentifier', 'raw', '-o', '-', path.join(app, 'Contents', 'Info.plist')])).trim();
    if (id !== BUNDLE_ID) throw failure('not-browser', `The release is another app (${id})`);
    try { await run('/usr/bin/codesign', ['--verify', '--deep', app]); } catch { throw failure('signature', 'The signature of the new version is broken'); }
  }
  return app;
}

const sh = (s) => `'${String(s).replace(/'/g, "'\\''")}'`;
const ps = (s) => `'${String(s).replace(/'/g, "''")}'`;

/**
 * The script that swaps the versions once this browser (process `pid`) has quit: the old version goes to `backup`, the
 * new one to `target`, and the browser starts again. If the new version cannot be put in place, the old one goes back.
 * Returns { name, text, command, args } to write the script and start it.
 */
function swapScript({ platform, pid, from, target, backup, log }) {
  if (platform === 'win32') {
    const text = [
      '# Quinvium Browser update: waits until the old version has quit, puts the new one in its place and starts it.',
      `$old = ${Number(pid)}; $from = ${ps(from)}; $target = ${ps(target)}; $backup = ${ps(backup)}; $log = ${ps(log)}`,
      'function Note($m) { Add-Content -LiteralPath $log -Value ("{0:s} {1}" -f (Get-Date), $m) }',
      'for ($i = 0; $i -lt 600 -and (Get-Process -Id $old -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 100 }',
      'if (Get-Process -Id $old -ErrorAction SilentlyContinue) { Note "the browser did not quit"; exit 1 }',
      'Start-Sleep -Milliseconds 700',
      'if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction SilentlyContinue }',
      '$moved = $false',
      'for ($i = 0; $i -lt 20 -and -not $moved; $i++) {',
      '  try { Move-Item -LiteralPath $target -Destination $backup -ErrorAction Stop; $moved = $true } catch { Start-Sleep -Milliseconds 500 }',
      '}',
      'if ($moved) {',
      '  try { Move-Item -LiteralPath $from -Destination $target -ErrorAction Stop; Note "updated" }',
      '  catch { Note "could not put the new version in place: $_"; Move-Item -LiteralPath $backup -Destination $target }',
      '} else { Note "the old version stayed in use" }',
      "Start-Process -FilePath (Join-Path $target 'Quinvium Browser.exe')",
      '',
    ].join('\r\n');
    return {
      name: 'swap.ps1', text, command: 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File'],
    };
  }
  const start = platform === 'darwin'
    ? 'open "$TARGET"'
    : 'nohup "$TARGET/quinvium-browser" >/dev/null 2>&1 &';
  const text = [
    '#!/bin/sh',
    '# Quinvium Browser update: waits until the old version has quit, puts the new one in its place and starts it.',
    `OLD=${Number(pid)}`,
    `FROM=${sh(from)}`,
    `TARGET=${sh(target)}`,
    `BACKUP=${sh(backup)}`,
    `exec >>${sh(log)} 2>&1`,
    'i=0',
    'while kill -0 "$OLD" 2>/dev/null; do',
    '  i=$((i + 1))',
    '  if [ "$i" -gt 600 ]; then echo "the browser did not quit"; exit 1; fi',
    '  sleep 0.1',
    'done',
    'rm -rf "$BACKUP"',
    'if mv "$TARGET" "$BACKUP"; then',
    '  if mv "$FROM" "$TARGET"; then echo "updated"; else echo "could not put the new version in place"; mv "$BACKUP" "$TARGET"; fi',
    'else',
    '  echo "the old version stayed in use"',
    'fi',
    start,
    '',
  ].join('\n');
  return { name: 'swap.sh', text, command: '/bin/sh', args: [] };
}

module.exports = {
  latest, expectedSum, chainRecord, download, installation, unpack, swapScript, assetNames, parseSums, isNewer,
  FEED, SITE, NOTARY, VERIFY, RELEASE_NOTARIES, BUNDLE_ID, LAYOUT,
};

'use strict';
// One-click updates (src/updater.cjs): finding a release, the three checks of its checksum, the download, unpacking
// and the script that swaps the versions. The swap script itself runs here for real (Linux and macOS: sh).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const u = require('../src/updater.cjs');

const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'qb-upd-'));
const DL = 'https://github.com/Lakylife/quinvium/releases/download';
const NOTARY_KEY = u.RELEASE_NOTARIES[0];

/** A fetch that answers from a map of URL -> text or Buffer. */
function fakeFetch(map, seen = []) {
  return async (url) => {
    seen.push(url);
    if (!(url in map)) return { ok: false, status: 404, text: async () => '', body: null };
    const data = Buffer.from(map[url]);
    return {
      ok: true,
      status: 200,
      text: async () => data.toString('utf8'),
      arrayBuffer: async () => Uint8Array.from(data).buffer,
      body: (async function* chunks() { for (let i = 0; i < data.length; i += 7) yield data.subarray(i, i + 7); })(),
    };
  };
}

const word = (v) => BigInt(v).toString(16).padStart(64, '0');
/** The ABI answer of verify(): exists, time, revokedAt, then an empty note. */
const record = ({ exists = true, time = 1765500000, revokedAt = 0 } = {}) => `0x${word(exists ? 1 : 0)}${word(time)}${word(revokedAt)}${word(128)}${word(0)}`;

function release(version = '0.2.0', { name = `Quinvium-Browser-${version}-Linux-x64.tar.gz`, size = 10, extra = {} } = {}) {
  return {
    tag_name: `browser-v${version}`, draft: false, prerelease: false, html_url: `https://github.com/Lakylife/quinvium/releases/tag/browser-v${version}`,
    body: 'What is new',
    assets: [
      { name, size, browser_download_url: `${DL}/browser-v${version}/${name}` },
      { name: 'SHA256SUMS.txt', size: 100, browser_download_url: `${DL}/browser-v${version}/SHA256SUMS.txt` },
    ],
    ...extra,
  };
}

test('versions, file names and checksum lists', () => {
  assert.equal(u.isNewer('0.2.0', '0.1.9'), true);
  assert.equal(u.isNewer('0.10.0', '0.9.9'), true);
  assert.equal(u.isNewer('1.0.0', '1.0.0'), false);
  assert.equal(u.isNewer('0.1.0', '0.2.0'), false);
  assert.deepEqual(u.assetNames('1.2.3', 'darwin', 'arm64'), ['Quinvium-Browser-1.2.3-macOS-arm64.zip', 'Quinvium-Browser-1.2.3-macOS-x64.zip']);
  assert.deepEqual(u.assetNames('1.2.3', 'darwin', 'x64'), ['Quinvium-Browser-1.2.3-macOS-x64.zip']);
  assert.deepEqual(u.assetNames('1.2.3', 'win32', 'x64'), ['Quinvium-Browser-1.2.3-Windows-x64.zip']);
  assert.deepEqual(u.assetNames('1.2.3', 'linux', 'x64'), ['Quinvium-Browser-1.2.3-Linux-x64.tar.gz']);
  assert.deepEqual(u.assetNames('1.2.3', 'freebsd', 'x64'), []);
  const a = 'a'.repeat(64);
  const b = 'B'.repeat(64);
  assert.deepEqual(u.parseSums(`${a}  one.zip\r\n${b} *two.tar.gz\nnot a line\n`), { 'one.zip': a, 'two.tar.gz': 'b'.repeat(64) });
});

test('the newest browser release is found, the app\'s own releases and drafts are not', async () => {
  const list = [
    { tag_name: 'v2.19.0', assets: [] },                                     // the Quinvium app
    release('0.3.0', { extra: { draft: true } }),
    release('0.4.0', { extra: { prerelease: true } }),
    release('0.2.0'),
    release('0.1.5'),
  ];
  const fetch = fakeFetch({ [u.FEED]: JSON.stringify(list) });
  const found = await u.latest('0.1.0', { fetch, platform: 'linux', arch: 'x64' });
  assert.equal(found.version, '0.2.0');
  assert.equal(found.name, 'Quinvium-Browser-0.2.0-Linux-x64.tar.gz');
  assert.equal(found.notes, 'What is new');
  assert.equal(await u.latest('0.2.0', { fetch, platform: 'linux', arch: 'x64' }), null, 'nothing newer');
  assert.equal(await u.latest('0.1.0', { fetch, platform: 'win32', arch: 'x64' }), null, 'no build for Windows in that release');
});

test('a release whose files are not on GitHub, or of an odd size, is refused', async () => {
  const away = release('0.2.0');
  away.assets[0].browser_download_url = 'https://example.com/evil.tar.gz';
  await assert.rejects(u.latest('0.1.0', { fetch: fakeFetch({ [u.FEED]: JSON.stringify([away]) }), platform: 'linux', arch: 'x64' }), { code: 'feed' });
  const huge = release('0.2.0', { size: 700 * 1024 * 1024 });
  await assert.rejects(u.latest('0.1.0', { fetch: fakeFetch({ [u.FEED]: JSON.stringify([huge]) }), platform: 'linux', arch: 'x64' }), { code: 'feed' });
  await assert.rejects(u.latest('0.1.0', { fetch: fakeFetch({ [u.FEED]: '{"message":"rate limited"}' }) }), { code: 'feed' });
  await assert.rejects(u.latest('0.1.0', { fetch: fakeFetch({}) }), { code: 'http' });
});

test('the chain record: the release key must have recorded this checksum list and not withdrawn it', async () => {
  const sums = `${'c'.repeat(64)}  file.zip\n`;
  const calls = [];
  const ok = await u.chainRecord(sums, async (method, params) => { calls.push([method, params]); return { result: record(), node: 'http://127.0.0.1:8545', local: true }; });
  assert.equal(ok.author, NOTARY_KEY);
  assert.equal(ok.hash, `0x${sha(sums)}`);
  assert.equal(ok.local, true);
  assert.equal(calls[0][0], 'eth_call');
  assert.equal(calls[0][1][0].to, u.NOTARY);
  assert.equal(calls[0][1][0].data, `${u.VERIFY}${sha(sums)}${NOTARY_KEY.slice(2).toLowerCase().padStart(64, '0')}`);
  await assert.rejects(u.chainRecord(sums, async () => record({ exists: false })), { code: 'chain-missing' });
  await assert.rejects(u.chainRecord(sums, async () => record({ revokedAt: 1765600000 })), { code: 'chain-withdrawn' });
  await assert.rejects(u.chainRecord(sums, async () => '0x1234'), { code: 'chain-bad' });
  await assert.rejects(u.chainRecord(sums, async () => { throw new Error('down'); }), { code: 'chain-unreachable' });
  await assert.rejects(u.chainRecord(sums, null), { code: 'chain-unreachable' });
  // Another key's record does not count.
  await assert.rejects(u.chainRecord(sums, async (_m, [{ data }]) => record({ exists: data.endsWith('1'.repeat(40)) }), ['0x1111111111111111111111111111111111111111'].slice(0, 0).concat([NOTARY_KEY])), { code: 'chain-missing' });
});

/** A release with its archive, both checksum lists and a node that answers for the chain record. */
function world({ data = Buffer.from('new browser!'), siteSum, githubSum, chain = record() } = {}) {
  const r = { version: '0.2.0', name: 'Quinvium-Browser-0.2.0-Linux-x64.tar.gz', size: data.length, url: `${DL}/browser-v0.2.0/Quinvium-Browser-0.2.0-Linux-x64.tar.gz`, sums: `${DL}/browser-v0.2.0/SHA256SUMS.txt` };
  const githubText = `${githubSum ?? sha(data)}  ${r.name}\n`;
  const siteText = `${siteSum ?? sha(data)}  ${r.name}\n`;
  const fetch = fakeFetch({ [r.url]: data, [r.sums]: githubText, [`${u.SITE}/0.2.0/SHA256SUMS.txt`]: siteText });
  const call = async () => ({ result: chain, node: 'https://rpc.quinvium.com', local: false });
  return { r, fetch, call, data, githubText };
}

test('both complete lists must agree and each file must appear only once', async () => {
  const { r, githubText: line } = world();
  const check = (a, b) => u.expectedSum(r, { fetch: fakeFetch({
    [r.sums]: a, [`${u.SITE}/${r.version}/SHA256SUMS.txt`]: b,
  }) });
  await assert.rejects(check(line, line + `${sha('other')}  other.zip\n`), { code: 'sums-differ' });
  await assert.rejects(check(`\uFEFF${line}`, line), { code: 'sums-differ' });
  await assert.rejects(check(line + line, line + line), { code: 'sums-differ' });
  const invalid = Buffer.concat([Buffer.from(line), Buffer.from([255])]);
  await assert.rejects(check(invalid, invalid), TypeError);
});

test('a download is used only when GitHub, quinvium.com and the chain agree on its checksum', async () => {
  const dir = tmp();
  const w = world();
  const out = await u.download(w.r, dir, { fetch: w.fetch, call: w.call });
  assert.equal(fs.readFileSync(out.file, 'utf8'), 'new browser!');
  assert.equal(out.sha256, sha(w.data));
  assert.equal(out.chain.hash, `0x${sha(w.githubText)}`);

  const differ = world({ siteSum: 'd'.repeat(64) });
  await assert.rejects(u.download(differ.r, tmp(), differ), { code: 'sums-differ' });
  const missing = world();
  const noSite = fakeFetch({ [missing.r.url]: missing.data, [missing.r.sums]: missing.githubText, [`${u.SITE}/0.2.0/SHA256SUMS.txt`]: 'nothing here\n' });
  await assert.rejects(u.download(missing.r, tmp(), { fetch: noSite, call: missing.call }), { code: 'sums-missing' });
  const unrecorded = world({ chain: record({ exists: false }) });
  await assert.rejects(u.download(unrecorded.r, tmp(), unrecorded), { code: 'chain-missing' });
});

test('a file that does not match, or is larger than the release says, is deleted', async () => {
  const both = 'e'.repeat(64);
  const forged = world({ siteSum: both, githubSum: both });   // both lists agree, but on another file
  const dir = tmp();
  await assert.rejects(u.download(forged.r, dir, forged), { code: 'hash' });
  assert.deepEqual(fs.readdirSync(dir), []);
  const big = world();
  big.r.size = 5;
  const dir2 = tmp();
  await assert.rejects(u.download(big.r, dir2, big), { code: 'size' });
  assert.deepEqual(fs.readdirSync(dir2), []);
});

test('the installation: only an installed copy that may write next to itself replaces itself', () => {
  const root = tmp();
  const userData = path.join(root, 'data');
  fs.mkdirSync(userData);
  assert.throws(() => u.installation({ packaged: false, userData }), { code: 'dev' });
  const linuxDir = path.join(root, 'opt', 'quinvium-browser');
  fs.mkdirSync(linuxDir, { recursive: true });
  const linux = u.installation({ execPath: path.join(linuxDir, 'quinvium-browser'), platform: 'linux', packaged: true, userData, env: {} });
  assert.equal(linux.target, linuxDir);
  assert.equal(linux.work, path.join(userData, 'updates'));
  assert.throws(() => u.installation({ execPath: path.join(linuxDir, 'quinvium-browser'), platform: 'linux', packaged: true, userData, env: { APPIMAGE: '/x.AppImage' } }), { code: 'layout' });
  const mac = path.join(root, 'Applications', 'Quinvium Browser.app', 'Contents', 'MacOS');
  fs.mkdirSync(mac, { recursive: true });
  assert.equal(u.installation({ execPath: path.join(mac, 'Electron'), platform: 'darwin', packaged: true, userData }).target, path.join(root, 'Applications', 'Quinvium Browser.app'));
  assert.throws(() => u.installation({ execPath: path.join(root, 'bin', 'electron'), platform: 'darwin', packaged: true, userData }), { code: 'layout' });
  if (process.getuid?.() !== 0) {   // root may write anywhere
    fs.chmodSync(path.dirname(linuxDir), 0o555);
    try {
      assert.throws(() => u.installation({ execPath: path.join(linuxDir, 'quinvium-browser'), platform: 'linux', packaged: true, userData, env: {} }), { code: 'no-write' });
    } finally { fs.chmodSync(path.dirname(linuxDir), 0o755); }
  }
});

/** A Linux release archive with a browser of the given version. */
function archive(version, { exe = true } = {}) {
  const root = tmp();
  const app = path.join(root, 'quinvium-browser');
  fs.mkdirSync(path.join(app, 'resources', 'app'), { recursive: true });
  if (exe) fs.writeFileSync(path.join(app, 'quinvium-browser'), '#!/bin/sh\necho started > "$(dirname "$0")/../started.txt"\n', { mode: 0o755 });
  fs.writeFileSync(path.join(app, 'resources', 'app', 'package.json'), JSON.stringify({ name: 'quinvium-browser', version }));
  const file = path.join(root, `Quinvium-Browser-${version}-Linux-x64.tar.gz`);
  execFileSync('tar', ['-czf', file, '-C', root, 'quinvium-browser']);
  return file;
}
const run = (file, args) => new Promise((resolve, reject) => {
  require('node:child_process').execFile(file, args, (err, out, errOut) => (err ? reject(new Error(errOut || err.message)) : resolve(out)));
});

test('unpacking checks that the archive holds this browser in the release\'s version', { skip: process.platform === 'win32' }, async () => {
  const dir = path.join(tmp(), 'new');
  const app = await u.unpack(archive('0.2.0'), { version: '0.2.0' }, { dir, platform: 'linux', run });
  assert.equal(app, path.join(dir, 'quinvium-browser'));
  await assert.rejects(u.unpack(archive('0.1.9'), { version: '0.2.0' }, { dir, platform: 'linux', run }), { code: 'version' });
  await assert.rejects(u.unpack(archive('0.2.0', { exe: false }), { version: '0.2.0' }, { dir, platform: 'linux', run }), { code: 'not-browser' });
  const junk = path.join(tmp(), 'junk.tar.gz');
  fs.writeFileSync(junk, 'not an archive');
  await assert.rejects(u.unpack(junk, { version: '0.2.0' }, { dir, platform: 'linux', run }), { code: 'unpack' });
  await assert.rejects(u.unpack(junk, { version: '0.2.0' }, { dir, platform: 'sunos', run }), { code: 'platform' });
});

/** Runs the swap script while a stand-in for the old browser (a sleeping process) is still running. */
async function swap({ breakNew = false } = {}) {
  const root = tmp();
  const target = path.join(root, 'opt', 'quinvium-browser');
  const from = path.join(root, 'work', 'new', 'quinvium-browser');
  const backup = path.join(root, 'work', 'previous');
  fs.mkdirSync(target, { recursive: true });
  fs.mkdirSync(path.join(root, 'work'), { recursive: true });
  fs.writeFileSync(path.join(target, 'version.txt'), 'old');
  fs.writeFileSync(path.join(target, 'quinvium-browser'), '#!/bin/sh\necho old > "$(dirname "$0")/../started.txt"\n', { mode: 0o755 });
  if (!breakNew) {
    fs.mkdirSync(from, { recursive: true });
    fs.writeFileSync(path.join(from, 'version.txt'), 'new');
    fs.writeFileSync(path.join(from, 'quinvium-browser'), '#!/bin/sh\necho new > "$(dirname "$0")/../started.txt"\n', { mode: 0o755 });
  }
  const old = spawn('sleep', ['30']);
  const log = path.join(root, 'work', 'update.log');
  const s = u.swapScript({ platform: 'linux', pid: old.pid, from, target, backup, log });
  const file = path.join(root, 'work', s.name);
  fs.writeFileSync(file, s.text, { mode: 0o700 });
  const child = spawn(s.command, [...s.args, file], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(fs.readFileSync(path.join(target, 'version.txt'), 'utf8'), 'old', 'nothing moves while the old browser runs');
  old.kill();
  await new Promise((r) => child.on('exit', r));
  for (let i = 0; i < 50 && !fs.existsSync(path.join(root, 'opt', 'started.txt')); i += 1) await new Promise((r) => setTimeout(r, 100));
  return { root, target, backup, log };
}

test('the swap script waits for the old browser, swaps the versions and starts the new one', { skip: process.platform === 'win32' }, async () => {
  const { root, target, backup, log } = await swap();
  assert.equal(fs.readFileSync(path.join(target, 'version.txt'), 'utf8'), 'new');
  assert.equal(fs.readFileSync(path.join(backup, 'version.txt'), 'utf8'), 'old');
  assert.equal(fs.readFileSync(path.join(root, 'opt', 'started.txt'), 'utf8').trim(), 'new');
  assert.match(fs.readFileSync(log, 'utf8'), /updated/);
});

test('if the new version cannot be put in place, the old one goes back and starts', { skip: process.platform === 'win32' }, async () => {
  const { root, target, log } = await swap({ breakNew: true });
  assert.equal(fs.readFileSync(path.join(target, 'version.txt'), 'utf8'), 'old');
  assert.equal(fs.readFileSync(path.join(root, 'opt', 'started.txt'), 'utf8').trim(), 'old');
  assert.match(fs.readFileSync(log, 'utf8'), /could not put the new version in place/);
});

test('paths with quotes and spaces cannot break out of the swap scripts', () => {
  const tricky = "/tmp/it's here/$(touch pwned)/`x`";
  const s = u.swapScript({ platform: 'linux', pid: 12, from: tricky, target: tricky, backup: tricky, log: tricky });
  assert.match(s.text, /FROM='\/tmp\/it'\\''s here\/\$\(touch pwned\)\/`x`'/);
  const w = u.swapScript({ platform: 'win32', pid: 12, from: "C:\\it's", target: 'C:\\b', backup: 'C:\\c', log: 'C:\\d' });
  assert.match(w.text, /\$from = 'C:\\it''s'/);
  assert.equal(w.command, 'powershell.exe');
  assert.equal(w.name, 'swap.ps1');
});

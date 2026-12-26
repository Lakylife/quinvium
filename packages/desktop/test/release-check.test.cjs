// New versions: found on GitHub, opened only when the checksum agrees on GitHub and on quinvium.com.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const releases = require('../src/release-check.cjs');

const file = Buffer.from('installer bytes');
const sum = crypto.createHash('sha256').update(file).digest('hex');
const release = (tag, extra = {}) => ({
  tag_name: tag, html_url: `https://github.com/Lakylife/quinvium/releases/tag/${tag}`, body: 'What is new', draft: false, prerelease: false,
  assets: [{ name: `Quinvium-${tag.slice(1)}-macOS-x64.zip`, size: file.length, browser_download_url: 'https://gh/zip' }, { name: 'SHA256SUMS.txt', browser_download_url: 'https://gh/sums' }],
  ...extra,
});
const fake = (routes) => async (url) => {
  const body = routes[url];
  if (body === undefined) return new Response('no', { status: 404 });
  return new Response(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const GH = 'https://api.github.com/repos/Lakylife/quinvium/releases/latest';

test('checksum lists are read in the usual format', () => {
  assert.deepEqual(releases.parseSums(`${sum}  Quinvium-2.16.0-macOS-x64.zip\n${'a'.repeat(64)} *other.exe\nnoise`), { 'Quinvium-2.16.0-macOS-x64.zip': sum, 'other.exe': 'a'.repeat(64) });
  assert.equal(releases.assetName('2.16.0', 'win32'), 'Quinvium-2.16.0-Windows-x64.exe');
});

test('only a newer, final release with a build for this computer is offered', async () => {
  assert.equal(await releases.latest('2.15.1', 'darwin', fake({ [GH]: release('v2.15.1') })), null, 'same version');
  assert.equal(await releases.latest('2.15.1', 'darwin', fake({ [GH]: release('v2.16.0', { prerelease: true }) })), null, 'pre-release');
  assert.equal(await releases.latest('2.15.1', 'win32', fake({ [GH]: release('v2.16.0') })), null, 'no Windows build in this release');
  const r = await releases.latest('2.15.1', 'darwin', fake({ [GH]: release('v2.16.0') }));
  assert.equal(r.version, '2.16.0');
  assert.equal(r.notes, 'What is new');
});

test('the download is kept only when GitHub and quinvium.com agree on the checksum', async () => {
  const r = await releases.latest('2.15.1', 'darwin', fake({ [GH]: release('v2.16.0') }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));
  const line = `${sum}  ${r.name}\n`;
  const ok = fake({ 'https://gh/sums': line, 'https://quinvium.com/downloads/2.16.0/SHA256SUMS.txt': line, 'https://gh/zip': file.toString() });
  const saved = await releases.download(r, dir, ok);
  assert.equal(fs.readFileSync(saved, 'utf8'), file.toString());
  const other = `${'b'.repeat(64)}  ${r.name}\n`;
  await assert.rejects(() => releases.download(r, dir, fake({ 'https://gh/sums': line, 'https://quinvium.com/downloads/2.16.0/SHA256SUMS.txt': other, 'https://gh/zip': file.toString() })), /differ/);
  await assert.rejects(() => releases.download(r, dir, fake({ 'https://gh/sums': other, 'https://quinvium.com/downloads/2.16.0/SHA256SUMS.txt': other, 'https://gh/zip': file.toString() })), /does not match/);
  assert.ok(!fs.existsSync(`${path.join(dir, r.name)}.part`), 'a bad download leaves nothing behind');
});

test('the check falls back to a second fetch only when the first cannot connect', async () => {
  const fail = (code) => async () => { throw new TypeError('fetch failed', { cause: Object.assign(new Error(`connect ${code}`), { code }) }); };
  const ok = fake({ [GH]: release('v9.0.0') });
  const found = await releases.latest('2.16.2', 'darwin', releases.withFallback(fail('UNABLE_TO_GET_ISSUER_CERT_LOCALLY'), ok));
  assert.equal(found.version, '9.0.0');
  let second = 0;
  const http = releases.withFallback(async () => new Response('limit', { status: 403 }), async () => { second += 1; return new Response('{}'); });
  await assert.rejects(releases.latest('2.16.2', 'darwin', http), /HTTP 403/);
  assert.equal(second, 0, 'an HTTP answer is not retried');
});

test('a failed check explains itself instead of a bare "fetch failed"', async () => {
  const cause = (code) => new TypeError('fetch failed', { cause: Object.assign(new Error(`boom ${code}`), { code }) });
  const both = releases.withFallback(async () => { throw new Error('net::ERR_CERT_AUTHORITY_INVALID'); }, async () => { throw cause('SELF_SIGNED_CERT_IN_CHAIN'); });
  const e = await releases.latest('2.16.2', 'win32', both).catch((x) => x);
  assert.match(releases.describe(e), /antivirus or firewall/);
  assert.match(releases.describe(e), /SELF_SIGNED_CERT_IN_CHAIN/);
  assert.doesNotMatch(releases.describe(e), /^fetch failed$/);
  assert.match(releases.describe(cause('ENOTFOUND')), /internet connection.*ENOTFOUND/);
  assert.match(releases.describe(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })), /did not answer in time/);
  assert.match(releases.describe(new Error(`HTTP 403 ${GH}`)), /rate limit/);
  assert.equal(releases.describe(new Error('HTTP 404 https://quinvium.com/downloads/x')), 'HTTP 404 https://quinvium.com/downloads/x');
  assert.equal(releases.describe(new Error('The downloaded file does not match the published checksum. It was deleted.')), 'The downloaded file does not match the published checksum. It was deleted.');
});

// ---- the third place: the release key's record on the Quinvium chain ------------------------------------------------
const { ethers } = require('ethers');
const KEY = '0x00000000000000000000000000000000000000Aa';
const OTHER = '0x00000000000000000000000000000000000000bB';
const coder = ethers.AbiCoder.defaultAbiCoder();
const verifyFn = new ethers.Interface(['function verify(bytes32 hash, address author) view returns (bool exists, uint64 timestamp, uint64 revokedAt, string note)']);
/** A node that knows the given records: hash -> author -> { time, revokedAt }. */
const node = (records, calls = []) => async (method, params) => {
  assert.equal(method, 'eth_call');
  assert.equal(params[0].to, releases.NOTARY);
  calls.push(params[0].data);
  const [hash, author] = verifyFn.decodeFunctionData('verify', params[0].data);
  const r = records[hash]?.[author.toLowerCase()];
  return coder.encode(['bool', 'uint64', 'uint64', 'string'], [!!r, r?.time ?? 0, r?.revokedAt ?? 0, r ? 'Quinvium SHA256SUMS' : '']);
};

test('the app asks the real Notary system contract with the real verify() call', () => {
  const contracts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'explorer', 'public', 'contracts.json'), 'utf8'));
  assert.equal(releases.NOTARY, contracts.Notary.address);
  assert.ok(contracts.Notary.abi.some((f) => f.name === 'verify' && f.inputs.map((i) => i.type).join() === 'bytes32,address'));
  assert.equal(verifyFn.getFunction('verify').selector, '0xb88fbd2d');
  for (const a of releases.RELEASE_NOTARIES) assert.ok(ethers.isAddress(a), `release address ${a}`);
});

test('a release is confirmed by a valid record of the release key, and only by that', async () => {
  const sums = `${sum}  Quinvium-2.20.0-macOS-x64.zip\n`;
  const hash = ethers.sha256(ethers.toUtf8Bytes(sums));
  const calls = [];
  const ok = await releases.chainRecord(sums, node({ [hash]: { [KEY.toLowerCase()]: { time: 1765500000 } } }, calls), [KEY]);
  assert.deepEqual(ok, { author: KEY, time: 1765500000, hash });
  assert.equal(calls.length, 1);
  await assert.rejects(releases.chainRecord(sums, node({ [hash]: { [OTHER.toLowerCase()]: { time: 1 } } }), [KEY]), /not confirmed on the Quinvium chain/, 'a record by anyone else does not count');
  await assert.rejects(releases.chainRecord(`${sums} `, node({ [hash]: { [KEY.toLowerCase()]: { time: 1 } } }), [KEY]), /not confirmed/, 'a changed list has another fingerprint');
  await assert.rejects(releases.chainRecord(sums, node({ [hash]: { [KEY.toLowerCase()]: { time: 1, revokedAt: 2 } } }), [KEY]), /withdrew this release/);
  await assert.rejects(releases.chainRecord(sums, async () => { throw new Error('ECONNREFUSED'); }, [KEY]), /node is not running/);
  await assert.rejects(releases.chainRecord(sums, async () => '0x', [KEY]), /unexpected answer/);
});

test('both complete lists must agree and each file must appear only once', async () => {
  const r = await releases.latest('2.19.0', 'darwin', fake({ [GH]: release('v2.20.0') }));
  const line = `${sum}  ${r.name}\n`;
  const check = (a, b) => releases.expectedSum(r, fake({
    [r.sums]: a, [`https://quinvium.com/downloads/${r.version}/SHA256SUMS.txt`]: b,
  }));
  await assert.rejects(check(line, line + `${sum}  other.zip\n`), /differ/);
  await assert.rejects(check(`\uFEFF${line}`, line), /differ/);
  await assert.rejects(check(line + line, line + line), /Duplicate/);
  const invalid = Buffer.concat([Buffer.from(line), Buffer.from([255])]);
  await assert.rejects(check(invalid, invalid), TypeError);
});

test('new releases need the chain record before the download is opened, older ones do not', async () => {
  assert.equal(releases.needsChainRecord(releases.ONCHAIN_AFTER), false);
  assert.equal(releases.needsChainRecord('2.20.0'), true);
  const version = '2.20.0';
  const r = { version, name: `Quinvium-${version}-macOS-x64.zip`, size: file.length, url: 'https://gh/zip', sums: 'https://gh/sums' };
  const sums = `${sum}  ${r.name}\n`;
  const routes = fake({ 'https://gh/sums': sums, [`https://quinvium.com/downloads/${version}/SHA256SUMS.txt`]: sums, 'https://gh/zip': file.toString() });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));
  await assert.rejects(releases.download(r, dir, routes, () => {}, node({}), []), /No trusted release address/);
  await assert.rejects(releases.download(r, dir, routes, () => {}, node({}), [KEY]), /not confirmed/);
  assert.ok(!fs.existsSync(path.join(dir, r.name)), 'nothing was downloaded');
  await assert.rejects(releases.download(r, dir, routes, () => {}, null, [KEY]), /could not be checked/);
  const hash = ethers.sha256(ethers.toUtf8Bytes(sums));
  const saved = await releases.download(r, dir, routes, () => {}, node({ [hash]: { [KEY.toLowerCase()]: { time: 5 } } }), [KEY]);
  assert.equal(fs.readFileSync(saved, 'utf8'), file.toString());
});

test('the app trusts exactly one release address, written with its checksum', () => {
  assert.deepEqual(releases.RELEASE_NOTARIES, ['0x8a92FCDd65435CCb099e9e85F732BF008cdC78af']);
  for (const a of releases.RELEASE_NOTARIES) assert.equal(ethers.getAddress(a), a);
});

// New versions without remote installs. The app asks GitHub for the latest release, shows what is new and on request
// downloads the build for this computer. The file is opened only when its SHA-256 matches the checksum list on GitHub
// and the same list on quinvium.com, and when the release key recorded the fingerprint of that list on the Quinvium chain
// (Notary system contract). GitHub and quinvium.com hang on one GitHub account; the chain record needs a key that never
// touches GitHub, so a stolen account alone can no longer push a forged installer.
// Nothing is installed by itself; the user runs the installer (the decision of 13 Nov 2026: no remote update key on mainnet).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { isNewer } = require('./updater.cjs');

const REPO = 'Lakylife/quinvium';
const GITHUB = `https://api.github.com/repos/${REPO}/releases/latest`;
const SITE = 'https://quinvium.com/downloads';
const TIMEOUT_MS = 15_000;

// The Notary system contract and its verify(bytes32 hash, address author) -> (bool exists, uint64 time, uint64 revokedAt, string note).
const NOTARY = '0xae00000000000000000000000000000000000001';
const VERIFY = '0xb88fbd2d';
/** Addresses whose Notary record of a release's SHA256SUMS.txt the app trusts (docs/RELEASING.md). */
const RELEASE_NOTARIES = [
  '0x8a92FCDd65435CCb099e9e85F732BF008cdC78af',   // release key since 12 Dec 2026, used for nothing else
];
/** Releases newer than this one must have the chain record; older ones were published before it existed. */
const ONCHAIN_AFTER = '2.19.0';
const MAX_NOTES = 4000;

/** The file name of this computer's build in a release. */
function assetName(version, platform) {
  return platform === 'win32' ? `Quinvium-${version}-Windows-x64.exe` : `Quinvium-${version}-macOS-x64.zip`;
}

/** Checksums from a SHA256SUMS.txt text: file name -> lowercase hex. */
function parseSums(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(\S+)$/.exec(line.trim());
    if (!m) continue;
    if (Object.hasOwn(out, m[2])) throw new Error('Duplicate file in the release checksum list.');
    out[m[2]] = m[1].toLowerCase();
  }
  return out;
}

async function getText(fetchImpl, url, accept = 'text/plain') {
  const r = await fetchImpl(url, { headers: { Accept: accept, 'User-Agent': 'quinvium-app' }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'follow' });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  // The Notary fingerprint covers every byte, including a possible UTF-8 BOM.
  if (accept === 'text/plain') return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await r.arrayBuffer());
  return r.text();
}

/**
 * The newest release when it is newer than `current`, else null.
 * @returns {Promise<null | {version: string, notes: string, url: string, page: string, name: string, size: number}>}
 */
async function latest(current, platform, fetchImpl = fetch) {
  const release = JSON.parse(await getText(fetchImpl, GITHUB, 'application/vnd.github+json'));
  const version = String(release.tag_name ?? '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version) || !isNewer(version, current) || release.draft || release.prerelease) return null;
  const name = assetName(version, platform);
  const asset = (release.assets ?? []).find((a) => a.name === name);
  const sums = (release.assets ?? []).find((a) => a.name === 'SHA256SUMS.txt');
  if (!asset || !sums) return null;
  return {
    version, name, size: asset.size, url: asset.browser_download_url, sums: sums.browser_download_url,
    page: release.html_url, notes: String(release.body ?? '').slice(0, MAX_NOTES),
  };
}

const word = (hex, i) => hex.slice(2 + i * 64, 2 + (i + 1) * 64);

/**
 * The Notary record of a checksum list by one of the release addresses: { author, time } of the first valid one.
 * `call` asks the app's own node (eth_call), so no outside server has a say. A withdrawn record stops the download.
 */
async function chainRecord(sumsText, call, notaries = RELEASE_NOTARIES) {
  const hash = crypto.createHash('sha256').update(Buffer.from(sumsText, 'utf8')).digest('hex');
  let withdrawn = false;
  for (const author of notaries) {
    const data = `${VERIFY}${hash}${author.toLowerCase().replace(/^0x/, '').padStart(64, '0')}`;
    let out;
    try {
      out = String(await call('eth_call', [{ to: NOTARY, data }, 'latest']));
    } catch {
      throw new Error('The app’s Quinvium node is not running, so the release could not be checked on the chain. Start the node and try again.');
    }
    if (!/^0x[0-9a-fA-F]{256,}$/.test(out)) throw new Error('The app’s Quinvium node gave an unexpected answer about the release.');
    const exists = BigInt(`0x${word(out, 0)}`) === 1n;
    const time = Number(BigInt(`0x${word(out, 1)}`));
    const revokedAt = BigInt(`0x${word(out, 2)}`);
    if (exists && revokedAt === 0n) return { author, time, hash: `0x${hash}` };
    if (exists) withdrawn = true;
  }
  if (withdrawn) throw new Error('The release key withdrew this release on the Quinvium chain. Do not install it.');
  throw new Error('This release is not confirmed on the Quinvium chain yet. If your node is still syncing, try again in a few minutes.');
}

/** Whether a release must have the chain record. */
const needsChainRecord = (version) => isNewer(version, ONCHAIN_AFTER);

/**
 * The expected checksum, only when GitHub and quinvium.com agree and, for new releases, the chain record of the
 * GitHub list exists. `call(method, params)` reaches the app's own node.
 */
async function expectedSum(release, fetchImpl = fetch, call = null, notaries = RELEASE_NOTARIES) {
  const [githubText, siteText] = await Promise.all([
    getText(fetchImpl, release.sums),
    getText(fetchImpl, `${SITE}/${release.version}/SHA256SUMS.txt`),
  ]);
  const github = parseSums(githubText);
  const site = parseSums(siteText);
  const a = github[release.name];
  const b = site[release.name];
  if (!a || !b) throw new Error('The checksum of this file is not published in both places.');
  if (githubText !== siteText) throw new Error('The checksum lists on GitHub and quinvium.com differ. The download was not opened.');
  if (needsChainRecord(release.version)) {
    if (!notaries.length) throw new Error('No trusted release address is configured.');
    if (!call) throw new Error('The release could not be checked on the Quinvium chain.');
    await chainRecord(githubText, call, notaries);
  }
  return a;
}

/** Downloads the build into `dir` and checks it. Returns the file path; a file that does not match is deleted. */
async function download(release, dir, fetchImpl = fetch, onProgress = () => {}, call = null, notaries = RELEASE_NOTARIES) {
  const expected = await expectedSum(release, fetchImpl, call, notaries);
  const r = await fetchImpl(release.url, { headers: { 'User-Agent': 'quinvium-app' }, redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, release.name);
  const partial = `${file}.part`;
  const out = fs.createWriteStream(partial);
  const hash = crypto.createHash('sha256');
  let got = 0;
  try {
    for await (const chunk of r.body) {
      hash.update(chunk);
      got += chunk.length;
      if (!out.write(chunk)) await new Promise((ok) => out.once('drain', ok));
      onProgress(got, release.size);
    }
    await new Promise((ok, fail) => out.end((e) => (e ? fail(e) : ok())));
  } catch (e) {
    out.destroy();
    fs.rmSync(partial, { force: true });
    throw e;
  }
  if (hash.digest('hex') !== expected) {
    fs.rmSync(partial, { force: true });
    throw new Error('The downloaded file does not match the published checksum. It was deleted.');
  }
  fs.renameSync(partial, file);
  return file;
}

/**
 * A fetch that tries `primary` first and `secondary` when the first one cannot connect at all (an HTTP error is an answer
 * and is not retried). In the app the primary is Electron's net.fetch: it uses the system proxy and the Windows or macOS
 * certificate store, which Node's own fetch ignores, so an antivirus that inspects HTTPS or a company proxy no longer
 * ends in a bare "fetch failed".
 */
function withFallback(primary, secondary) {
  return async (url, init) => {
    try { return await primary(url, init); } catch (first) {
      if (!secondary) throw first;
      try { return await secondary(url, init); } catch (second) { second.first = first; throw second; }
    }
  };
}

const HINTS = [
  [/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|UNABLE_TO_GET_ISSUER|ERR_CERT/i, 'the secure connection to GitHub was not trusted; an antivirus or firewall that inspects HTTPS may be in the way'],
  [/ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED/i, 'GitHub could not be found; check the internet connection'],
  [/ETIMEDOUT|TimeoutError|ERR_TIMED_OUT|aborted due to timeout/i, 'GitHub did not answer in time'],
  [/ECONNREFUSED|ECONNRESET|ERR_CONNECTION|ERR_PROXY|ERR_INTERNET_DISCONNECTED|ENETUNREACH/i, 'the connection to GitHub was blocked or dropped; check the internet connection, proxy or firewall'],
];

/** The codes and messages of an error, its causes and, after a fallback, the first attempt's error. */
function chain(e) {
  const out = [];
  for (const top of [e, e?.first]) {
    for (let x = top, n = 0; x && n < 4; x = x.cause, n += 1) {
      for (const v of [x.code, ['Error', 'TypeError'].includes(x.name) ? null : x.name, x.message]) if (v != null && !out.includes(String(v))) out.push(String(v));
    }
  }
  return out;
}

/** A readable reason instead of a bare "fetch failed": the code hidden in `cause` and a hint what to check. */
function describe(e) {
  const message = String(e?.message ?? e);
  if (/^HTTP 403 https:\/\/api\.github\.com\//.test(message)) return 'GitHub refused the request for now (rate limit); it is checked again later';
  if (/^HTTP /.test(message)) return message;
  const parts = chain(e);
  const hint = HINTS.find(([re]) => re.test(parts.join(' ')));
  const detail = parts.filter((v) => v !== 'fetch failed').slice(0, 3).join(', ');
  if (!hint) return detail || 'no connection to GitHub';
  return detail ? `${hint[1]} (${detail})` : hint[1];
}

module.exports = { latest, download, expectedSum, chainRecord, needsChainRecord, parseSums, assetName, withFallback, describe, NOTARY, RELEASE_NOTARIES, ONCHAIN_AFTER };

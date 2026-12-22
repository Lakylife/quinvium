// Look-alike sites, look-alike addresses and zero-value transfers that plant them in the history.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { siteTrust, similarAddress, isPoisonRow } = require('../safety.js');

test('the project domain and its subdomains are official, only over https', () => {
  for (const o of ['https://quinvium.com', 'https://www.quinvium.com', 'https://explorer.quinvium.com', 'https://testnet.quinvium.com', 'https://quinscan.org', 'https://www.quinscan.org']) assert.equal(siteTrust(o), 'official', o);
  assert.equal(siteTrust('http://quinvium.com'), 'insecure');
});

test('this computer is local', () => {
  for (const o of ['http://localhost:8545', 'http://127.0.0.1:3000', 'http://[::1]:8080', 'http://app.localhost']) assert.equal(siteTrust(o), 'local', o);
});

test('names made to look like Quinvium are look-alikes', () => {
  for (const o of [
    'https://quinvium.com.claim-airdrop.xyz', 'https://quinvium-airdrop.com', 'https://qu1nvium.com', 'https://quinviurn.com',
    'https://quinvlum.io', 'https://quinvum.com', 'https://quinviium.net', 'https://quintium.org', 'https://wallet-quin-vium.app',
    'https://qu\u0456nvium.com', 'https://xn--qunvium-sog.com',
  ]) assert.equal(siteTrust(o), 'lookalike', o);
});

test('ordinary sites are unknown, plain http on the internet is insecure', () => {
  for (const o of ['https://example.com', 'https://github.com', 'https://quantum.org', 'https://uniswap.org', 'https://quince.shop']) assert.equal(siteTrust(o), 'unknown', o);
  assert.equal(siteTrust('http://example.com'), 'insecure');
  assert.equal(siteTrust('not a url'), 'unknown');
});

const PAID = '0x51EB7Bf2465b0198c7EaA7E6B9eFd21cc95C2730';

test('an address with the same start and end but another middle imitates a known one', () => {
  assert.equal(similarAddress('0x51eb000000000000000000000000000000002730', [PAID]), PAID);
  assert.equal(similarAddress('0x51e0000000000000000000000000000000c2730', [PAID]), null, 'wrong length');
  assert.equal(similarAddress('0x5100000000000000000000000000000000002730', [PAID]), PAID, '2 + 4 characters');
  assert.equal(similarAddress(PAID.toLowerCase(), [PAID]), null, 'the same address is not a look-alike');
  assert.equal(similarAddress('0x1234567890abcdef1234567890abcdef12345678', [PAID]), null);
  assert.equal(similarAddress('0x5100000000000000000000000000000000000030', [PAID]), null, '2 + 2 is chance');
});

test('zero-value token transfers the wallet did not send are poison, real ones are not', () => {
  const zero = { value: '0', decimals: 6, symbol: 'USDT', sign: -1, token: '0xaa' };
  assert.equal(isPoisonRow({ legs: [zero] }), true);
  assert.equal(isPoisonRow({ legs: [{ ...zero, sign: 1 }] }), true);
  assert.equal(isPoisonRow({ legs: [zero], data: '0xa9059cbb' }), false, 'sent from this wallet');
  assert.equal(isPoisonRow({ legs: [zero], local: {} }), false);
  assert.equal(isPoisonRow({ legs: [{ ...zero, value: '5' }] }), false);
  assert.equal(isPoisonRow({ legs: [{ nft: '1', symbol: 'NFT', sign: 1, token: '0xbb' }] }), false);
  assert.equal(isPoisonRow({ legs: [] }), false);
});

test('the P2P page of Quinvium Browser is its own page; no other quinvium: address is trusted, nor a site named like it', () => {
  assert.equal(siteTrust('quinvium://p2p'), 'official');
  assert.equal(siteTrust('quinvium://home'), 'unknown');
  assert.equal(siteTrust('quinvium://quinvium.com'), 'unknown');
  assert.equal(siteTrust('https://p2p'), 'unknown');
});

test('the mobile wallet uses the same rules', async () => {
  const mobile = await import(pathToFileURL(path.join(__dirname, '..', '..', 'mobile', 'src', 'core', 'safety.js')).href);
  for (const o of ['https://quinvium.com', 'https://qu1nvium.com', 'https://example.com', 'http://localhost']) assert.equal(mobile.siteTrust(o), siteTrust(o), o);
  assert.equal(mobile.similarAddress('0x51eb000000000000000000000000000000002730', [PAID]), PAID);
  assert.equal(mobile.isPoisonRow({ legs: [{ value: '0', token: '0xaa', sign: -1 }] }), true);
});

test('the wallet loads the rules everywhere it runs', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
  assert.match(read('extension/background.js'), /importScripts\('ethers\.umd\.min\.js', 'safety\.js'\)/);
  assert.match(read('desktop/src/renderer/index.html'), /wallet\/safety\.js[\s\S]*wallet\/background\.js/);
  assert.match(read('desktop/scripts/prepare.mjs'), /'safety\.js'/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'scripts', 'release.sh'), 'utf8'), / safety\.js /);
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const nav = require('../src/shared/navigation.js');

const { classify, display, pageMayOpen, nameOf, validName, isLocalHost, isOnion, EXPLORER, SEARCH, HOME, TOR_HOME } = nav;
const searchFor = (text) => `${SEARCH}${encodeURIComponent(text)}`;

test('websites: a domain opens over https, a local host over http', () => {
  assert.deepEqual(classify('quinvium.com'), { kind: 'web', url: 'https://quinvium.com/' });
  assert.deepEqual(classify('explorer.quinvium.com/address/0x1'), { kind: 'web', url: 'https://explorer.quinvium.com/address/0x1' });
  assert.deepEqual(classify('  Example.COM/Path?q=1#x  '), { kind: 'web', url: 'https://example.com/Path?q=1#x' });
  assert.deepEqual(classify('localhost:3000'), { kind: 'web', url: 'http://localhost:3000/' });
  assert.deepEqual(classify('127.0.0.1:8545'), { kind: 'web', url: 'http://127.0.0.1:8545/' });
  assert.deepEqual(classify('192.168.1.10/admin'), { kind: 'web', url: 'http://192.168.1.10/admin' });
  assert.deepEqual(classify('[::1]:8080'), { kind: 'web', url: 'http://[::1]:8080/' });
  assert.deepEqual(classify('8.8.8.8'), { kind: 'web', url: 'https://8.8.8.8/' });
  assert.deepEqual(classify('http://example.com'), { kind: 'web', url: 'http://example.com/' });
  assert.deepEqual(classify('HTTPS://example.com/a'), { kind: 'web', url: 'https://example.com/a' });
});

test('international domain names are converted to their ASCII form', () => {
  assert.deepEqual(classify('příklad.cz'), { kind: 'web', url: 'https://xn--pklad-zsa96e.cz/' });
  assert.deepEqual(classify('xn--pklad-zsa96e.cz'), { kind: 'web', url: 'https://xn--pklad-zsa96e.cz/' });
});

test('everything else is a web search', () => {
  for (const text of ['quinvium', 'how to mine qu', 'a.b', '999.1.1.1', 'foo:bar', 'user@example.com', 'C:\\Windows']) {
    assert.deepEqual(classify(text), { kind: 'search', url: searchFor(text) }, text);
  }
  // A word that only looks like a domain is tried as a website first; the browser searches when no such site exists.
  assert.deepEqual(classify('node.js'), { kind: 'web', url: 'https://node.js/' });
  assert.equal(classify(''), null);
  assert.equal(classify('   '), null);
  assert.equal(classify(null), null);
});

test('dangerous schemes typed by hand are searched for, never opened', () => {
  for (const text of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,<b>x</b>', 'chrome://settings', 'about:config', 'view-source:https://a.com', 'ftp://example.com']) {
    const r = classify(text);
    assert.equal(r.kind, 'search', text);
    assert.equal(r.url, searchFor(text));
  }
  assert.equal(classify('http://').kind, 'search');
});

test('addresses, transactions and blocks open in the Explorer', () => {
  const address = '0x51EB7Bf2465b0198c7EaA7E6B9eFd21cc95C2730';
  assert.deepEqual(classify(address), { kind: 'address', url: `${EXPLORER}/address/${address}` });
  const tx = `0x${'Ab'.repeat(32)}`;
  assert.deepEqual(classify(tx), { kind: 'tx', url: `${EXPLORER}/tx/${tx.toLowerCase()}` });
  assert.deepEqual(classify('#113074'), { kind: 'block', url: `${EXPLORER}/block/113074` });
  assert.deepEqual(classify('#007'), { kind: 'block', url: `${EXPLORER}/block/7` });
  // A bare number is a search in the address bar and a block in the home page search.
  assert.equal(classify('113074').kind, 'search');
  assert.deepEqual(classify('113074', { numbersAreBlocks: true }), { kind: 'block', url: `${EXPLORER}/block/113074` });
  assert.equal(classify('0x1234').kind, 'search');
});

test('.qu names open the name page', () => {
  assert.deepEqual(classify('jan.qu'), { kind: 'name', name: 'jan', url: 'quinvium://name/jan.qu' });
  assert.deepEqual(classify('JAN.QU'), { kind: 'name', name: 'jan', url: 'quinvium://name/jan.qu' });
  assert.deepEqual(classify('my-pool.qu/'), { kind: 'name', name: 'my-pool', url: 'quinvium://name/my-pool.qu' });
  assert.deepEqual(classify('jan.qu.'), { kind: 'name', name: 'jan', url: 'quinvium://name/jan.qu' });
  // The name page itself says when a name is not valid.
  assert.deepEqual(classify('-x.qu'), { kind: 'name', name: '-x', url: 'quinvium://name/-x.qu' });
  assert.equal(classify('a.b.qu').kind, 'web');
  assert.equal(nameOf('jan.qu'), 'jan');
  assert.equal(nameOf('jan.quinvium'), null);
  assert.equal(nameOf(undefined), null);
});

test('valid names follow the AetherNames contract', () => {
  for (const ok of ['jan', 'abc', '0x1', 'my-pool', 'a'.repeat(32), '123']) assert.ok(validName(ok), ok);
  for (const bad of ['ab', 'a'.repeat(33), '-ab', 'ab-', 'Jan', 'j_n', 'jan.qu', '', 'ján', null]) assert.ok(!validName(bad), String(bad));
});

test('the browser\'s own pages: only known ones, anything else is the home page', () => {
  assert.deepEqual(classify('quinvium://home'), { kind: 'internal', url: HOME });
  assert.deepEqual(classify('quinvium://name/Jan.qu'), { kind: 'name', name: 'jan', url: 'quinvium://name/jan.qu' });
  assert.deepEqual(classify('quinvium://send/0x51EB7Bf2465b0198c7EaA7E6B9eFd21cc95C2730'), { kind: 'internal', url: HOME });
  assert.deepEqual(classify('quinvium://error/?url=x'), { kind: 'internal', url: HOME });
  assert.deepEqual(classify('quinvium:'), { kind: 'internal', url: HOME });
  for (const page of ['history', 'bookmarks', 'settings']) assert.deepEqual(classify(`quinvium://${page}`), { kind: 'internal', url: `quinvium://${page}/` });
  assert.deepEqual(classify('quinvium://tor'), { kind: 'internal', url: TOR_HOME });
  // Only a short word after # is kept (the settings section or the history's clear panel).
  assert.deepEqual(classify('quinvium://history/#clear'), { kind: 'internal', url: 'quinvium://history/#clear' });
  assert.deepEqual(classify('quinvium://settings/#a"b'), { kind: 'internal', url: 'quinvium://settings/' });
  assert.deepEqual(classify('quinvium://nothing/'), { kind: 'internal', url: HOME });
});

test('onion services open over http and are recognised as Tor addresses', () => {
  const ddg = 'duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion';
  assert.deepEqual(classify(ddg), { kind: 'web', url: `http://${ddg}/` });
  assert.deepEqual(classify(`${ddg}/html?q=x`), { kind: 'web', url: `http://${ddg}/html?q=x` });
  assert.deepEqual(classify(`https://${ddg}`), { kind: 'web', url: `https://${ddg}/` });
  assert.ok(isOnion(`http://${ddg}/`));
  assert.ok(isOnion('https://sub.example.onion/x'));
  assert.ok(!isOnion('https://onion.example/'));
  assert.ok(!isOnion('https://example.com/?u=x.onion'));
  assert.ok(!isOnion('quinvium://name/onion.qu'));
  assert.ok(!isOnion('not a url'));
  assert.deepEqual(display(`http://${ddg}/`), { kind: 'onion', host: ddg, full: `http://${ddg}/`, short: ddg });
});

test('local hosts', () => {
  for (const h of ['localhost', 'app.localhost', '127.0.0.1', '[::1]', '10.0.0.5', '192.168.1.1', '172.16.0.1', '172.31.255.255']) assert.ok(isLocalHost(h), h);
  for (const h of ['example.com', '8.8.8.8', '172.32.0.1', '11.0.0.1', 'localhost.example.com']) assert.ok(!isLocalHost(h), h);
});

test('the address bar shows a short address and the kind of connection', () => {
  assert.deepEqual(display('https://quinvium.com/'), { kind: 'secure', host: 'quinvium.com', full: 'https://quinvium.com/', short: 'quinvium.com' });
  assert.deepEqual(display('https://explorer.quinvium.com/block/5?x=1#a'), {
    kind: 'secure', host: 'explorer.quinvium.com', full: 'https://explorer.quinvium.com/block/5?x=1#a', short: 'explorer.quinvium.com/block/5?x=1#a',
  });
  assert.equal(display('http://example.com/').kind, 'insecure');
  assert.equal(display('http://localhost:3000/').kind, 'local');
  assert.equal(display('http://192.168.1.10/').kind, 'local');
  assert.deepEqual(display('quinvium://home/'), { kind: 'home', full: '', short: '' });
  assert.deepEqual(display('quinvium://name/jan.qu'), { kind: 'name', name: 'jan', full: 'jan.qu', short: 'jan.qu' });
  assert.deepEqual(display('quinvium://tor/'), { kind: 'tor', full: '', short: '' });
  assert.deepEqual(display('quinvium://history/#clear'), { kind: 'page', page: 'history', full: 'quinvium://history', short: 'quinvium://history' });
  assert.equal(display('quinvium://settings/').kind, 'page');
  const failed = display(`quinvium://error/?url=${encodeURIComponent('https://down.example/')}&code=-105`);
  assert.equal(failed.kind, 'error');
  assert.equal(failed.short, 'down.example');
  assert.equal(display('about:blank').kind, 'other');
  assert.equal(display('').kind, 'other');
});

test('a page may open websites, but not the browser\'s pages or other schemes', () => {
  const site = 'https://site.example/';
  assert.ok(pageMayOpen('https://other.example/', site));
  assert.ok(pageMayOpen('http://other.example/', site));
  assert.ok(pageMayOpen('about:blank', site));
  for (const bad of ['quinvium://home/', 'quinvium://history/', 'quinvium://settings/#connection', 'quinvium://bookmarks/', 'quinvium://tor/', 'quinvium://name/jan.qu', 'quinvium://send/0x51EB7Bf2465b0198c7EaA7E6B9eFd21cc95C2730', 'file:///etc/passwd', 'javascript:alert(1)', 'chrome://settings', 'mailto:a@b.c', 'data:text/html,x', 'blob:https://evil.example/123', 'not a url']) {
    assert.ok(!pageMayOpen(bad, site), bad);
  }
  // A page may show its own blob in the tab, as a downloaded or generated file.
  assert.ok(pageMayOpen('blob:https://site.example/0f0e', site));
});

test('frames inside a page may hold data: and blob: documents but never the browser\'s pages', () => {
  const site = 'https://site.example/';
  const frame = { mainFrame: false };
  assert.ok(pageMayOpen('data:text/html,x', site, frame));
  assert.ok(pageMayOpen('blob:https://other.example/1', site, frame));
  assert.ok(pageMayOpen('about:srcdoc', site, frame));
  assert.ok(!pageMayOpen('quinvium://home/', 'quinvium://home/', frame));
  assert.ok(!pageMayOpen('file:///etc/passwd', site, frame));
});

test('the browser\'s pages link to each other', () => {
  assert.ok(pageMayOpen('quinvium://name/jan.qu', 'quinvium://home/'));
  assert.ok(pageMayOpen('quinvium://home/', 'quinvium://name/jan.qu'));
  assert.ok(pageMayOpen('https://explorer.quinvium.com/', 'quinvium://home/'));
  assert.ok(pageMayOpen('quinvium://history/#clear', 'quinvium://settings/'));
  assert.ok(pageMayOpen('quinvium://settings/#connection', 'quinvium://error/?url=x'));
  assert.ok(pageMayOpen('https://check.torproject.org/', 'quinvium://tor/'));
  // quinvium://send is not a page: the browser handles it (the wallet's send screen)
  assert.ok(!pageMayOpen('quinvium://send/0x51EB7Bf2465b0198c7EaA7E6B9eFd21cc95C2730', 'quinvium://name/jan.qu'));
});

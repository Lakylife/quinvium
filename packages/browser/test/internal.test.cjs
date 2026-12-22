'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createInternal, CSP, P2P_CSP } = require('../src/internal.cjs');

const SRC = path.join(__dirname, '..', 'src');
const fonts = fs.mkdtempSync(path.join(os.tmpdir(), 'qb-fonts-'));
fs.writeFileSync(path.join(fonts, 'fonts.css'), '@font-face{}');
fs.writeFileSync(path.join(fonts, 'Sora.woff2'), 'woff2');
test.after(() => fs.rmSync(fonts, { recursive: true, force: true }));

function setup(chain = {}) {
  const asked = [];
  const internal = createInternal({
    dirs: { pages: path.join(SRC, 'pages'), shared: path.join(SRC, 'shared'), fonts, p2p: path.join(SRC, '..', '..', 'explorer', 'public') },
    chain: {
      home: async () => { asked.push('home'); return chain.home ? chain.home() : { head: 5, blocks: [] }; },
      name: async (n) => { asked.push(`name:${n}`); return chain.name ? chain.name(n) : { name: n, valid: true }; },
    },
    version: '0.1.0',
  });
  const get = (url) => internal.handle({ url, method: 'GET' });
  return { get, asked };
}

test('pages: home, a name and the error page, each with a strict policy', async () => {
  const { get } = setup();
  const home = await get('quinvium://home/');
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(home.headers.get('content-security-policy'), CSP);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(home.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await home.text(), /<script src="\/assets\/home.js"><\/script>/);
  assert.match(await (await get('quinvium://name/jan.qu')).text(), /assets\/name.js/);
  assert.match(await (await get('quinvium://error/?url=https%3A%2F%2Fa.b&code=-105')).text(), /assets\/error.js/);
  for (const page of ['history', 'bookmarks', 'settings', 'tor']) {
    const r = await get(`quinvium://${page}/`);
    assert.equal(r.headers.get('content-security-policy'), CSP, page);
    assert.match(await r.text(), new RegExp(`<script src="/assets/${page}.js"></script>`), page);
  }
  // An unknown page shows the home page.
  assert.match(await (await get('quinvium://nothing/')).text(), /assets\/home.js/);
});

test('the policy allows only the page\'s own scripts, styles and data', () => {
  for (const part of ["default-src 'none'", "script-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'"]) {
    assert.ok(CSP.includes(part), part);
  }
  assert.ok(!CSP.includes('unsafe'));
});

test('files: assets, shared scripts and fonts with their types', async () => {
  const { get } = setup();
  const js = await get('quinvium://home/assets/home.js');
  assert.equal(js.status, 200);
  assert.equal(js.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal((await get('quinvium://name/shared/navigation.js')).status, 200);
  assert.equal((await get('quinvium://home/assets/pages.css')).headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal((await get('quinvium://home/assets/q.svg')).headers.get('content-type'), 'image/svg+xml');
  assert.equal((await get('quinvium://home/fonts/Sora.woff2')).headers.get('content-type'), 'font/woff2');
  assert.equal((await get('quinvium://home/assets/missing.js')).status, 404);
});

test('nothing outside the page folders can be read', async () => {
  const { get } = setup();
  for (const url of [
    'quinvium://home/assets/..%2F..%2Fmain.cjs',
    'quinvium://home/assets/%2E%2E%2F..%2Fmain.cjs',
    'quinvium://home/shared/..%2Fmain.cjs',
    'quinvium://home/fonts/..%2F..%2F..%2Fpackage.json',
    'quinvium://home/assets/..%5C..%5Cmain.cjs',
    'quinvium://home/assets/',
    'quinvium://home/assets/%E0%A4%A',
  ]) {
    const r = await get(url);
    assert.ok(r.status === 404 || /<!doctype html>/i.test(await r.text()), url);
    if (r.status === 200) assert.equal(r.headers.get('content-type'), 'text/html; charset=utf-8', url);
  }
  // Only known file types are served, even inside the folders.
  fs.writeFileSync(path.join(fonts, 'secret.txt'), 'x');
  assert.equal((await get('quinvium://home/fonts/secret.txt')).status, 404);
});

test('P2P: the Explorer\'s page with the browser\'s own settings and a policy of its own', async () => {
  const { get, asked } = setup();
  for (const url of ['quinvium://p2p/', 'quinvium://p2p/p2p?trade=3', 'quinvium://p2p/data.json/x']) {
    const page = await get(url);
    assert.equal(page.headers.get('content-security-policy'), P2P_CSP, url);
    assert.match(await page.text(), /<script src="\/app\.js/, url);
  }
  const config = await (await get('quinvium://p2p/config.js?v=1')).text();
  assert.match(config, /p2pMarket: true/);
  assert.match(config, /page: 'p2p'/);
  assert.equal((await get('quinvium://p2p/app.js?v=1')).headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal((await get('quinvium://p2p/..%2F..%2Fbrowser%2Fpackage.json')).status, 404);
  assert.equal((await get('quinvium://p2p/missing.js')).status, 404);
  assert.deepEqual(asked, []);
  // Scripts only from the browser, no frames; only this page connects to nodes, the others stay closed.
  assert.match(P2P_CSP, /script-src 'self';/);
  assert.match(P2P_CSP, /frame-ancestors 'none'/);
  assert.ok(!/script-src[^;]*unsafe/.test(P2P_CSP));
  // The same network as the public Explorer.
  const genesis = /genesis: '(0x[0-9a-f]{64})'/.exec(config)[1];
  assert.ok(fs.readFileSync(path.join(SRC, '..', '..', 'explorer', 'public', 'config.js'), 'utf8').includes(`chainId: 52401, genesis: '${genesis}'`));
});

test('data: the home page\'s blocks and a name, as JSON', async () => {
  const { get, asked } = setup({ home: () => ({ head: 9, blocks: [{ number: 9 }] }), name: (n) => ({ name: n, valid: true, registered: false }) });
  const home = await get('quinvium://home/data.json');
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(home.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await home.json(), { head: 9, blocks: [{ number: 9 }], version: '0.1.0' });
  const name = await get('quinvium://name/Jan.qu.json');
  assert.deepEqual(await name.json(), { name: 'Jan', valid: true, registered: false });
  assert.deepEqual(asked, ['home', 'name:Jan']);
  // Data only for its own page.
  assert.match(await (await get('quinvium://error/data.json')).text(), /<!doctype html>/i);
});

test('a node that does not answer gives an error the page can show, without the details from inside the browser', async () => {
  const { get } = setup({ home: () => { throw new Error('connect ECONNREFUSED 127.0.0.1:8545'); } });
  const r = await get('quinvium://home/data.json');
  assert.equal(r.status, 502);
  assert.deepEqual(await r.json(), { error: 'unavailable' });
});

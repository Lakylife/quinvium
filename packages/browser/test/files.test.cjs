'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const EXTENSION = path.join(ROOT, '..', 'extension');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const HTML = ['ui/index.html', 'wallet/index.html', 'pages/home.html', 'pages/name.html', 'pages/error.html'];

test('no inline scripts, event handlers or inline styles in the browser\'s pages', () => {
  for (const file of HTML) {
    const html = read(SRC, file);
    assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/i.test(html), `${file}: inline script`);
    assert.ok(!/\son[a-z]+\s*=/i.test(html), `${file}: event handler attribute`);
    assert.ok(!/\sstyle\s*=/i.test(html), `${file}: style attribute`);
    assert.ok(!/javascript:/i.test(html), `${file}: javascript: link`);
  }
});

test('the window and the wallet pane carry their own policy; built-in pages get it from the browser', () => {
  for (const file of ['ui/index.html', 'wallet/index.html']) {
    const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(read(SRC, file))?.[1];
    assert.ok(csp, file);
    assert.ok(csp.includes("default-src 'none'") && csp.includes("script-src 'self'"), file);
    assert.ok(!/script-src[^;]*unsafe/.test(csp), file);
  }
  // The window itself never connects anywhere.
  assert.ok(!/connect-src/.test(read(SRC, 'ui/index.html')));
});

test('every file the pages load exists', async () => {
  const { WALLET_FILES } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'prepare.mjs')).href);
  const vendorWallet = new Set(WALLET_FILES);
  const desktopFonts = path.join(ROOT, '..', 'desktop', 'src', 'renderer', 'fonts');
  for (const file of HTML) {
    const html = read(SRC, file);
    for (const [, ref] of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      if (/^https?:\/\//.test(ref)) continue;
      let ok;
      if (ref.startsWith('/')) {
        // Built-in pages: /assets, /shared and /fonts as served by internal.cjs
        const [, dir, rest] = /^\/(assets|shared|fonts)\/(.+)$/.exec(ref) ?? [];
        if (dir === 'assets') ok = fs.existsSync(path.join(SRC, 'pages', 'assets', rest));
        else if (dir === 'shared') ok = fs.existsSync(path.join(SRC, 'shared', rest));
        else if (dir === 'fonts') ok = fs.existsSync(path.join(desktopFonts, rest));
      } else if (ref.startsWith('../vendor/wallet/')) {
        ok = vendorWallet.has(ref.slice('../vendor/wallet/'.length));
      } else if (ref.startsWith('../vendor/fonts/')) {
        ok = fs.existsSync(path.join(desktopFonts, ref.slice('../vendor/fonts/'.length)));
      } else {
        ok = fs.existsSync(path.join(SRC, path.dirname(file), ref));
      }
      assert.ok(ok, `${file} loads ${ref}, which does not exist`);
    }
  }
  for (const f of vendorWallet) assert.ok(fs.existsSync(path.join(EXTENSION, f)), `extension/${f}`);
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'desktop', 'assets', 'icon.png')));
});

test('every view of the browser is sandboxed and isolated from Node', () => {
  const main = read(SRC, 'main.cjs');
  const prefs = [...main.matchAll(/webPreferences:\s*\{([^}]*)\}/g)].map((m) => m[1]);
  assert.equal(prefs.length, 3, 'the window, a tab and the wallet pane');
  for (const p of prefs) {
    assert.match(p, /contextIsolation: true/);
    assert.match(p, /sandbox: true/);
    assert.match(p, /nodeIntegration: false/);
    assert.ok(!/webSecurity: false|allowRunningInsecureContent|nodeIntegrationInSubFrames|webviewTag: true/.test(p));
  }
  assert.match(main, /app\.enableSandbox\(\)/);
  // Websites and the wallet have separate storage.
  assert.match(main, /const WEB = 'persist:web'/);
  assert.match(main, /const WALLET = 'persist:wallet'/);
});

test('the wallet layer gives the shared wallet every Chrome API it uses', () => {
  const used = new Set();
  for (const f of ['background.js', 'popup.js']) {
    for (const [api] of read(EXTENSION, f).matchAll(/chrome(?:\.[a-zA-Z]+)+/g)) used.add(api);
  }
  const noop = () => {};
  const host = { load: async () => ({}), save: async () => true, ready: noop, answer: noop, show: noop, done: noop, status: noop, openTab: noop, onRequest: noop, onPanel: noop, onSend: noop };
  const context = { browserWallet: host, addEventListener: noop, setTimeout, clearTimeout, setInterval: noop, Promise };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read(SRC, 'wallet', 'shim.js'), context);
  for (const api of used) {
    const value = api.split('.').slice(1).reduce((o, k) => o?.[k], context.chrome);
    if (/\.lastError(\.|$)/.test(api)) continue;   // set only when a call fails
    assert.notEqual(value, undefined, `${api} is missing in src/wallet/shim.js`);
  }
  assert.equal(typeof context.importScripts, 'function');
  assert.equal(typeof context.openAppTab, 'function');
});

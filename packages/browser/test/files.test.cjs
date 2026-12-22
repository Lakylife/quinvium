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
const HTML = ['ui/index.html', 'wallet/index.html', ...['home', 'name', 'error', 'history', 'bookmarks', 'settings', 'tor'].map((p) => `pages/${p}.html`)];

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
  // The window itself never connects anywhere, and shows website icons only as data: images from the browser.
  const ui = read(SRC, 'ui/index.html');
  assert.ok(!/connect-src/.test(ui));
  assert.match(ui, /img-src 'self' data:;/);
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
      // Links between the browser's own pages: only to pages that exist.
      if (ref.startsWith('quinvium://')) {
        const { INTERNAL } = require('../src/shared/navigation.js');
        assert.ok(INTERNAL.includes(new URL(ref).host), `${file} links to ${ref}, which is not a page`);
        continue;
      }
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
  // The browser's own icon, not the Quinvium app's.
  for (const f of ['src/assets/icon.png', 'build/icon.png', 'build/icon.icns', 'build/icon.ico', 'build/icon.svg']) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  assert.notDeepEqual(fs.readFileSync(path.join(ROOT, 'build', 'icon.png')), fs.readFileSync(path.join(ROOT, '..', 'desktop', 'assets', 'icon.png')));
});

/** The body of every `webPreferences: { … }` in a file, braces counted. */
function preferenceBlocks(source) {
  const out = [];
  for (const m of source.matchAll(/webPreferences:\s*\{/g)) {
    let depth = 1;
    let i = m.index + m[0].length;
    for (; i < source.length && depth; i += 1) depth += source[i] === '{' ? 1 : source[i] === '}' ? -1 : 0;
    out.push(source.slice(m.index + m[0].length, i - 1));
  }
  return out;
}

test('every view of the browser is sandboxed and isolated from Node', () => {
  const main = read(SRC, 'main.cjs');
  const prefs = preferenceBlocks(main);
  assert.equal(prefs.length, 3, 'a window, a tab and the wallet pane');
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
  // Private and Tor windows keep their storage in memory only (no persist: prefix), a new one after each last window.
  assert.match(main, /kind === 'private' \? `private-\$\{privateGen\}` : `tor-\$\{torGen\}`/);
  // Every tab tells its preload what kind of window it is in; the provider is installed only in normal windows.
  const tab = prefs.find((p) => /preload-page\.cjs/.test(p));
  assert.match(tab, /additionalArguments: \[`--quinvium-window=\$\{w\.kind\}`\]/);
  assert.match(tab, /session: w\.ses/);
  const preload = read(SRC, 'preload-page.cjs');
  assert.match(preload, /if \(\(web \|\| p2p\) && KIND === 'normal'\) \{\s*contextBridge\.executeInMainWorld\(\{\s*func: install/);
  assert.match(preload, /\|\| 'unknown'/);
});

test('nothing leaves a window before its route (Tor or a proxy) is in effect, and nothing goes around it', () => {
  const main = read(SRC, 'main.cjs');
  // Electron's setProxy resolves before the route is used: the session must answer with the new route first.
  assert.match(main, /await ses\.setProxy\(config\);\s*for \(const until = [^;]+; \(await ses\.resolveProxy\(ROUTE_PROBE\)\)\.trim\(\) !== want;\)/);
  // Websites are loaded only by load(), which waits for the route; other loads are the browser's own pages.
  const loads = [...main.matchAll(/\.loadURL\(([^)]*)\)/g)].map((m) => m[1]);
  assert.deepEqual(loads.filter((a) => !a.startsWith('`quinvium://')), ['url'], 'only load() loads an address');
  assert.match(main, /function load\(tab, url\) \{[\s\S]*?routed\(tab\.w\.ses\)\)\.then\(\s*\(\) => \(wc\.isDestroyed\(\) \? null : wc\.loadURL\(url\)\)/);
  // The main process fetches for a session (chain data, updates, site icons, the Tor check) only on its route.
  const fetches = [...main.matchAll(/ses\.fetch\(/g)].length;
  assert.equal(fetches, 4);
  assert.equal((main.match(/routed\(ses\)\.then\(\(\) => ses\.fetch\(url, init\)\)/g) ?? []).length, 2, 'chain data and updates');
  // Updates go along the normal windows' route, which is set up even when no normal window is open.
  assert.match(main, /function updateTools\(\) \{\s*const \{ ses \} = sessionFor\('normal'\);/);
  assert.equal((main.match(/await routed\(tab\.w\.ses\);\s*const res = await tab\.w\.ses\.fetch\(/g) ?? []).length, 2);
  // The wallet starts only on its route.
  assert.match(main, /routed\(ses\)\.then\(\s*\(\) => wc\.loadFile\(path\.join\(__dirname, 'wallet', 'index\.html'\)\)/);
  // No DNS lookups of names a page only links to, and no dictionary downloads from Google in any session.
  assert.match(main, /app\.commandLine\.appendSwitch\('blink-settings', 'dnsPrefetchingEnabled=false'\)/);
  assert.match(main, /app\.on\('session-created', \(ses\) => \{\s*try \{ ses\.setSpellCheckerLanguages\(\[\]\);/);
  // WebRTC in Tor windows and behind a proxy only through the proxy.
  assert.match(main, /setWebRTCIPHandlingPolicy\(proxied \? 'disable_non_proxied_udp' : 'default'\)/);
});

test('the P2P page: every file it loads is copied, only it trades, and its secrets survive clearing data', async () => {
  const { P2P_FILES } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'prepare.mjs')).href);
  const explorer = path.join(ROOT, '..', 'explorer', 'public');
  const html = read(explorer, 'index.html');
  const refs = [...html.matchAll(/<(?:script|link)[^>]*\s(?:src|href)="\/([^"?]+)/g)].map((m) => m[1]).filter((f) => !f.startsWith('fonts/'));
  assert.ok(refs.includes('app.js') && refs.includes('p2p-alerts.js'));
  for (const f of new Set(refs)) assert.ok(f === 'config.js' || P2P_FILES.includes(f), `${f} is not copied for quinvium://p2p`);
  for (const f of P2P_FILES) assert.ok(fs.existsSync(path.join(explorer, f)), f);
  const preload = read(SRC, 'preload-page.cjs');
  assert.match(preload, /const p2p = location\.protocol === 'quinvium:' && location\.host === 'p2p';/);
  assert.match(preload, /if \(location\.protocol === 'quinvium:' && !p2p\) \{/);
  const main = read(SRC, 'main.cjs');
  assert.match(main, /if \(isP2P\(url\)\) return P2P_ORIGIN;/);
  assert.match(main, /web\.clearData\(\{[^}]*excludeOrigins: \[P2P_ORIGIN\] \}\)/);
  assert.ok(!/web\.clearStorageData\(\)/.test(main));
});

test('built-in pages reach the browser only through handlers that check the calling page', () => {
  const main = read(SRC, 'main.cjs');
  const channels = [...read(SRC, 'preload-page.cjs').matchAll(/call\('(page:[a-z:-]+)'/g)].map((m) => m[1]);
  assert.ok(channels.length >= 12);
  for (const channel of channels) assert.match(main, new RegExp(`onPage\\('${channel}'`), channel);
  // No other handler takes page: messages, and the check uses the frame that sent the message.
  assert.equal((main.match(/ipcMain\.handle\('page:/g) ?? []).length, 0);
  assert.match(main, /function mainFrameTab\(e\)[\s\S]*?e\.senderFrame/);
  assert.match(main, /u\.protocol !== 'quinvium:'/);
  // History and bookmarks are never served as files or JSON by the quinvium: scheme.
  assert.ok(!/history|bookmarks|settings\.json/.test(read(SRC, 'internal.cjs').split('const PAGES')[0].split('\n').filter((l) => !l.startsWith('//')).join('\n')));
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

test('the wallet pane loads every script the wallet core imports, before the core', async () => {
  // The extension's core (background.js) loads its helpers with importScripts, which the pane does not have: the pane
  // must load them itself, or the core breaks (as safety.js would, with every approval).
  const { WALLET_FILES } = await import(pathToFileURL(path.join(ROOT, 'scripts', 'prepare.mjs')).href);
  const core = fs.readFileSync(path.join(ROOT, '..', 'extension', 'background.js'), 'utf8');
  const imported = [...(/importScripts\(([^)]*)\)/.exec(core)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(imported.includes('ethers.umd.min.js'));
  const scripts = [...read(SRC, 'wallet/index.html').matchAll(/<script src="\.\.\/vendor\/wallet\/([^"]+)"/g)].map((m) => m[1]);
  for (const f of imported) {
    assert.ok(WALLET_FILES.includes(f), `${f} is not copied into the browser`);
    assert.ok(scripts.includes(f) && scripts.indexOf(f) < scripts.indexOf('background.js'), `the wallet pane does not load ${f} before the core`);
  }
});

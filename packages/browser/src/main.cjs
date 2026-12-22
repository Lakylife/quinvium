// Quinvium Browser: the main process. Every website runs sandboxed in its own view. The wallet runs in a separate view
// that websites cannot reach: a page only sends requests, the browser decides which site a request comes from, and the
// user approves everything sensitive in the wallet pane, which the page cannot draw over.
// Windows are normal, private (nothing is kept after the last private window closes) or Tor (private, and every
// request goes through Tor). Private and Tor windows have no wallet and record no history.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFile, spawn } = require('node:child_process');
const {
  app, BrowserWindow, Menu, WebContentsView, clipboard, dialog, ipcMain, nativeImage, nativeTheme, net, protocol, safeStorage, session, shell,
} = require('electron');
const { EXPLORER, HOME, TOR_HOME, classify, display, pageMayOpen, SEARCH, isOnion } = require('./shared/navigation.js');
const { sniff } = require('./icons.cjs');
const i18n = require('./shared/i18n.js');
const { createRpc, isLocal } = require('./rpc.cjs');
const { createChain } = require('./chain.cjs');
const { createInternal } = require('./internal.cjs');
const { createProfile } = require('./profile.cjs');
const { normalizeProxy, proxyConfig } = require('./proxy.cjs');
const { createTor } = require('./tor.cjs');
const updater = require('./updater.cjs');

const t = (key, vars) => i18n.t(key, vars);
const isMac = process.platform === 'darwin';
const VENDOR = path.join(__dirname, 'vendor');
const ICON = path.join(__dirname, 'assets', 'icon.png');
const TOP = 88;                 // the tab strip and the toolbar, see ui/ui.css
const BAR = 32;                 // the bookmarks bar under the toolbar
const WALLET_WIDTH = 380;
const WEB = 'persist:web';      // websites in normal windows
const WALLET = 'persist:wallet';
const SOURCE = 'https://github.com/Lakylife/quinvium/tree/main/packages/browser';
const TOR_DOWNLOAD = 'https://www.torproject.org/download/';

protocol.registerSchemesAsPrivileged([{ scheme: 'quinvium', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.enableSandbox();
// Chromium looks up the names in <link rel=dns-prefetch> itself, outside any proxy: in a Tor window that would tell
// the DNS server which sites a page links to. Turned off for every window (tested with a network log).
app.commandLine.appendSwitch('blink-settings', 'dnsPrefetchingEnabled=false');
// On Windows and Linux every new session downloads spell-check dictionaries from Google, even with spell checking
// off, so each private or Tor window would make a request of its own. No session downloads them.
app.on('session-created', (ses) => {
  try { ses.setSpellCheckerLanguages([]); } catch { /* macOS uses its own spell checker and downloads nothing */ }
  try { ses.setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/'); } catch { /* the same */ }
  ses.setSpellCheckerEnabled(false);
});
// Websites see an ordinary Chromium browser: the Electron and app tokens make some sites refuse to work.
app.userAgentFallback = app.userAgentFallback
  .replace(/\(KHTML, like Gecko\) .*?Chrome\//, '(KHTML, like Gecko) Chrome/')
  .replace(/ Electron\/\S+/, '');

let profile = null;             // settings, history and bookmarks, once the app is ready
let tor = null;
let ethers = null;
const windows = new Map();      // id -> { id, kind, win, partition, ses, order, activeId }
const tabs = new Map();         // id -> { id, w, view, title, favicon, loading, fullscreen, typed, visit }
let nextWindowId = 1;
let nextTabId = 1;
let privateGen = 1;             // a new in-memory session after the last private window closed
let torGen = 1;
let lastFocused = null;
const prepared = new Set();     // partitions whose session is set up
let torCheck = null;            // what check.torproject.org says about the Tor windows' connection

let walletView = null;
let walletReady = null;         // resolves when the wallet pane listens for requests
let walletHost = null;          // the window that shows the pane: one normal window at a time
let walletOpen = false;
let walletForApproval = false;  // opened only for an approval, so it closes again afterwards
let walletStatus = {};

// ---- sessions --------------------------------------------------------------------------------------------
const partitionOf = (kind) => (kind === 'normal' ? WEB : kind === 'private' ? `private-${privateGen}` : `tor-${torGen}`);
const homeOf = (kind) => (kind === 'tor' ? TOR_HOME : HOME);
const settings = () => profile.settings.get();
const proxyMode = () => settings().proxy.mode;
/** Can a window of this kind open .onion addresses: Tor windows, and the others when all browsing goes through Tor. */
const torCapable = (w) => w.kind === 'tor' || proxyMode() === 'tor';
const torPort = () => (tor?.status().state === 'ready' ? tor.status().port : null);

/** Permissions are refused unless listed: no camera, microphone, location, notifications or devices in this prototype. */
function harden(ses, allowed) {
  ses.setSpellCheckerEnabled(false);   // it would download dictionaries from Google's servers
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.includes(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => allowed.includes(permission));
  ses.setDevicePermissionHandler(() => false);
}

// ---- the route of each session: directly, through Tor or through a VPN provider's proxy ---------------------
// Electron's setProxy resolves before the network service uses the new route, and requests made in between still
// went the old way (for a new private or Tor window: directly, which showed the computer's own address; seen in 2 of
// 6 test runs). So nothing is loaded in a session until the session itself answers with its new route.
const ROUTE_PROBE = 'http://route-check.invalid/';
const routes = new Map();       // session -> promise: its route is in effect (rejected: it could not be set)
const configs = new Map();      // session -> the proxy configuration last given to it

/** What Chromium answers for an address once a configuration is in effect: DIRECT, SOCKS5 h:p, PROXY h:p, HTTPS h:p. */
function routeOf(config) {
  if (config.mode !== 'fixed_servers') return 'DIRECT';
  const m = /^(socks5|http|https):\/\/(.+)$/.exec(config.proxyRules);
  return m ? `${{ socks5: 'SOCKS5', http: 'PROXY', https: 'HTTPS' }[m[1]]} ${m[2]}` : config.proxyRules;
}

function applyProxy(ses, kind) {
  const config = proxyConfig(settings().proxy, torPort(), { torWindow: kind === 'tor' });
  // An unchanged route is left alone: closing a session's connections would cut its downloads and streams.
  const key = JSON.stringify(config);
  if (configs.get(ses) === key && routes.has(ses)) return routes.get(ses);
  configs.set(ses, key);
  const want = routeOf(config);
  const done = (async () => {
    await ses.setProxy(config);
    for (const until = Date.now() + 10_000; (await ses.resolveProxy(ROUTE_PROBE)).trim() !== want;) {
      if (Date.now() > until) throw new Error(`The connection could not be changed to ${want}`);
      await new Promise((r) => setTimeout(r, 10));
    }
    await ses.closeAllConnections();
  })();
  routes.set(ses, done);
  done.catch((e) => { console.error(e.message); if (routes.get(ses) === done) configs.delete(ses); });   // tried again next time
  return done;
}
/** Resolves when the session's route is in effect; rejects when it could not be set (then nothing may be loaded). */
const routed = (ses) => routes.get(ses) ?? Promise.resolve();

/** Chain data for the built-in pages, read in the main process along the session's own route (direct, proxy, Tor). */
function chainFor(ses) {
  const fetch = (url, init) => (isLocal(url) ? globalThis.fetch(url, init) : routed(ses).then(() => ses.fetch(url, init)));
  return createChain({ rpc: createRpc({ fetch }), ethers });
}

function sessionFor(kind) {
  const partition = partitionOf(kind);
  const ses = session.fromPartition(partition);
  if (!prepared.has(partition)) {
    prepared.add(partition);
    harden(ses, ['clipboard-sanitized-write', 'fullscreen', 'pointerLock']);
    const internal = createInternal({
      dirs: { pages: path.join(__dirname, 'pages'), shared: path.join(__dirname, 'shared'), fonts: path.join(VENDOR, 'fonts'), p2p: path.join(VENDOR, 'p2p') },
      chain: chainFor(ses),
      version: app.getVersion(),
    });
    ses.protocol.handle('quinvium', internal.handle);
    applyProxy(ses, kind);
  }
  return { partition, ses };
}

/** After a change of the connection or of Tor: every session takes the new route, open connections are closed. */
function applyProxies() {
  const all = [];
  for (const partition of prepared) {
    const kind = partition === WEB ? 'normal' : partition.startsWith('private-') ? 'private' : 'tor';
    all.push(applyProxy(session.fromPartition(partition), kind));
  }
  all.push(applyProxy(session.fromPartition(WALLET), 'wallet'));
  for (const tab of tabs.values()) webrtcPolicy(tab);
  sendAll();
  return Promise.allSettled(all);
}

/** With Tor or a proxy, WebRTC may not reveal the computer's own address by connecting around it. */
function webrtcPolicy(tab) {
  const proxied = tab.w.kind === 'tor' || proxyMode() !== 'direct';
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.setWebRTCIPHandlingPolicy(proxied ? 'disable_non_proxied_udp' : 'default');
}

function startTor() {
  tor.start().catch(() => { /* the status says why; requests keep failing closed */ });
}

// ---- windows ---------------------------------------------------------------------------------------------
const palette = (kind) => {
  if (kind === 'private') return { bg: '#16151c', text: '#f2f1f7' };
  if (kind === 'tor') return { bg: '#1f1430', text: '#f4effb' };
  return nativeTheme.shouldUseDarkColors ? { bg: '#000000', text: '#f2f2f3' } : { bg: '#e9ebee', text: '#101215' };
};
const overlay = (kind) => ({ color: palette(kind).bg, symbolColor: palette(kind).text, height: 40 });
const windowOf = (contents) => [...windows.values()].find((w) => w.win.webContents === contents) ?? null;
const windowOfBrowser = (bw) => [...windows.values()].find((w) => w.win === bw) ?? null;
const lastOf = (kind) => (lastFocused?.kind === kind && windows.has(lastFocused.id) ? lastFocused : [...windows.values()].reverse().find((w) => w.kind === kind) ?? null);

function createWindow(kind = 'normal', { url = null } = {}) {
  const { partition, ses } = sessionFor(kind);
  const near = lastFocused && windows.has(lastFocused.id) && !lastFocused.win.isDestroyed() ? lastFocused.win.getBounds() : null;
  const win = new BrowserWindow({
    width: near?.width ?? 1320,
    height: near?.height ?? 860,
    ...(near ? { x: near.x + 28, y: near.y + 28 } : {}),
    minWidth: 760,
    minHeight: 520,
    title: kind === 'normal' ? t('app.name') : `${t(kind === 'tor' ? 'window.tor' : 'window.private')} – ${t('app.name')}`,
    backgroundColor: palette(kind).bg,
    show: false,
    ...(fs.existsSync(ICON) ? { icon: ICON } : {}),
    ...(isMac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 13 } } : { titleBarStyle: 'hidden', titleBarOverlay: overlay(kind) }),
    webPreferences: {
      preload: path.join(__dirname, 'preload-ui.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  const w = { id: nextWindowId++, kind, win, partition, ses, order: [], activeId: null };
  windows.set(w.id, w);
  lastFocused = w;
  const ui = win.webContents;
  ui.on('will-navigate', (e) => e.preventDefault());
  ui.setWindowOpenHandler(() => ({ action: 'deny' }));
  ui.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('focus', () => { lastFocused = w; });
  win.on('resize', () => layout(w));
  win.on('closed', () => windowClosed(w));
  if (kind === 'tor') startTor();
  newTab(w, url ?? homeOf(kind));
  return w;
}

function windowClosed(w) {
  for (const id of w.order) {
    const tab = tabs.get(id);
    tabs.delete(id);
    dropCalls(id);
    if (tab && !tab.view.webContents.isDestroyed()) tab.view.webContents.close();
  }
  windows.delete(w.id);
  if (lastFocused === w) lastFocused = [...windows.values()].pop() ?? null;
  if (walletHost === w) {
    walletHost = null;
    walletOpen = false;
    walletView?.webContents.send('wallet:panel', false);
  }
  // The last private or Tor window: its cookies, cache and storage are deleted, and the next one starts fresh.
  if (w.kind !== 'normal' && ![...windows.values()].some((x) => x.kind === w.kind)) {
    const ses = w.ses;
    Promise.all([ses.clearStorageData(), ses.clearCache(), ses.clearAuthCache(), ses.clearHostResolverCache()]).catch(() => {});
    prepared.delete(w.partition);
    iconCache.delete(w.partition);
    routes.delete(ses);
    configs.delete(ses);
    if (w.kind === 'private') privateGen += 1;
    else { torGen += 1; torCheck = null; }
  }
}

const top = () => TOP + (barShown() ? BAR : 0);
const barShown = () => !!profile && settings().bookmarksBar && profile.bookmarks.list().length > 0;

function layout(w) {
  if (!w || w.win.isDestroyed()) return;
  const [width, height] = w.win.getContentSize();
  const full = !!tabs.get(w.activeId)?.fullscreen;
  const y = full ? 0 : top();
  const open = walletOpen && walletHost === w;
  const side = open && !full ? Math.min(WALLET_WIDTH, Math.max(0, width - 360)) : 0;
  for (const id of w.order) {
    const tab = tabs.get(id);
    const on = id === w.activeId;
    tab.view.setVisible(on);
    if (on) tab.view.setBounds({ x: 0, y, width: Math.max(0, width - side), height: Math.max(0, height - y) });
  }
  if (walletView && walletHost === w) {
    walletView.setVisible(side > 0);
    if (side > 0) walletView.setBounds({ x: width - side, y, width: side, height: Math.max(0, height - y) });
  }
}

const pendingState = new Set();
function sendState(w) {
  if (!w || pendingState.has(w)) return;
  pendingState.add(w);
  setImmediate(() => {
    pendingState.delete(w);
    if (windows.has(w.id) && !w.win.isDestroyed()) w.win.webContents.send('state', snapshot(w));
  });
}
function sendAll() { for (const w of windows.values()) { layout(w); sendState(w); } }

/** May this address be bookmarked or kept in the history: websites and .qu name pages. */
const keepable = (url) => /^https?:\/\//i.test(url ?? '') || /^quinvium:\/\/name\/[a-z0-9-]+\.qu$/.test(url ?? '');

function snapshot(w) {
  const active = tabs.get(w.activeId);
  const activeUrl = active ? active.view.webContents.getURL() : '';
  const torStatus = tor?.status() ?? {};
  return {
    kind: w.kind,
    activeId: w.activeId,
    lang: i18n.lang,
    update: updateChip(),
    dark: nativeTheme.shouldUseDarkColors,
    wallet: w.kind === 'normal' ? { open: walletOpen && walletHost === w, ...walletStatus } : null,
    connection: w.kind === 'tor' ? 'tor' : proxyMode(),
    tor: w.kind === 'tor' || proxyMode() === 'tor' ? { state: torStatus.state ?? 'off', progress: torStatus.progress ?? 0 } : null,
    bookmarks: barShown() ? profile.bookmarks.list().map((b) => ({ id: b.id, title: b.title, url: b.url, icon: b.icon ?? null })) : [],
    bookmark: keepable(activeUrl) ? (profile.bookmarks.find(activeUrl)?.id ?? 0) : null,
    tabs: w.order.map((id) => {
      const tab = tabs.get(id);
      const wc = tab.view.webContents;
      const url = wc.getURL();
      const shown = display(url);
      return {
        id,
        url,
        display: shown,
        title: tab.title || shown.short || t(w.kind === 'tor' ? 'window.tor' : 'tab.new'),
        favicon: tab.favicon,
        loading: tab.loading,
        canGoBack: wc.navigationHistory.canGoBack(),
        canGoForward: wc.navigationHistory.canGoForward(),
      };
    }),
  };
}

const P2P_ORIGIN = 'quinvium://p2p';
const isP2P = (url) => { try { const u = new URL(url); return u.protocol === 'quinvium:' && u.host === 'p2p'; } catch { return false; } };
const activeTab = (w) => (w ? tabs.get(w.activeId) ?? null : null);
const tabOf = (contents) => [...tabs.values()].find((tab) => tab.view.webContents === contents) ?? null;
/** The site of a page for the wallet: websites and the browser's P2P page. Its other pages never talk to the wallet. */
const originOf = (url) => {
  try {
    const u = new URL(url);
    if (isP2P(url)) return P2P_ORIGIN;
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin;
  } catch { /* not a site */ }
  return null;
};

function focusAddress(w) {
  if (!w || w.win.isDestroyed()) return;
  w.win.webContents.focus();
  w.win.webContents.send('focus-address');
}

/** The window menus act on: the focused one, or a new normal window when none is open. */
function target(bw) {
  const w = windowOfBrowser(bw) ?? (lastFocused && windows.has(lastFocused.id) ? lastFocused : null);
  return w ?? createWindow('normal');
}

// ---- tabs --------------------------------------------------------------------------------------------
function newTab(w, url, { background = false, after = null } = {}) {
  if (!w || w.win.isDestroyed()) return null;
  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload-page.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      session: w.ses,
      additionalArguments: [`--quinvium-window=${w.kind}`],   // the provider only in normal windows
      safeDialogs: true,               // a page cannot keep the user in a loop of alert() boxes
      autoplayPolicy: 'document-user-activation-required',
      spellcheck: false,               // the spell checker would download dictionaries from Google
    },
  });
  view.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#000000' : '#ffffff');
  const tab = { id: nextTabId++, w, view, title: '', favicon: null, faviconSite: null, loading: true, fullscreen: false, typed: null, visit: null };
  tabs.set(tab.id, tab);
  const at = after != null ? w.order.indexOf(after) + 1 : w.order.length;
  w.order.splice(at > 0 ? at : w.order.length, 0, tab.id);
  w.win.contentView.addChildView(view);
  view.setVisible(false);
  wireTab(tab);
  webrtcPolicy(tab);
  load(tab, url ?? homeOf(w.kind));
  if (background) { layout(w); sendState(w); } else select(w, tab.id);
  return tab;
}

/**
 * Loads an address in a tab once the tab's route is in effect. The browser's own pages need no network and load at
 * once. If the route cannot be set, an error page is shown and the address is not requested at all.
 */
function load(tab, url) {
  const wc = tab.view.webContents;
  const internal = String(url).startsWith('quinvium:');
  (internal ? Promise.resolve() : routed(tab.w.ses)).then(
    () => (wc.isDestroyed() ? null : wc.loadURL(url)),
    () => {
      if (wc.isDestroyed()) return null;
      const query = new URLSearchParams({ url, code: '-130', reason: 'ERR_PROXY_CONNECTION_FAILED', via: tab.w.kind === 'tor' ? 'tor' : proxyMode() });
      return wc.loadURL(`quinvium://error/?${query}`);
    },
  ).catch(() => { /* did-fail-load shows the error */ });
}
/** Back, forward and reload also wait for the route (it may be changing at that moment). */
const whenRouted = (tab, fn) => routed(tab.w.ses).then(() => { if (!tab.view.webContents.isDestroyed()) fn(tab.view.webContents); }, () => {});

function select(w, id) {
  const tab = tabs.get(id);
  if (!tab || tab.w !== w) return;
  w.activeId = id;
  layout(w);
  sendState(w);
  const kind = display(tab.view.webContents.getURL()).kind;
  if (kind === 'home' || kind === 'tor' || !tab.view.webContents.getURL()) focusAddress(w);
  else tab.view.webContents.focus();
}

function closeTab(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  const { w } = tab;
  const index = w.order.indexOf(id);
  w.order = w.order.filter((x) => x !== id);
  tabs.delete(id);
  dropCalls(id);
  if (!w.win.isDestroyed()) w.win.contentView.removeChildView(tab.view);
  tab.view.webContents.close();
  if (!w.order.length) { w.win.close(); return; }
  if (w.activeId === id) select(w, w.order[Math.min(index, w.order.length - 1)]);
  else sendState(w);
}

function cycle(w, step) {
  if (!w || w.order.length < 2) return;
  const i = w.order.indexOf(w.activeId);
  select(w, w.order[(i + step + w.order.length) % w.order.length]);
}

/** An onion address from a window without Tor opens in a Tor window. */
function openInTor(url) {
  const w = lastOf('tor');
  if (w) {
    newTab(w, url);
    if (w.win.isMinimized()) w.win.restore();
    w.win.focus();
  } else {
    createWindow('tor', { url });
  }
}

/** Opens a page in this window's active tab, or in a new tab, sending .onion addresses to Tor. */
function open(w, url, { newTabToo = false, background = false, after = null } = {}) {
  if (isOnion(url) && !torCapable(w)) { openInTor(url); return; }
  if (newTabToo || !activeTab(w)) newTab(w, url, { background, after });
  else load(activeTab(w), url);
}

function go(w, input) {
  const goal = classify(input);
  if (!goal || !w) return;
  if (isOnion(goal.url) && !torCapable(w)) { openInTor(goal.url); return; }
  if (isP2P(goal.url) && w.kind !== 'normal') { openP2P(w); return; }
  const tab = activeTab(w) ?? newTab(w, homeOf(w.kind));
  // A typed word that only looks like a domain (node.js) is searched for when no such site exists.
  const text = input.trim();
  tab.typed = goal.kind === 'web' && !/^https?:\/\//i.test(text) ? { url: goal.url, text } : null;
  load(tab, goal.url);
  tab.view.webContents.focus();
}

/** The P2P page: its open tab, or a new one. Always in a normal window, because only those have the wallet. */
function openP2P(w) {
  const at = w?.kind === 'normal' ? w : lastOf('normal');
  if (!at) { createWindow('normal', { url: 'quinvium://p2p/' }); return; }
  const here = at.order.find((id) => isP2P(tabs.get(id).view.webContents.getURL()));
  if (here) select(at, here);
  else newTab(at, 'quinvium://p2p/');
  if (at.win.isMinimized()) at.win.restore();
  at.win.focus();
}

let lastMail = 0;
/** Addresses a page may not open itself: quinvium://send from the name page, and mailto: handed to the mail app. */
function special(url, tab) {
  let u;
  try { u = new URL(url); } catch { return; }
  const from = tab.view.webContents.getURL();
  if (u.protocol === 'quinvium:' && u.host === 'send' && from.startsWith('quinvium://name/')) {
    const to = u.pathname.slice(1);
    const value = u.searchParams.get('value') ?? '';
    if (/^0x[0-9a-fA-F]{40}$/.test(to) && tab.w.kind === 'normal') openSend(tab.w, to, /^\d{1,12}(\.\d{1,18})?$/.test(value) ? value : '');
    return;
  }
  // One compose window at a time: a page cannot open dozens of them. Never from private or Tor windows.
  if (u.protocol === 'mailto:' && tab.w.kind === 'normal' && Date.now() - lastMail > 5000) {
    lastMail = Date.now();
    shell.openExternal(u.href).catch(() => {});
  }
}

// Website icons are fetched here, through the tab's own session (so through Tor in a Tor window), and handed to the
// window as data: images: the window itself never loads anything from the network. What an icon is: icons.cjs.
const iconCache = new Map();   // partition -> Map(icon address -> data: image or null)
async function siteIcon(tab, icons) {
  const url = icons.find((u) => /^https?:\/\//.test(u) || /^data:image\/(png|x-icon|vnd\.microsoft\.icon|gif|webp|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(u));
  if (!url) return null;
  if (url.startsWith('data:')) return url.length <= 140_000 ? url : null;
  const cache = iconCache.get(tab.w.partition) ?? new Map();
  iconCache.set(tab.w.partition, cache);
  if (cache.has(url)) return cache.get(url);
  let data = null;
  try {
    await routed(tab.w.ses);
    const res = await tab.w.ses.fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'image/webp,image/png,image/svg+xml,image/*;q=0.8' } });
    const buf = Buffer.from(await res.arrayBuffer());
    const kind = res.ok && buf.length <= 100_000 ? sniff(buf, (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()) : null;
    if (kind) data = `data:image/${kind};base64,${buf.toString('base64')}`;
  } catch { /* no icon */ }
  if (cache.size > 300) cache.clear();
  cache.set(url, data);
  return data;
}

/** History: only normal windows, only websites and .qu name pages. */
function record(tab, url, title = '') {
  if (tab.w.kind !== 'normal' || !keepable(url)) { tab.visit = null; return; }
  tab.visit = profile.history.visit(url, title);
}

function wireTab(tab) {
  const wc = tab.view.webContents;
  const update = () => sendState(tab.w);
  wc.on('page-title-updated', (_e, title) => {
    tab.title = title;
    if (tab.visit) profile.history.retitle(tab.visit, title);
    update();
  });
  wc.on('page-favicon-updated', (_e, icons) => {
    const page = wc.getURL();
    siteIcon(tab, icons).then((data) => {
      if (tabs.has(tab.id) && !wc.isDestroyed() && wc.getURL() === page) { tab.favicon = data; tab.faviconSite = originOf(page); update(); }
    });
  });
  wc.on('did-start-loading', () => { tab.loading = true; update(); });
  wc.on('did-stop-loading', () => { tab.loading = false; update(); });
  // Chromium reports a page's icons only when they change, so a page of the same site keeps the icon it has.
  wc.on('did-navigate', (_e, url) => {
    if (originOf(url) !== tab.faviconSite) { tab.favicon = null; tab.faviconSite = null; }
    record(tab, url);
    update();
  });
  wc.on('did-navigate-in-page', (_e, url, isMainFrame) => { if (isMainFrame) record(tab, url, wc.getTitle()); update(); });
  wc.on('did-fail-load', (_e, code, reason, url, isMainFrame) => {
    // -3: the load was replaced by another one, which is not an error.
    if (!isMainFrame || code === -3 || String(url).startsWith('quinvium:')) return;
    if (code === -105 && tab.typed?.url === url) {      // ERR_NAME_NOT_RESOLVED
      const { text } = tab.typed;
      tab.typed = null;
      load(tab, `${SEARCH}${encodeURIComponent(text)}`);
      return;
    }
    const via = tab.w.kind === 'tor' ? 'tor' : proxyMode();
    const query = new URLSearchParams({ url, code: String(code), reason: String(reason).slice(0, 200), via });
    wc.loadURL(`quinvium://error/?${query}`).catch(() => {});
  });
  // A page (a link, a script, a form or a redirect) may open only websites; the browser's own pages and other
  // schemes open only from the address bar or from the browser's own pages.
  wc.on('will-frame-navigate', (e) => {
    if (e.isMainFrame && isOnion(e.url) && !torCapable(tab.w)) {
      e.preventDefault();
      openInTor(e.url);
      return;
    }
    if (pageMayOpen(e.url, wc.getURL(), { mainFrame: e.isMainFrame })) return;
    e.preventDefault();
    if (e.isMainFrame) special(e.url, tab);
  });
  wc.on('will-redirect', (e) => {
    try {
      const to = new URL(e.url);
      if (to.protocol !== 'http:' && to.protocol !== 'https:') e.preventDefault();
      else if (isOnion(e.url) && !torCapable(tab.w)) e.preventDefault();
    } catch { e.preventDefault(); }
  });
  wc.setWindowOpenHandler(({ url, disposition }) => {
    // A link of the P2P page opened in a new tab: the rest of the Explorer is on the web.
    if (isP2P(url) && isP2P(wc.getURL())) {
      const u = new URL(url);
      if (u.pathname !== '/p2p') open(tab.w, `${EXPLORER}${u.pathname}${u.search}`, { newTabToo: true, after: tab.id });
    } else if (/^https?:\/\//i.test(url)) open(tab.w, url, { newTabToo: true, background: disposition === 'background-tab', after: tab.id });
    return { action: 'deny' };
  });
  wc.on('context-menu', (_e, params) => contextMenu(tab, params));
  wc.on('enter-html-full-screen', () => { tab.fullscreen = true; layout(tab.w); });
  wc.on('leave-html-full-screen', () => { tab.fullscreen = false; layout(tab.w); });
}

// ---- the wallet pane -----------------------------------------------------------------------------------
function createWallet() {
  const ses = session.fromPartition(WALLET);
  harden(ses, ['clipboard-sanitized-write']);
  applyProxy(ses, 'wallet');
  walletView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload-wallet.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      session: ses,
      backgroundThrottling: false,     // the automatic lock and pending approvals keep their time while hidden
      spellcheck: false,
    },
  });
  walletView.setBackgroundColor('#0e0f11');
  walletView.setVisible(false);
  const wc = walletView.webContents;
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) open(walletHost ?? lastOf('normal') ?? createWindow('normal'), url, { newTabToo: true });
    return { action: 'deny' };
  });
  let ready;
  walletReady = new Promise((resolve) => { ready = resolve; });
  walletReady.resolve = ready;
  // The wallet talks to nodes as soon as it starts, so it starts only on its route (Tor or the VPN proxy, if chosen).
  routed(ses).then(
    () => wc.loadFile(path.join(__dirname, 'wallet', 'index.html')),
    () => { walletView = null; ready(); },   // not on its route: no wallet rather than one that connects directly
  );
}

/** The pane moves to the window that needs it; it keeps running (and stays unlocked) between windows. */
function hostWallet(w) {
  if (walletHost === w) return;
  const before = walletHost;
  if (before && !before.win.isDestroyed()) before.win.contentView.removeChildView(walletView);
  w.win.contentView.addChildView(walletView);
  walletHost = w;
  if (before) { layout(before); sendState(before); }
}

function setWallet(w, open, forApproval = false) {
  if (!w || w.kind !== 'normal' || !walletView) return;
  if (open) hostWallet(w);
  else if (walletHost !== w) return;
  walletOpen = open;
  walletForApproval = open && forApproval;
  layout(w);
  sendState(w);
  walletView.webContents.send('wallet:panel', open);
  if (open) walletView.webContents.focus();
  else activeTab(w)?.view.webContents.focus();
}

function openSend(w, to, value) {
  setWallet(w, true);
  walletView?.webContents.send('wallet:send', { to, value });
}

const fromWallet = (e) => !!walletView && e.sender === walletView.webContents;
const onUi = (channel, fn) => ipcMain.on(channel, (e, ...args) => {
  const w = windowOf(e.sender);
  if (w) fn(w, ...args);
});

onUi('ui:ready', (w) => sendState(w));
onUi('tab:new', (w) => newTab(w, homeOf(w.kind)));
onUi('tab:close', (w, id) => { if (tabs.get(Number(id))?.w === w) closeTab(Number(id)); });
onUi('tab:select', (w, id) => select(w, Number(id)));
onUi('nav:go', (w, input) => go(w, String(input ?? '').slice(0, 8192)));
onUi('nav', (w, action) => {
  const tab = activeTab(w);
  if (!tab) return;
  if (action === 'back') whenRouted(tab, (wc) => wc.navigationHistory.goBack());
  else if (action === 'forward') whenRouted(tab, (wc) => wc.navigationHistory.goForward());
  else if (action === 'reload') whenRouted(tab, (wc) => wc.reload());
  else if (action === 'stop') tab.view.webContents.stop();
  else if (action === 'home') load(tab, homeOf(w.kind));
});
onUi('wallet:toggle', (w) => setWallet(w, !(walletOpen && walletHost === w)));
onUi('theme:toggle', () => setTheme(nativeTheme.shouldUseDarkColors ? 'light' : 'dark'));
onUi('menu:open', (w, x, y) => moreMenu(w, Number(x) || 0, Number(y) || 0));
onUi('bookmark:toggle', (w) => toggleBookmark(w));
onUi('bookmark:open', (w, id, how) => {
  const b = profile.bookmarks.list().find((x) => x.id === Number(id));
  if (b) open(w, b.url, { newTabToo: how === 'tab' || how === 'background', background: how === 'background' });
});
onUi('bookmark:menu', (w, id, x, y) => bookmarkMenu(w, Number(id), Number(x) || 0, Number(y) || 0));
onUi('connection:open', (w) => open(w, w.kind === 'tor' ? TOR_HOME : 'quinvium://settings/#connection', { newTabToo: true }));
onUi('update:click', (w) => {
  if (update.state === 'available') { installUpdate(w); return; }
  if (['downloading', 'verifying', 'installing'].includes(update.state)) return;
  updateNotice = null;
  sendAll();
  open(lastOf('normal') ?? createWindow('normal'), 'quinvium://settings/#updates', { newTabToo: true });
});

// The encrypted vault is kept in the browser's own folder, readable only by the user.
const userFile = (name) => path.join(app.getPath('userData'), name);
function writeAtomic(file, text) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}
ipcMain.handle('wallet:load', (e) => {
  if (!fromWallet(e)) return {};
  try { return JSON.parse(fs.readFileSync(userFile('wallet.json'), 'utf8')); } catch { return {}; }
});
ipcMain.handle('wallet:save', (e, data) => {
  if (!fromWallet(e) || !data || typeof data !== 'object' || Array.isArray(data)) return false;
  const text = JSON.stringify(data);
  if (text.length > 8_000_000) return false;
  writeAtomic(userFile('wallet.json'), text);
  return true;
});
ipcMain.on('wallet:ready', (e) => { if (fromWallet(e)) walletReady?.resolve(); });

/** The tab whose main frame sent an IPC message, or null: frames inside a page never count. */
function mainFrameTab(e) {
  const tab = tabOf(e.sender);
  const frame = e.senderFrame;
  const main = e.sender.mainFrame;
  if (!tab || !frame || frame.processId !== main.processId || frame.routingId !== main.routingId) return null;
  return { tab, url: frame.url };
}

// Requests from websites. The site is taken from the frame that sent the request, never from the request itself.
const calls = new Map();
let nextCall = 1;
function dropCalls(tabId) {
  for (const [callId, call] of calls) if (call.tabId === tabId) calls.delete(callId);   // an answer for a closed tab goes nowhere
}
ipcMain.handle('wallet:request', async (e, request) => {
  const from = mainFrameTab(e);
  const origin = from ? originOf(from.url) : null;
  if (!from || !origin || from.tab.w.kind !== 'normal') return { error: { code: 4100, message: 'This page has no access to the wallet' } };
  const method = request?.method;
  if (typeof method !== 'string' || !method || method.length > 128) return { error: { code: -32600, message: 'Invalid request' } };
  const params = request.params ?? [];
  // The P2P page keeps the secret of a trade in its storage: on the disk before the coins it unlocks are sent.
  if (origin === P2P_ORIGIN && method === 'eth_sendTransaction') from.tab.w.ses.flushStorageData();
  await walletReady;
  if (!walletView) return { error: { code: 4900, message: 'The wallet is not available' } };
  return new Promise((resolve) => {
    const id = nextCall++;
    calls.set(id, { resolve, tabId: from.tab.id });
    walletView.webContents.send('wallet:request', { id, origin, method, params });
  });
});

ipcMain.on('wallet:answer', (e, m) => {
  if (!fromWallet(e) || !m || typeof m !== 'object') return;
  if (typeof m.event === 'string') {
    for (const tab of tabs.values()) {
      if (tab.w.kind === 'normal' && originOf(tab.view.webContents.getURL()) === m.origin) tab.view.webContents.send('wallet:event', { event: m.event, data: m.data });
    }
    return;
  }
  const call = calls.get(m.id);
  if (!call) return;
  calls.delete(m.id);
  call.resolve(m.error
    ? { error: { code: Number(m.error.code) || -32603, message: String(m.error.message ?? 'Request failed'), data: m.error.data } }
    : { result: m.result });
});

// An approval: the pane opens in the window of the site that asks, and its tab comes to the front.
ipcMain.on('wallet:show', (e, origin) => {
  if (!fromWallet(e)) return;
  const asking = [...calls.values()].reverse().map((c) => tabs.get(c.tabId)).find((tab) => tab && originOf(tab.view.webContents.getURL()) === origin);
  const w = asking?.w ?? walletHost ?? lastOf('normal');
  if (!w) return;
  if (asking && asking.id !== w.activeId) select(w, asking.id);
  if (!(walletOpen && walletHost === w)) setWallet(w, true, true);
  else walletView.webContents.focus();
  if (w.win.isMinimized()) w.win.restore();
  w.win.focus();
});
ipcMain.on('wallet:done', (e) => { if (fromWallet(e) && walletForApproval && walletHost) setWallet(walletHost, false); });
ipcMain.on('wallet:open-tab', (e, url) => {
  if (fromWallet(e) && isP2P(url)) openP2P(walletHost);
  else if (fromWallet(e) && /^https:\/\//i.test(String(url))) open(walletHost ?? lastOf('normal') ?? createWindow('normal'), String(url), { newTabToo: true });
});
ipcMain.on('wallet:status', (e, s) => {
  if (!fromWallet(e) || !s || typeof s !== 'object') return;
  walletStatus = {
    initialized: !!s.initialized,
    unlocked: !!s.unlocked,
    address: /^0x[0-9a-fA-F]{40}$/.test(s.address ?? '') ? s.address : null,
    balance: /^0x[0-9a-fA-F]{1,64}$/.test(s.balance ?? '') ? s.balance : null,
    symbol: typeof s.symbol === 'string' ? s.symbol.slice(0, 8) : 'QU',
    p2p: Number.isInteger(s.p2p) && s.p2p > 0 ? Math.min(s.p2p, 99) : 0,
  };
  for (const w of windows.values()) if (w.kind === 'normal') sendState(w);
});

// ---- the browser's own pages: history, bookmarks, settings and Tor ------------------------------------
/** A handler for one built-in page: only that page's main frame may call it, never a website or a frame. */
function onPage(channel, host, fn) {
  ipcMain.handle(channel, async (e, ...args) => {
    const from = mainFrameTab(e);
    let u;
    try { u = new URL(from?.url ?? ''); } catch { return { error: 'denied' }; }
    if (!from || u.protocol !== 'quinvium:' || (host && ![host].flat().includes(u.host))) return { error: 'denied' };
    try { return await fn(from.tab, ...args); } catch (err) { return { error: String(err?.code ?? err?.message ?? err) }; }
  });
}

const RANGES = { hour: 3600e3, day: 86400e3, week: 7 * 86400e3, month: 28 * 86400e3 };

onPage('page:info', null, (tab) => ({ kind: tab.w.kind, version: app.getVersion(), connection: tab.w.kind === 'tor' ? 'tor' : proxyMode() }));

onPage('page:history:list', 'history', (_tab, q = {}) => profile.history.list({
  query: String(q.query ?? '').slice(0, 200),
  before: Number.isFinite(q.before) ? q.before : Infinity,
  limit: Math.min(500, Math.max(1, Number(q.limit) || 200)),
}));
onPage('page:history:remove', 'history', (_tab, ids) => {
  profile.history.remove([ids].flat().map(Number).filter(Number.isInteger).slice(0, 1000));
  return { ok: true };
});
onPage('page:clear', ['history', 'settings'], async (_tab, what = {}) => {
  const since = what.range === 'all' ? 0 : Date.now() - (RANGES[what.range] ?? RANGES.hour);
  if (what.history) profile.history.clear(since);
  const web = session.fromPartition(WEB);
  // Cookies, site storage and the cache cannot be deleted by time in Chromium: these go completely.
  // The P2P page stays: its storage holds the secrets of running trades, and without them locked coins could be lost.
  if (what.cookies) {
    await web.clearData({ dataTypes: ['cookies', 'localStorage', 'indexedDB', 'fileSystems', 'serviceWorkers', 'webSQL', 'backgroundFetch'], excludeOrigins: [P2P_ORIGIN] });
    await web.clearStorageData({ storages: ['cachestorage', 'shadercache'] });
  }
  if (what.cache) await web.clearCache();
  return { ok: true };
});

onPage('page:bookmarks:list', 'bookmarks', () => profile.bookmarks.list());
onPage('page:bookmarks:update', 'bookmarks', (_tab, id, change = {}) => {
  const url = change.url === undefined ? undefined : String(change.url);
  if (url !== undefined && !keepable(url)) return { error: 'url' };
  const b = profile.bookmarks.update(Number(id), { title: change.title === undefined ? undefined : String(change.title), url });
  sendAll();
  return b ?? { error: 'missing' };
});
onPage('page:bookmarks:remove', 'bookmarks', (_tab, id) => { profile.bookmarks.remove(Number(id)); sendAll(); return { ok: true }; });
onPage('page:bookmarks:move', 'bookmarks', (_tab, id, to) => { profile.bookmarks.move(Number(id), Number(to)); sendAll(); return { ok: true }; });

// A computer that cannot encrypt the password (Linux without a keyring) keeps it only until the browser quits.
let proxyPasswordInMemory = '';
function proxySecret() {
  const s = settings().proxySecret;
  if (!s || !safeStorage.isEncryptionAvailable()) return proxyPasswordInMemory;
  try { return safeStorage.decryptString(Buffer.from(s, 'base64')); } catch { return ''; }
}

onPage('page:settings:get', 'settings', () => {
  const s = settings();
  return {
    theme: nativeTheme.themeSource,
    bookmarksBar: s.bookmarksBar,
    proxy: { ...s.proxy, password: !!s.proxySecret || !!proxyPasswordInMemory },
    canStorePassword: safeStorage.isEncryptionAvailable(),
    tor: tor.status(),
    version: app.getVersion(),
    language: i18n.lang,
    languages: i18n.LANGUAGES.map((code) => ({ code, name: i18n.NAMES[code] })),
    autoUpdateCheck: s.autoUpdateCheck,
  };
});
onPage('page:settings:set', 'settings', async (_tab, change = {}) => {
  let inMemory = false;
  if (change.theme !== undefined) {
    if (!['light', 'dark', 'system'].includes(change.theme)) return { error: 'theme' };
    setTheme(change.theme);
  }
  if (change.bookmarksBar !== undefined) {
    profile.settings.set({ bookmarksBar: !!change.bookmarksBar });
    appMenu();
    sendAll();
  }
  if (change.language !== undefined && !setLanguage(String(change.language))) return { error: 'language' };
  if (change.autoUpdateCheck !== undefined) {
    profile.settings.set({ autoUpdateCheck: !!change.autoUpdateCheck });
    planUpdateCheck(UPDATE_FIRST);
  }
  if (change.proxy !== undefined) {
    const proxy = normalizeProxy(change.proxy);
    const update = { proxy };
    if (typeof change.password === 'string') {
      const password = change.password.slice(0, 500);
      if (!password) { update.proxySecret = ''; proxyPasswordInMemory = ''; }
      else if (safeStorage.isEncryptionAvailable()) update.proxySecret = safeStorage.encryptString(password).toString('base64');
      else { update.proxySecret = ''; proxyPasswordInMemory = password; inMemory = true; }
    }
    profile.settings.set(update);
    if (proxy.mode === 'tor') startTor();
    await applyProxies();   // "saved" only once every window is on the new route
  }
  return { ok: true, passwordInMemory: inMemory };
});

onPage('page:tor:status', ['tor', 'settings'], () => ({ ...tor.status(), check: torCheck }));
onPage('page:tor:start', ['tor', 'settings'], () => { startTor(); return tor.status(); });
/** check.torproject.org, asked through a Tor window's own session: does the world see a Tor exit? */
onPage('page:tor:check', 'tor', async (tab) => {
  if (tab.w.kind !== 'tor' || !torPort()) return { error: 'not-ready' };
  if (torCheck && Date.now() - torCheck.at < 5 * 60e3) return torCheck;
  await routed(tab.w.ses);
  const res = await tab.w.ses.fetch('https://check.torproject.org/api/ip', { cache: 'no-store' });
  const data = await res.json();
  torCheck = { isTor: data?.IsTor === true, ip: typeof data?.IP === 'string' ? data.IP.slice(0, 64) : '', at: Date.now() };
  return torCheck;
});
onPage('page:tor:download-page', 'tor', (tab) => { open(lastOf('normal') ?? createWindow('normal'), TOR_DOWNLOAD, { newTabToo: true }); return { ok: !!tab }; });

// ---- language --------------------------------------------------------------------------------------------
// English unless the user picks another language in Settings or in the wallet; never the computer's language.
ipcMain.on('lang:get', (e) => { e.returnValue = i18n.lang; });
ipcMain.on('wallet:lang', (e, code) => { if (fromWallet(e)) setLanguage(String(code ?? '')); });

/** Switches the whole browser: menus, windows, the built-in pages (they read the language as they load), the wallet. */
function setLanguage(code) {
  if (!i18n.LANGUAGES.includes(code)) return false;
  if (code === i18n.lang) return true;
  profile.settings.set({ language: code });
  i18n.setLang(code);
  appMenu();
  sendAll();
  if (walletView && !walletView.webContents.isDestroyed()) walletView.webContents.send('lang', code);
  setTimeout(() => {
    for (const tab of tabs.values()) {
      const wc = tab.view.webContents;
      if (!wc.isDestroyed() && wc.getURL().startsWith('quinvium://')) wc.reload();
    }
  }, 100);
  return true;
}

// ---- updates ---------------------------------------------------------------------------------------------
// How a release is found, checked and swapped in: updater.cjs. GitHub and quinvium.com are asked along the normal
// windows' route (direct, the VPN provider's proxy or Tor); the chain record is read from the user's own node first.
// Other places than GitHub, quinvium.com and the release key are used only by the browser's own tests.
const TESTING = process.env.QUINVIUM_BROWSER_UPDATE_TEST === '1';
const fromTest = (name) => (TESTING && process.env[name]) || null;
const UPDATE_FEED = fromTest('QUINVIUM_BROWSER_UPDATE_FEED') ?? updater.FEED;
const UPDATE_SITE = fromTest('QUINVIUM_BROWSER_UPDATE_SITE') ?? updater.SITE;
const UPDATE_RPC = fromTest('QUINVIUM_BROWSER_UPDATE_RPC')?.split(',') ?? null;
const UPDATE_NOTARIES = fromTest('QUINVIUM_BROWSER_UPDATE_NOTARY')?.split(',') ?? updater.RELEASE_NOTARIES;
const UPDATE_FIRST = Number(fromTest('QUINVIUM_BROWSER_UPDATE_FIRST')) || 20e3;   // the first look, a while after the start
const UPDATE_EVERY = 6 * 3600e3;
const UPDATE_BUSY = ['checking', 'downloading', 'verifying', 'installing'];

let update = { state: 'idle' };        // idle, checking, none, available, downloading, verifying, installing, failed
let updateRelease = null;              // the newer version, see updater.latest
let updateChecked = 0;
let updateTimer = null;
let updateSendTimer = null;
let updateNotice = null;               // after the restart: { ok, version }

/** Runs as an installed program (the .app or the program folder), not from the source code. */
const installed = () => /[\\/]resources[\\/]app$/i.test(app.getAppPath());

function setUpdate(next) {
  update = next;
  clearTimeout(updateSendTimer);
  updateSendTimer = null;
  sendAll();
}
/** Download progress reaches the windows a few times a second at most. */
function updateProgress(percent) {
  if (update.state !== 'downloading' || update.progress === percent) return;
  update = { ...update, progress: percent };
  updateSendTimer ??= setTimeout(() => { updateSendTimer = null; sendAll(); }, 250);
}

/** The toolbar button: null for none. */
function updateChip() {
  const version = updateRelease?.version ?? '';
  if (['downloading', 'verifying', 'installing'].includes(update.state)) return { state: update.state, version, progress: update.progress ?? 0 };
  if (update.state === 'available') return { state: 'available', version };
  if (update.state === 'failed' && update.during === 'install') return { state: 'failed', version };
  if (updateNotice) return { state: updateNotice.ok ? 'done' : 'restored', version: updateNotice.version };
  return null;
}

/** Everything the Settings page shows about updates. */
function updateView() {
  return {
    state: update.state,
    error: update.error ?? null,
    during: update.during ?? null,
    progress: update.progress ?? 0,
    current: app.getVersion(),
    version: updateRelease?.version ?? null,
    notes: updateRelease?.notes ?? '',
    checked: updateChecked || null,
    auto: settings().autoUpdateCheck,
    installable: installed(),
    notice: updateNotice,
  };
}

function updateTools() {
  const { ses } = sessionFor('normal');   // set up with its route even when no normal window is open
  const viaRoute = (url, init) => routed(ses).then(() => ses.fetch(url, init));
  const rpc = createRpc({
    fetch: (url, init) => (isLocal(url) ? globalThis.fetch(url, init) : viaRoute(url, init)),
    ...(UPDATE_RPC ? { endpoints: UPDATE_RPC } : {}),
  });
  const call = async (method, params) => {
    const out = await rpc.batch([{ method, params }]);
    return { result: out.results[0], node: out.node, local: out.local };
  };
  return { fetch: viaRoute, call };
}

async function checkForUpdate({ manual = false } = {}) {
  if (UPDATE_BUSY.includes(update.state)) return updateView();
  setUpdate({ state: 'checking' });
  try {
    updateRelease = await updater.latest(app.getVersion(), { fetch: updateTools().fetch, feed: UPDATE_FEED, test: TESTING });
    updateChecked = Date.now();
    setUpdate({ state: updateRelease ? 'available' : 'none' });
  } catch (e) {
    updateChecked = Date.now();
    // A failed look in the background stays quiet: the button only ever offers a version that was found.
    if (updateRelease) setUpdate({ state: 'available', ...(manual ? { error: e?.code ?? 'other', during: 'check' } : {}) });
    else setUpdate(manual ? { state: 'failed', error: e?.code ?? 'other', during: 'check' } : { state: 'idle' });
  }
  return updateView();
}

/** Looks for a new version now and then, unless the user turned it off. A copy run from the source never looks. */
function planUpdateCheck(delay) {
  clearTimeout(updateTimer);
  updateTimer = null;
  if (!settings().autoUpdateCheck || (!installed() && !TESTING)) return;
  updateTimer = setTimeout(() => { checkForUpdate().finally(() => planUpdateCheck(UPDATE_EVERY)); }, delay);
}

const runProgram = (file, args) => new Promise((resolve, reject) => {
  execFile(file, args, { timeout: 10 * 60e3, maxBuffer: 8 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
    if (err) reject(new Error(String(stderr || err.message).trim().slice(0, 300)));
    else resolve(stdout);
  });
});

/** The normal windows and their tabs, for the new version to open again. Private and Tor windows keep nothing. */
function restorable() {
  return [...windows.values()].filter((w) => w.kind === 'normal').map((w) => {
    const urls = w.order.map((id) => tabs.get(id)?.view.webContents.getURL() ?? '');
    const kept = urls.filter((u) => keepable(u) || u.startsWith('quinvium://'));
    return { tabs: kept.slice(0, 100), active: Math.max(0, kept.indexOf(urls[w.order.indexOf(w.activeId)])) };
  }).filter((w) => w.tabs.length);
}

/**
 * The click: checks the release in all three places, downloads and unpacks it, then quits and lets a small script put
 * the new version in place and start it. Nothing changes on the disk until every check has passed.
 */
async function installUpdate(w) {
  if (!updateRelease || update.state !== 'available') return updateView();
  const release = updateRelease;
  if ([...windows.values()].some((x) => x.kind !== 'normal')) {
    const ask = {
      type: 'question',
      buttons: [t('upd.restartNow'), t('upd.later')],
      defaultId: 0,
      cancelId: 1,
      message: t('upd.askTitle', { v: release.version }),
      detail: t('upd.askPrivate'),
    };
    const { response } = await (w?.win && !w.win.isDestroyed() ? dialog.showMessageBox(w.win, ask) : dialog.showMessageBox(ask));
    if (response !== 0 || update.state !== 'available') return updateView();
  }
  try {
    const place = updater.installation({ packaged: installed(), userData: app.getPath('userData') });
    setUpdate({ state: 'downloading', progress: 0 });
    const tools = updateTools();
    const { file } = await updater.download(release, path.join(place.work, 'download'), {
      fetch: tools.fetch, call: tools.call, site: UPDATE_SITE, notaries: UPDATE_NOTARIES,
      onProgress: (got, size) => updateProgress(Math.floor((got / size) * 100)),
    });
    setUpdate({ state: 'verifying' });
    const fresh = await updater.unpack(file, release, { dir: path.join(place.work, 'new'), run: runProgram });
    fs.rmSync(file, { force: true });
    setUpdate({ state: 'installing' });
    const script = updater.swapScript({
      platform: process.platform, pid: process.pid, from: fresh, target: place.target,
      backup: path.join(place.work, 'previous'), log: path.join(place.work, 'update.log'),
    });
    const scriptFile = path.join(place.work, script.name);
    fs.writeFileSync(scriptFile, script.text, { mode: 0o700 });
    writeAtomic(userFile('update.json'), JSON.stringify({ from: app.getVersion(), to: release.version, work: place.work, at: Date.now() }));
    writeAtomic(userFile('restore.json'), JSON.stringify({ at: Date.now(), windows: restorable() }));
    const child = spawn(script.command, [...script.args, scriptFile], { detached: true, stdio: 'ignore', windowsHide: true });
    child.once('error', () => {
      fs.rmSync(userFile('update.json'), { force: true });
      fs.rmSync(userFile('restore.json'), { force: true });
      setUpdate({ state: 'failed', error: 'start', during: 'install' });
    });
    child.once('spawn', () => { child.unref(); setTimeout(() => app.quit(), 300); });
  } catch (e) {
    setUpdate({ state: 'failed', error: e?.code ?? 'other', during: 'install' });
  }
  return updateView();
}

/**
 * After a restart by an update: the notice on the button. What an update leaves behind (the old version, kept as a
 * backup until the new one has run for a minute, and unpacked or downloaded files) is deleted.
 */
function finishUpdate() {
  let done = null;
  try { done = JSON.parse(fs.readFileSync(userFile('update.json'), 'utf8')); } catch { /* no update just now */ }
  fs.rmSync(userFile('update.json'), { force: true });
  const ok = !!done && done.to === app.getVersion();
  if (done) {
    updateNotice = { ok, version: String(done.to ?? '').slice(0, 20) };
    setTimeout(() => { updateNotice = null; sendAll(); }, 120e3);
  }
  // Only the update's own work folders: in the browser's data, or next to the program when that is another disk.
  const exe = process.execPath;
  const target = isMac ? path.resolve(exe, '..', '..', '..') : path.dirname(exe);
  for (const work of [path.join(app.getPath('userData'), 'updates'), path.join(path.dirname(target), '.quinvium-browser-update')]) {
    if (!fs.existsSync(work)) continue;
    setTimeout(() => {
      for (const name of ['previous', 'new', 'download']) fs.rm(path.join(work, name), { recursive: true, force: true }, () => {});
    }, ok ? 60e3 : 5e3);
  }
}

/** Opens the windows and tabs from before an update's restart. False when there were none. */
function restoreAfterUpdate() {
  let saved = null;
  try { saved = JSON.parse(fs.readFileSync(userFile('restore.json'), 'utf8')); } catch { return false; }
  fs.rmSync(userFile('restore.json'), { force: true });
  if (!saved || !Array.isArray(saved.windows) || !(Date.now() - Number(saved.at) < 30 * 60e3)) return false;
  let opened = 0;
  for (const entry of saved.windows.slice(0, 20)) {
    const urls = (Array.isArray(entry?.tabs) ? entry.tabs : []).map(String)
      .filter((u) => keepable(u) || /^quinvium:\/\/[a-z]+\//.test(u)).slice(0, 100);
    if (!urls.length) continue;
    const w = createWindow('normal', { url: urls[0] });
    for (const u of urls.slice(1)) newTab(w, u, { background: true });
    const active = w.order[Math.min(urls.length - 1, Math.max(0, Number(entry.active) || 0))];
    if (active) select(w, active);
    opened += 1;
  }
  return opened > 0;
}

onPage('page:update:status', 'settings', () => updateView());
onPage('page:update:check', 'settings', () => checkForUpdate({ manual: true }));
onPage('page:update:install', 'settings', (tab) => { installUpdate(tab.w); return updateView(); });

// A proxy of a VPN provider that asks for a name and password (HTTP and HTTPS proxies): answered twice at most.
let proxyLogins = 0;
let proxyLoginReset = 0;
app.on('login', (event, _wc, _details, authInfo, callback) => {
  if (!authInfo.isProxy) return;
  const s = settings();
  event.preventDefault();
  if (Date.now() > proxyLoginReset) { proxyLogins = 0; proxyLoginReset = Date.now() + 60_000; }
  proxyLogins += 1;
  if (s.proxy.mode !== 'custom' || !s.proxy.user || proxyLogins > 2) { callback(); return; }
  callback(s.proxy.user, proxySecret());
});

// ---- bookmarks ------------------------------------------------------------------------------------------
function toggleBookmark(w) {
  const tab = activeTab(w);
  if (!tab) return;
  const url = tab.view.webContents.getURL();
  if (!keepable(url)) return;
  const found = profile.bookmarks.find(url);
  if (found) profile.bookmarks.remove(found.id);
  else profile.bookmarks.add({ url, title: tab.title || display(url).short, icon: tab.favicon });
  sendAll();
}

function bookmarkMenu(w, id, x, y) {
  const b = profile.bookmarks.list().find((item) => item.id === id);
  if (!b) return;
  Menu.buildFromTemplate([
    { label: t('bm.open'), click: () => open(w, b.url) },
    { label: t('bm.openTab'), click: () => open(w, b.url, { newTabToo: true }) },
    { label: t('menu.newPrivate'), click: () => createWindow('private', { url: b.url }) },
    { label: t('menu.newTor'), click: () => createWindow('tor', { url: b.url }) },
    { type: 'separator' },
    { label: t('bm.delete'), click: () => { profile.bookmarks.remove(b.id); sendAll(); } },
    { label: t('menu.bookmarkManager'), click: () => open(w, 'quinvium://bookmarks/', { newTabToo: true }) },
  ]).popup({ window: w.win, x: Math.round(x), y: Math.round(y) });
}

// ---- menus ---------------------------------------------------------------------------------------------
function setTheme(theme) {
  nativeTheme.themeSource = theme;
  profile.settings.set({ theme });
}

function about(w) {
  dialog.showMessageBox(w?.win, {
    message: t('app.name'),
    detail: t('about.detail', { v: app.getVersion(), e: process.versions.electron, c: process.versions.chrome }),
    ...(fs.existsSync(ICON) ? { icon: ICON } : {}),
  });
}

const page = (name) => (_item, bw) => { const w = target(bw); open(w, `quinvium://${name}`, { newTabToo: true }); };
const onTab = (fn) => (_item, bw) => { const tab = activeTab(windowOfBrowser(bw) ?? lastFocused); if (tab) fn(tab.view.webContents, tab); };
const zoom = (step) => onTab((wc) => wc.setZoomLevel(step === 0 ? 0 : Math.max(-3, Math.min(5, wc.getZoomLevel() + step))));
const toggleBar = () => { profile.settings.set({ bookmarksBar: !settings().bookmarksBar }); appMenu(); sendAll(); };

function appMenu() {
  const template = [
    ...(isMac ? [{
      label: t('app.name'),
      submenu: [
        { label: t('menu.about'), click: (_i, bw) => about(windowOfBrowser(bw)) },
        { type: 'separator' },
        { label: t('menu.settings'), accelerator: 'Cmd+,', click: page('settings') },
        { label: t('menu.checkUpdates'), click: (_i, bw) => { page('settings/#updates')(_i, bw); checkForUpdate({ manual: true }); } },
        { type: 'separator' },
        { role: 'hide', label: t('menu.hide') },
        { role: 'hideOthers', label: t('menu.hideOthers') },
        { role: 'unhide', label: t('menu.showAll') },
        { type: 'separator' },
        { role: 'quit', label: t('menu.quit') },
      ],
    }] : []),
    {
      label: t('menu.file'),
      submenu: [
        { label: t('menu.newTab'), accelerator: 'CmdOrCtrl+T', click: (_i, bw) => { const w = target(bw); newTab(w, homeOf(w.kind)); } },
        { label: t('menu.newWindow'), accelerator: 'CmdOrCtrl+N', click: () => createWindow('normal') },
        { label: t('menu.newPrivate'), accelerator: 'Shift+CmdOrCtrl+N', click: () => createWindow('private') },
        { label: t('menu.newTor'), accelerator: 'Alt+CmdOrCtrl+N', click: () => createWindow('tor') },
        { type: 'separator' },
        { label: t('menu.openLocation'), accelerator: 'CmdOrCtrl+L', click: (_i, bw) => focusAddress(target(bw)) },
        { label: t('menu.closeTab'), accelerator: 'CmdOrCtrl+W', click: (_i, bw) => { const w = windowOfBrowser(bw); if (w?.activeId) closeTab(w.activeId); } },
        { label: t('menu.closeWindow'), accelerator: 'Shift+CmdOrCtrl+W', click: (_i, bw) => bw?.close() },
        ...(isMac ? [] : [
          { type: 'separator' },
          { label: t('menu.settings'), click: page('settings') },
          { type: 'separator' },
          { role: 'quit', label: t('menu.quit') },
        ]),
      ],
    },
    {
      label: t('menu.edit'),
      submenu: [
        { role: 'undo', label: t('menu.undo') },
        { role: 'redo', label: t('menu.redo') },
        { type: 'separator' },
        { role: 'cut', label: t('ctx.cut') },
        { role: 'copy', label: t('ctx.copy') },
        { role: 'paste', label: t('ctx.paste') },
        { role: 'selectAll', label: t('ctx.selectAll') },
      ],
    },
    {
      label: t('menu.view'),
      submenu: [
        { label: t('menu.reload'), accelerator: 'CmdOrCtrl+R', click: onTab((_wc, tab) => whenRouted(tab, (wc) => wc.reload())) },
        { label: t('menu.forceReload'), accelerator: 'Shift+CmdOrCtrl+R', click: onTab((_wc, tab) => whenRouted(tab, (wc) => wc.reloadIgnoringCache())) },
        { type: 'separator' },
        { label: t('menu.zoomIn'), accelerator: 'CmdOrCtrl+Plus', click: zoom(0.5) },
        { label: t('menu.zoomIn'), accelerator: 'CmdOrCtrl+=', click: zoom(0.5), visible: false, acceleratorWorksWhenHidden: true },
        { label: t('menu.zoomOut'), accelerator: 'CmdOrCtrl+-', click: zoom(-0.5) },
        { label: t('menu.zoomReset'), accelerator: 'CmdOrCtrl+0', click: zoom(0) },
        { type: 'separator' },
        { label: t('menu.bookmarksBar'), type: 'checkbox', checked: settings().bookmarksBar, accelerator: 'Shift+CmdOrCtrl+B', click: toggleBar },
        { label: t('menu.darkMode'), type: 'checkbox', checked: nativeTheme.shouldUseDarkColors, click: (item) => setTheme(item.checked ? 'dark' : 'light') },
        { role: 'togglefullscreen', label: t('menu.fullscreen') },
        { type: 'separator' },
        { label: t('menu.devtools'), accelerator: isMac ? 'Alt+Cmd+I' : 'Ctrl+Shift+I', click: onTab((wc) => wc.toggleDevTools()) },
      ],
    },
    {
      label: t('menu.history'),
      submenu: [
        { label: t('nav.back'), accelerator: 'CmdOrCtrl+[', click: onTab((_wc, tab) => whenRouted(tab, (wc) => wc.navigationHistory.goBack())) },
        { label: t('nav.forward'), accelerator: 'CmdOrCtrl+]', click: onTab((_wc, tab) => whenRouted(tab, (wc) => wc.navigationHistory.goForward())) },
        { label: t('nav.home'), accelerator: 'Shift+CmdOrCtrl+H', click: onTab((_wc, tab) => load(tab, homeOf(tab.w.kind))) },
        { type: 'separator' },
        { label: t('menu.showHistory'), accelerator: isMac ? 'Cmd+Y' : 'Ctrl+H', click: page('history') },
        { label: t('menu.clearData'), accelerator: isMac ? 'Shift+Cmd+Backspace' : 'Ctrl+Shift+Delete', click: page('history/#clear') },
      ],
    },
    {
      label: t('menu.bookmarks'),
      submenu: [
        { label: t('menu.bookmarkPage'), accelerator: 'CmdOrCtrl+D', click: (_i, bw) => toggleBookmark(target(bw)) },
        { label: t('menu.bookmarkManager'), accelerator: isMac ? 'Alt+Cmd+B' : 'Ctrl+Shift+O', click: page('bookmarks') },
        { label: t('menu.bookmarksBar'), type: 'checkbox', checked: settings().bookmarksBar, click: toggleBar },
      ],
    },
    {
      label: t('menu.wallet'),
      submenu: [{
        label: t('menu.toggleWallet'),
        accelerator: 'Shift+CmdOrCtrl+E',
        click: (_i, bw) => { const w = target(bw); if (w.kind === 'normal') setWallet(w, !(walletOpen && walletHost === w)); },
      }, { label: t('menu.trade'), click: (_i, bw) => openP2P(target(bw)) }],
    },
    {
      label: t('menu.window'),
      submenu: [
        { label: t('menu.nextTab'), accelerator: 'Ctrl+Tab', click: (_i, bw) => cycle(windowOfBrowser(bw), 1) },
        { label: t('menu.prevTab'), accelerator: 'Ctrl+Shift+Tab', click: (_i, bw) => cycle(windowOfBrowser(bw), -1) },
        { type: 'separator' },
        { role: 'minimize', label: t('menu.minimize') },
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        ...(isMac ? [] : [{ label: t('menu.about'), click: (_i, bw) => about(windowOfBrowser(bw)) }]),
        { label: t('menu.source'), click: (_i, bw) => open(target(bw), SOURCE, { newTabToo: true }) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function moreMenu(w, x, y) {
  const normal = w.kind === 'normal';
  Menu.buildFromTemplate([
    { label: t('menu.newTab'), accelerator: 'CmdOrCtrl+T', click: () => newTab(w, homeOf(w.kind)) },
    { label: t('menu.newWindow'), accelerator: 'CmdOrCtrl+N', click: () => createWindow('normal') },
    { label: t('menu.newPrivate'), accelerator: 'Shift+CmdOrCtrl+N', click: () => createWindow('private') },
    { label: t('menu.newTor'), accelerator: 'Alt+CmdOrCtrl+N', click: () => createWindow('tor') },
    { type: 'separator' },
    { label: t('menu.showHistory'), click: () => open(w, 'quinvium://history/', { newTabToo: true }) },
    { label: t('menu.bookmarkManager'), click: () => open(w, 'quinvium://bookmarks/', { newTabToo: true }) },
    { label: t('menu.clearData'), click: () => open(w, 'quinvium://history/#clear', { newTabToo: true }) },
    ...(normal ? [{ label: t('menu.toggleWallet'), accelerator: 'Shift+CmdOrCtrl+E', click: () => setWallet(w, !(walletOpen && walletHost === w)) }, { label: t('menu.trade'), click: () => openP2P(w) }] : []),
    { type: 'separator' },
    { label: t('menu.zoomIn'), click: zoom(0.5) },
    { label: t('menu.zoomOut'), click: zoom(-0.5) },
    { label: t('menu.zoomReset'), click: zoom(0) },
    { type: 'separator' },
    { label: t('menu.bookmarksBar'), type: 'checkbox', checked: settings().bookmarksBar, click: toggleBar },
    { label: t('menu.darkMode'), type: 'checkbox', checked: nativeTheme.shouldUseDarkColors, click: (item) => setTheme(item.checked ? 'dark' : 'light') },
    { type: 'separator' },
    { label: t('menu.settings'), click: () => open(w, 'quinvium://settings/', { newTabToo: true }) },
    { label: t('menu.checkUpdates'), click: () => { open(w, 'quinvium://settings/#updates', { newTabToo: true }); checkForUpdate({ manual: true }); } },
    { label: t('menu.about'), click: () => about(w) },
    { label: t('menu.source'), click: () => open(w, SOURCE, { newTabToo: true }) },
  ]).popup({ window: w.win, x: Math.round(x), y: Math.round(y) });
}

function contextMenu(tab, p) {
  const wc = tab.view.webContents;
  const { w } = tab;
  const items = [];
  const web = (u) => /^https?:\/\//i.test(u ?? '');
  if (web(p.linkURL)) {
    items.push(
      { label: t('ctx.openLinkTab'), click: () => open(w, p.linkURL, { newTabToo: true, background: true, after: tab.id }) },
      ...(w.kind === 'private' ? [] : [{ label: t('ctx.openLinkPrivate'), click: () => createWindow('private', { url: p.linkURL }) }]),
      ...(w.kind === 'tor' ? [] : [{ label: t('ctx.openLinkTor'), click: () => openInTor(p.linkURL) }]),
      { label: t('ctx.copyLink'), click: () => clipboard.writeText(p.linkURL) },
      { type: 'separator' },
    );
  }
  if (p.mediaType === 'image' && web(p.srcURL)) {
    items.push(
      { label: t('ctx.openImageTab'), click: () => open(w, p.srcURL, { newTabToo: true, background: true, after: tab.id }) },
      { label: t('ctx.copyImageAddress'), click: () => clipboard.writeText(p.srcURL) },
      { type: 'separator' },
    );
  }
  if (p.isEditable) {
    items.push(
      { role: 'cut', label: t('ctx.cut'), enabled: p.editFlags.canCut },
      { role: 'copy', label: t('ctx.copy'), enabled: p.editFlags.canCopy },
      { role: 'paste', label: t('ctx.paste'), enabled: p.editFlags.canPaste },
      { role: 'selectAll', label: t('ctx.selectAll') },
      { type: 'separator' },
    );
  } else if (p.selectionText?.trim()) {
    const text = p.selectionText.trim().replace(/\s+/g, ' ');
    items.push(
      { role: 'copy', label: t('ctx.copy') },
      { label: t('ctx.search', { text: text.length > 24 ? `${text.slice(0, 24)}…` : text }), click: () => newTab(w, `${SEARCH}${encodeURIComponent(text.slice(0, 500))}`, { after: tab.id }) },
      { type: 'separator' },
    );
  }
  items.push(
    { label: t('nav.back'), enabled: wc.navigationHistory.canGoBack(), click: () => whenRouted(tab, (c) => c.navigationHistory.goBack()) },
    { label: t('nav.forward'), enabled: wc.navigationHistory.canGoForward(), click: () => whenRouted(tab, (c) => c.navigationHistory.goForward()) },
    { label: t('nav.reload'), click: () => whenRouted(tab, (c) => c.reload()) },
    ...(keepable(wc.getURL()) ? [{ label: t('menu.bookmarkPage'), click: () => { if (activeTab(w) === tab) toggleBookmark(w); } }] : []),
    { type: 'separator' },
    { label: t('ctx.inspect'), click: () => wc.inspectElement(p.x, p.y) },
  );
  Menu.buildFromTemplate(items).popup({ window: w.win });
}

// ---- start ---------------------------------------------------------------------------------------------
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (e) => e.preventDefault());
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const w = lastOf('normal') ?? createWindow('normal');
    if (w.win.isMinimized()) w.win.restore();
    w.win.focus();
    for (const arg of argv.slice(1)) if (/^https?:\/\//i.test(arg)) open(w, arg, { newTabToo: true });
  });

  app.whenReady().then(() => {
    profile = createProfile({ dir: app.getPath('userData') });
    i18n.setLang(settings().language);
    nativeTheme.themeSource = ['light', 'dark', 'system'].includes(settings().theme) ? settings().theme : 'light';
    try {
      ({ ethers } = require(path.join(VENDOR, 'wallet', 'ethers.umd.min.js')));
    } catch {
      dialog.showErrorBox(t('app.name'), 'The shared wallet code is missing. Start the browser with "npm start", which copies it first.');
      app.quit();
      return;
    }
    if (isMac && !app.isPackaged && fs.existsSync(ICON)) app.dock?.setIcon(nativeImage.createFromPath(ICON));
    tor = createTor({ dir: path.join(app.getPath('userData'), 'tor'), fetch: (url, init) => net.fetch(url, init) });
    let lastTorState = null;
    tor.onChange((s) => {
      // A new port or a stopped Tor changes every route that uses it; progress only updates the windows.
      if (s.state !== lastTorState) { lastTorState = s.state; torCheck = null; applyProxies(); } else sendAll();
    });
    harden(session.defaultSession, ['clipboard-sanitized-write']);
    if (proxyMode() === 'tor') startTor();
    createWallet();
    nativeTheme.on('updated', () => {
      for (const w of windows.values()) {
        if (!isMac) w.win.setTitleBarOverlay(overlay(w.kind));
        w.win.setBackgroundColor(palette(w.kind).bg);
      }
      appMenu();
      sendAll();
    });
    appMenu();
    finishUpdate();
    const w = restoreAfterUpdate() ? lastOf('normal') : createWindow('normal');
    for (const arg of process.argv.slice(1)) if (/^https?:\/\//i.test(arg)) open(w, arg, { newTabToo: true });
    planUpdateCheck(UPDATE_FIRST);
  });

  app.on('window-all-closed', () => { if (!isMac) app.quit(); });
  app.on('activate', () => { if (!windows.size && app.isReady() && profile) createWindow('normal'); });
  app.on('will-quit', () => {
    profile?.flush();
    tor?.stop();
    if (walletView && !walletView.webContents.isDestroyed()) walletView.webContents.close();
  });
}

// Quinvium Browser: the main process. Every website runs sandboxed in its own view. The wallet runs in a separate view
// that websites cannot reach: a page only sends requests, the browser decides which site a request comes from, and the
// user approves everything sensitive in the wallet pane, which the page cannot draw over.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  app, BrowserWindow, Menu, WebContentsView, clipboard, dialog, ipcMain, nativeTheme, protocol, session, shell,
} = require('electron');
const { HOME, classify, display, pageMayOpen, SEARCH } = require('./shared/navigation.js');
const i18n = require('./shared/i18n.js');
const { createRpc } = require('./rpc.cjs');
const { createChain } = require('./chain.cjs');
const { createInternal } = require('./internal.cjs');

const t = (key, vars) => i18n.t(key, vars);
const isMac = process.platform === 'darwin';
const VENDOR = path.join(__dirname, 'vendor');
const ICON = path.join(VENDOR, 'icon.png');
const TOP = 88;                 // the tab strip and the toolbar, see ui/ui.css
const WALLET_WIDTH = 380;
const WEB = 'persist:web';      // websites
const WALLET = 'persist:wallet';

protocol.registerSchemesAsPrivileged([{ scheme: 'quinvium', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.enableSandbox();
// Websites see an ordinary Chromium browser: the Electron and app tokens make some sites refuse to work.
app.userAgentFallback = app.userAgentFallback
  .replace(/\(KHTML, like Gecko\) .*?Chrome\//, '(KHTML, like Gecko) Chrome/')
  .replace(/ Electron\/\S+/, '');

let win = null;
let walletView = null;
let walletReady = null;         // resolves when the wallet pane listens for requests
let walletOpen = false;
let walletForApproval = false;  // opened only for an approval, so it closes again afterwards
let walletStatus = {};
const tabs = new Map();         // id -> { id, view, title, favicon, loading, fullscreen }
let order = [];
let activeId = null;
let nextTabId = 1;

// ---- settings and files ----------------------------------------------------------------------------
const userFile = (name) => path.join(app.getPath('userData'), name);
function writeAtomic(file, text) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}
function loadSettings() {
  try { return JSON.parse(fs.readFileSync(userFile('settings.json'), 'utf8')); } catch { return {}; }
}
function saveSettings(change) {
  writeAtomic(userFile('settings.json'), JSON.stringify({ ...loadSettings(), ...change }, null, 1));
}

// ---- the window --------------------------------------------------------------------------------------
const palette = () => (nativeTheme.shouldUseDarkColors
  ? { bg: '#000000', strip: '#000000', text: '#f2f2f3' }
  : { bg: '#e9ebee', strip: '#e9ebee', text: '#101215' });
const overlay = () => ({ color: palette().strip, symbolColor: palette().text, height: 40 });

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 760,
    minHeight: 520,
    title: t('app.name'),
    backgroundColor: palette().bg,
    show: false,
    ...(fs.existsSync(ICON) ? { icon: ICON } : {}),
    ...(isMac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 13 } } : { titleBarStyle: 'hidden', titleBarOverlay: overlay() }),
    webPreferences: {
      preload: path.join(__dirname, 'preload-ui.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  const ui = win.webContents;
  ui.on('will-navigate', (e) => e.preventDefault());
  ui.setWindowOpenHandler(() => ({ action: 'deny' }));
  ui.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('resize', layout);
  win.on('closed', () => {
    for (const tab of tabs.values()) if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
    if (walletView && !walletView.webContents.isDestroyed()) walletView.webContents.close();
    win = null;
    walletView = null;
    walletReady = null;
    tabs.clear();
    order = [];
    activeId = null;
  });
  createWallet();
  newTab(HOME);
}

function layout() {
  if (!win || win.isDestroyed()) return;
  const [width, height] = win.getContentSize();
  const full = !!tabs.get(activeId)?.fullscreen;
  const top = full ? 0 : TOP;
  const side = walletOpen && !full ? Math.min(WALLET_WIDTH, Math.max(0, width - 360)) : 0;
  for (const tab of tabs.values()) {
    const on = tab.id === activeId;
    tab.view.setVisible(on);
    if (on) tab.view.setBounds({ x: 0, y: top, width: Math.max(0, width - side), height: Math.max(0, height - top) });
  }
  if (walletView) {
    walletView.setVisible(side > 0);
    if (side > 0) walletView.setBounds({ x: width - side, y: top, width: side, height: Math.max(0, height - top) });
  }
}

let statePending = false;
function sendState() {
  if (statePending) return;
  statePending = true;
  setImmediate(() => {
    statePending = false;
    if (win && !win.isDestroyed()) win.webContents.send('state', snapshot());
  });
}

function snapshot() {
  return {
    activeId,
    dark: nativeTheme.shouldUseDarkColors,
    wallet: { open: walletOpen, ...walletStatus },
    tabs: order.map((id) => {
      const tab = tabs.get(id);
      const wc = tab.view.webContents;
      const url = wc.getURL();
      const shown = display(url);
      return {
        id,
        url,
        display: shown,
        title: tab.title || shown.short || t('tab.new'),
        favicon: tab.favicon,
        loading: tab.loading,
        canGoBack: wc.navigationHistory.canGoBack(),
        canGoForward: wc.navigationHistory.canGoForward(),
      };
    }),
  };
}

const activeTab = () => tabs.get(activeId) ?? null;
const tabOf = (contents) => [...tabs.values()].find((tab) => tab.view.webContents === contents) ?? null;
/** The site of a page for the wallet: only websites. The browser's own pages never talk to the wallet. */
const originOf = (url) => {
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin;
  } catch { /* not a site */ }
  return null;
};

function focusAddress() {
  if (!win) return;
  win.webContents.focus();
  win.webContents.send('focus-address');
}

// ---- tabs --------------------------------------------------------------------------------------------
function newTab(url = HOME, { background = false, after = null } = {}) {
  if (!win) return null;
  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload-page.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      session: session.fromPartition(WEB),
      safeDialogs: true,               // a page cannot keep the user in a loop of alert() boxes
      autoplayPolicy: 'document-user-activation-required',
      spellcheck: false,               // the spell checker would download dictionaries from Google
    },
  });
  view.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#000000' : '#ffffff');
  const tab = { id: nextTabId++, view, title: '', favicon: null, loading: true, fullscreen: false, typed: null };
  tabs.set(tab.id, tab);
  const at = after != null ? order.indexOf(after) + 1 : order.length;
  order.splice(at > 0 ? at : order.length, 0, tab.id);
  win.contentView.addChildView(view);
  view.setVisible(false);
  wireTab(tab);
  view.webContents.loadURL(url).catch(() => { /* did-fail-load shows the error */ });
  if (background) { layout(); sendState(); } else select(tab.id);
  return tab;
}

function select(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  activeId = id;
  layout();
  sendState();
  if (display(tab.view.webContents.getURL()).kind === 'home' || !tab.view.webContents.getURL()) focusAddress();
  else tab.view.webContents.focus();
}

function closeTab(id) {
  const tab = tabs.get(id);
  if (!tab) return;
  const index = order.indexOf(id);
  order = order.filter((x) => x !== id);
  tabs.delete(id);
  for (const [callId, call] of calls) if (call.tabId === id) calls.delete(callId);   // an answer for a closed tab goes nowhere
  win?.contentView.removeChildView(tab.view);
  tab.view.webContents.close();
  if (!order.length) { win?.close(); return; }
  if (activeId === id) select(order[Math.min(index, order.length - 1)]);
  else sendState();
}

function cycle(step) {
  if (order.length < 2) return;
  const i = order.indexOf(activeId);
  select(order[(i + step + order.length) % order.length]);
}

function go(input) {
  const target = classify(input);
  if (!target) return;
  const tab = activeTab() ?? newTab(HOME);
  // A typed word that only looks like a domain (node.js) is searched for when no such site exists.
  const text = input.trim();
  tab.typed = target.kind === 'web' && !/^https?:\/\//i.test(text) ? { url: target.url, text } : null;
  tab.view.webContents.loadURL(target.url).catch(() => {});
  tab.view.webContents.focus();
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
    if (/^0x[0-9a-fA-F]{40}$/.test(to)) openSend(to, /^\d{1,12}(\.\d{1,18})?$/.test(value) ? value : '');
    return;
  }
  // One compose window at a time: a page cannot open dozens of them.
  if (u.protocol === 'mailto:' && Date.now() - lastMail > 5000) {
    lastMail = Date.now();
    shell.openExternal(u.href).catch(() => {});
  }
}

function wireTab(tab) {
  const wc = tab.view.webContents;
  wc.on('page-title-updated', (_e, title) => { tab.title = title; sendState(); });
  wc.on('page-favicon-updated', (_e, icons) => {
    tab.favicon = icons.find((u) => /^https:\/\//.test(u) || /^data:image\/(png|x-icon|vnd\.microsoft\.icon|gif|webp|jpeg);base64,/.test(u)) ?? null;
    sendState();
  });
  wc.on('did-start-loading', () => { tab.loading = true; sendState(); });
  wc.on('did-stop-loading', () => { tab.loading = false; sendState(); });
  wc.on('did-navigate', () => { tab.favicon = null; sendState(); });
  wc.on('did-navigate-in-page', () => sendState());
  wc.on('did-fail-load', (_e, code, reason, url, isMainFrame) => {
    // -3: the load was replaced by another one, which is not an error.
    if (!isMainFrame || code === -3 || String(url).startsWith('quinvium:')) return;
    if (code === -105 && tab.typed?.url === url) {      // ERR_NAME_NOT_RESOLVED
      const { text } = tab.typed;
      tab.typed = null;
      wc.loadURL(`${SEARCH}${encodeURIComponent(text)}`).catch(() => {});
      return;
    }
    const query = new URLSearchParams({ url, code: String(code), reason: String(reason).slice(0, 200) });
    wc.loadURL(`quinvium://error/?${query}`).catch(() => {});
  });
  // A page (a link, a script, a form or a redirect) may open only websites; the browser's own pages and other
  // schemes open only from the address bar or from the browser's own pages.
  wc.on('will-frame-navigate', (e) => {
    if (pageMayOpen(e.url, wc.getURL(), { mainFrame: e.isMainFrame })) return;
    e.preventDefault();
    if (e.isMainFrame) special(e.url, tab);
  });
  wc.on('will-redirect', (e) => {
    try {
      const to = new URL(e.url);
      if (to.protocol !== 'http:' && to.protocol !== 'https:') e.preventDefault();
    } catch { e.preventDefault(); }
  });
  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (/^https?:\/\//i.test(url)) newTab(url, { background: disposition === 'background-tab', after: tab.id });
    return { action: 'deny' };
  });
  wc.on('context-menu', (_e, params) => contextMenu(tab, params));
  wc.on('enter-html-full-screen', () => { tab.fullscreen = true; layout(); });
  wc.on('leave-html-full-screen', () => { tab.fullscreen = false; layout(); });
}

// ---- the wallet pane -----------------------------------------------------------------------------------
function createWallet() {
  walletView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload-wallet.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      session: session.fromPartition(WALLET),
      backgroundThrottling: false,     // the automatic lock and pending approvals keep their time while hidden
      spellcheck: false,
    },
  });
  walletView.setBackgroundColor('#0e0f11');
  walletView.setVisible(false);
  win.contentView.addChildView(walletView);
  const wc = walletView.webContents;
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) newTab(url);
    return { action: 'deny' };
  });
  let ready;
  walletReady = new Promise((resolve) => { ready = resolve; });
  walletReady.resolve = ready;
  wc.loadFile(path.join(__dirname, 'wallet', 'index.html'));
}

function setWallet(open, forApproval = false) {
  walletOpen = open;
  walletForApproval = open && forApproval;
  layout();
  sendState();
  if (!walletView) return;
  walletView.webContents.send('wallet:panel', open);
  if (open) walletView.webContents.focus();
  else activeTab()?.view.webContents.focus();
}

function openSend(to, value) {
  setWallet(true);
  walletView?.webContents.send('wallet:send', { to, value });
}

const fromUi = (e) => !!win && e.sender === win.webContents;
const fromWallet = (e) => !!walletView && e.sender === walletView.webContents;

ipcMain.on('ui:ready', (e) => { if (fromUi(e)) sendState(); });
ipcMain.on('tab:new', (e) => { if (fromUi(e)) newTab(HOME); });
ipcMain.on('tab:close', (e, id) => { if (fromUi(e)) closeTab(Number(id)); });
ipcMain.on('tab:select', (e, id) => { if (fromUi(e)) select(Number(id)); });
ipcMain.on('nav:go', (e, input) => { if (fromUi(e)) go(String(input ?? '').slice(0, 8192)); });
ipcMain.on('nav', (e, action) => {
  if (!fromUi(e)) return;
  const wc = activeTab()?.view.webContents;
  if (!wc) return;
  if (action === 'back') wc.navigationHistory.goBack();
  else if (action === 'forward') wc.navigationHistory.goForward();
  else if (action === 'reload') wc.reload();
  else if (action === 'stop') wc.stop();
  else if (action === 'home') wc.loadURL(HOME).catch(() => {});
});
ipcMain.on('wallet:toggle', (e) => { if (fromUi(e)) setWallet(!walletOpen); });
ipcMain.on('theme:toggle', (e) => { if (fromUi(e)) setTheme(nativeTheme.shouldUseDarkColors ? 'light' : 'dark'); });
ipcMain.on('menu:open', (e, x, y) => { if (fromUi(e)) moreMenu(Number(x) || 0, Number(y) || 0); });

// The encrypted vault is kept in the browser's own folder, readable only by the user.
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

// Requests from websites. The site is taken from the frame that sent the request, never from the request itself.
const calls = new Map();
let nextCall = 1;
ipcMain.handle('wallet:request', async (e, request) => {
  const tab = tabOf(e.sender);
  const frame = e.senderFrame;
  const main = e.sender.mainFrame;
  const origin = frame ? originOf(frame.url) : null;
  if (!tab || !frame || frame.processId !== main.processId || frame.routingId !== main.routingId || !origin) {
    return { error: { code: 4100, message: 'This page has no access to the wallet' } };
  }
  const method = request?.method;
  if (typeof method !== 'string' || !method || method.length > 128) return { error: { code: -32600, message: 'Invalid request' } };
  const params = request.params ?? [];
  await walletReady;
  if (!walletView) return { error: { code: 4900, message: 'The wallet is not available' } };
  return new Promise((resolve) => {
    const id = nextCall++;
    calls.set(id, { resolve, tabId: tab.id });
    walletView.webContents.send('wallet:request', { id, origin, method, params });
  });
});

ipcMain.on('wallet:answer', (e, m) => {
  if (!fromWallet(e) || !m || typeof m !== 'object') return;
  if (typeof m.event === 'string') {
    for (const tab of tabs.values()) {
      if (originOf(tab.view.webContents.getURL()) === m.origin) tab.view.webContents.send('wallet:event', { event: m.event, data: m.data });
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

// An approval: the pane opens and the tab of the site that asks comes to the front, so the user sees who asks.
ipcMain.on('wallet:show', (e, origin) => {
  if (!fromWallet(e)) return;
  const asking = [...calls.values()].reverse().map((c) => tabs.get(c.tabId)).find((tab) => tab && originOf(tab.view.webContents.getURL()) === origin);
  if (asking && asking.id !== activeId) select(asking.id);
  if (!walletOpen) setWallet(true, true);
  else walletView.webContents.focus();
  if (win?.isMinimized()) win.restore();
});
ipcMain.on('wallet:done', (e) => { if (fromWallet(e) && walletForApproval) setWallet(false); });
ipcMain.on('wallet:open-tab', (e, url) => { if (fromWallet(e) && /^https:\/\//i.test(String(url))) newTab(String(url)); });
ipcMain.on('wallet:status', (e, s) => {
  if (!fromWallet(e) || !s || typeof s !== 'object') return;
  walletStatus = {
    initialized: !!s.initialized,
    unlocked: !!s.unlocked,
    address: /^0x[0-9a-fA-F]{40}$/.test(s.address ?? '') ? s.address : null,
    balance: /^0x[0-9a-fA-F]{1,64}$/.test(s.balance ?? '') ? s.balance : null,
    symbol: typeof s.symbol === 'string' ? s.symbol.slice(0, 8) : 'QU',
  };
  sendState();
});

// ---- menus ---------------------------------------------------------------------------------------------
function setTheme(theme) {
  nativeTheme.themeSource = theme;
  saveSettings({ theme });
}

function about() {
  dialog.showMessageBox(win, {
    message: t('app.name'),
    detail: t('about.detail', { v: app.getVersion(), e: process.versions.electron, c: process.versions.chrome }),
    ...(fs.existsSync(ICON) ? { icon: ICON } : {}),
  });
}

const onTab = (fn) => () => { const tab = activeTab(); if (tab) fn(tab.view.webContents); };
const zoom = (step) => onTab((wc) => wc.setZoomLevel(step === 0 ? 0 : Math.max(-3, Math.min(5, wc.getZoomLevel() + step))));

function appMenu() {
  const template = [
    ...(isMac ? [{
      label: t('app.name'),
      submenu: [
        { label: t('menu.about'), click: about },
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
        { label: t('menu.newTab'), accelerator: 'CmdOrCtrl+T', click: () => (win ? newTab(HOME) : createWindow()) },
        { label: t('menu.openLocation'), accelerator: 'CmdOrCtrl+L', click: focusAddress },
        { label: t('menu.closeTab'), accelerator: 'CmdOrCtrl+W', click: () => activeId && closeTab(activeId) },
        ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: t('menu.quit') }]),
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
        { label: t('menu.reload'), accelerator: 'CmdOrCtrl+R', click: onTab((wc) => wc.reload()) },
        { label: t('menu.forceReload'), accelerator: 'Shift+CmdOrCtrl+R', click: onTab((wc) => wc.reloadIgnoringCache()) },
        { type: 'separator' },
        { label: t('menu.zoomIn'), accelerator: 'CmdOrCtrl+Plus', click: zoom(0.5) },
        { label: t('menu.zoomIn'), accelerator: 'CmdOrCtrl+=', click: zoom(0.5), visible: false, acceleratorWorksWhenHidden: true },
        { label: t('menu.zoomOut'), accelerator: 'CmdOrCtrl+-', click: zoom(-0.5) },
        { label: t('menu.zoomReset'), accelerator: 'CmdOrCtrl+0', click: zoom(0) },
        { type: 'separator' },
        { label: t('menu.darkMode'), type: 'checkbox', checked: nativeTheme.shouldUseDarkColors, click: (item) => setTheme(item.checked ? 'dark' : 'light') },
        { role: 'togglefullscreen', label: t('menu.fullscreen') },
        { type: 'separator' },
        { label: t('menu.devtools'), accelerator: isMac ? 'Alt+Cmd+I' : 'Ctrl+Shift+I', click: onTab((wc) => wc.toggleDevTools()) },
      ],
    },
    {
      label: t('menu.history'),
      submenu: [
        { label: t('nav.back'), accelerator: 'CmdOrCtrl+[', click: onTab((wc) => wc.navigationHistory.goBack()) },
        { label: t('nav.forward'), accelerator: 'CmdOrCtrl+]', click: onTab((wc) => wc.navigationHistory.goForward()) },
        { label: t('nav.home'), accelerator: 'Shift+CmdOrCtrl+H', click: onTab((wc) => wc.loadURL(HOME).catch(() => {})) },
      ],
    },
    {
      label: t('menu.wallet'),
      submenu: [{ label: t('menu.toggleWallet'), accelerator: 'Shift+CmdOrCtrl+E', click: () => setWallet(!walletOpen) }],
    },
    {
      label: t('menu.window'),
      submenu: [
        { label: t('menu.nextTab'), accelerator: 'Ctrl+Tab', click: () => cycle(1) },
        { label: t('menu.prevTab'), accelerator: 'Ctrl+Shift+Tab', click: () => cycle(-1) },
        { type: 'separator' },
        { role: 'minimize', label: t('menu.minimize') },
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        ...(isMac ? [] : [{ label: t('menu.about'), click: about }]),
        { label: t('menu.source'), click: () => newTab('https://github.com/Lakylife/quinvium/tree/main/packages/browser') },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function moreMenu(x, y) {
  Menu.buildFromTemplate([
    { label: t('menu.newTab'), accelerator: 'CmdOrCtrl+T', click: () => newTab(HOME) },
    { label: t('menu.toggleWallet'), accelerator: 'Shift+CmdOrCtrl+E', click: () => setWallet(!walletOpen) },
    { type: 'separator' },
    { label: t('menu.zoomIn'), click: zoom(0.5) },
    { label: t('menu.zoomOut'), click: zoom(-0.5) },
    { label: t('menu.zoomReset'), click: zoom(0) },
    { type: 'separator' },
    { label: t('menu.darkMode'), type: 'checkbox', checked: nativeTheme.shouldUseDarkColors, click: (item) => setTheme(item.checked ? 'dark' : 'light') },
    { type: 'separator' },
    { label: t('menu.about'), click: about },
    { label: t('menu.source'), click: () => newTab('https://github.com/Lakylife/quinvium/tree/main/packages/browser') },
  ]).popup({ window: win, x: Math.round(x), y: Math.round(y) });
}

function contextMenu(tab, p) {
  const wc = tab.view.webContents;
  const items = [];
  const web = (u) => /^https?:\/\//i.test(u ?? '');
  if (web(p.linkURL)) {
    items.push(
      { label: t('ctx.openLinkTab'), click: () => newTab(p.linkURL, { background: true, after: tab.id }) },
      { label: t('ctx.copyLink'), click: () => clipboard.writeText(p.linkURL) },
      { type: 'separator' },
    );
  }
  if (p.mediaType === 'image' && web(p.srcURL)) {
    items.push(
      { label: t('ctx.openImageTab'), click: () => newTab(p.srcURL, { background: true, after: tab.id }) },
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
      { label: t('ctx.search', { text: text.length > 24 ? `${text.slice(0, 24)}…` : text }), click: () => newTab(`${SEARCH}${encodeURIComponent(text.slice(0, 500))}`, { after: tab.id }) },
      { type: 'separator' },
    );
  }
  items.push(
    { label: t('nav.back'), enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
    { label: t('nav.forward'), enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
    { label: t('nav.reload'), click: () => wc.reload() },
    { type: 'separator' },
    { label: t('ctx.inspect'), click: () => wc.inspectElement(p.x, p.y) },
  );
  Menu.buildFromTemplate(items).popup({ window: win });
}

// ---- sessions and start ------------------------------------------------------------------------------
/** Permissions are refused unless listed: no camera, microphone, location, notifications or devices in this prototype. */
function harden(ses, allowed) {
  ses.setSpellCheckerEnabled(false);   // it would download dictionaries from Google's servers
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.includes(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => allowed.includes(permission));
  ses.setDevicePermissionHandler(() => false);
}

app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (e) => e.preventDefault());
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (!win) createWindow();
    if (win.isMinimized()) win.restore();
    win.focus();
    for (const arg of argv.slice(1)) if (/^https?:\/\//i.test(arg)) newTab(arg);
  });

  app.whenReady().then(() => {
    i18n.setLang(app.getPreferredSystemLanguages?.() ?? [app.getLocale()]);
    nativeTheme.themeSource = ['light', 'dark', 'system'].includes(loadSettings().theme) ? loadSettings().theme : 'light';
    let ethers;
    try {
      ({ ethers } = require(path.join(VENDOR, 'wallet', 'ethers.umd.min.js')));
    } catch {
      dialog.showErrorBox(t('app.name'), 'The shared wallet code is missing. Start the browser with "npm start", which copies it first.');
      app.quit();
      return;
    }
    const chain = createChain({ rpc: createRpc(), ethers });
    const internal = createInternal({
      dirs: { pages: path.join(__dirname, 'pages'), shared: path.join(__dirname, 'shared'), fonts: path.join(VENDOR, 'fonts') },
      chain,
      version: app.getVersion(),
    });
    session.fromPartition(WEB).protocol.handle('quinvium', internal.handle);
    harden(session.defaultSession, ['clipboard-sanitized-write']);
    harden(session.fromPartition(WEB), ['clipboard-sanitized-write', 'fullscreen', 'pointerLock']);
    harden(session.fromPartition(WALLET), ['clipboard-sanitized-write']);
    nativeTheme.on('updated', () => {
      if (win && !isMac) win.setTitleBarOverlay(overlay());
      win?.setBackgroundColor(palette().bg);
      appMenu();
      sendState();
    });
    appMenu();
    createWindow();
    for (const arg of process.argv.slice(1)) if (/^https?:\/\//i.test(arg)) newTab(arg);
  });

  app.on('window-all-closed', () => { if (!isMac) app.quit(); });
  app.on('activate', () => { if (!win && app.isReady()) createWindow(); });
}

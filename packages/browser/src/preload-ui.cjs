// The browser window's only interface to the main process: tabs, navigation, bookmarks and the wallet button.
// No files, no keys.
const { contextBridge, ipcRenderer } = require('electron');

const send = (channel, ...args) => ipcRenderer.send(channel, ...args);
// The language chosen in Settings, before the window's script fills in its texts.
contextBridge.exposeInMainWorld('quLang', String(ipcRenderer.sendSync('lang:get') ?? 'en'));
contextBridge.exposeInMainWorld('qb', {
  platform: process.platform,
  ready: () => send('ui:ready'),
  newTab: () => send('tab:new'),
  closeTab: (id) => send('tab:close', id),
  selectTab: (id) => send('tab:select', id),
  go: (input) => send('nav:go', String(input ?? '')),
  nav: (action) => send('nav', action),
  toggleWallet: () => send('wallet:toggle'),
  toggleTheme: () => send('theme:toggle'),
  menu: (x, y) => send('menu:open', x, y),
  toggleBookmark: () => send('bookmark:toggle'),
  openBookmark: (id, how) => send('bookmark:open', id, how),
  bookmarkMenu: (id, x, y) => send('bookmark:menu', id, x, y),
  openConnection: () => send('connection:open'),
  update: () => send('update:click'),
  onState: (fn) => ipcRenderer.on('state', (_e, state) => fn(state)),
  onFocusAddress: (fn) => ipcRenderer.on('focus-address', () => fn()),
});

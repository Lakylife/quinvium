// The wallet pane's interface to the main process: its encrypted vault file, requests from websites (with the site
// already determined by the browser) and the pane's place in the window.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browserWallet', {
  // The browser has one language: the wallet starts in it and follows a change made in either place.
  lang: String(ipcRenderer.sendSync('lang:get') ?? 'en'),
  setLang: (code) => ipcRenderer.send('wallet:lang', String(code ?? '')),
  onLang: (fn) => ipcRenderer.on('lang', (_e, code) => fn(code)),
  load: () => ipcRenderer.invoke('wallet:load'),
  save: (data) => ipcRenderer.invoke('wallet:save', data),
  ready: () => ipcRenderer.send('wallet:ready'),
  answer: (message) => ipcRenderer.send('wallet:answer', message),
  show: (origin) => ipcRenderer.send('wallet:show', origin),
  done: () => ipcRenderer.send('wallet:done'),
  status: (status) => ipcRenderer.send('wallet:status', status),
  openTab: (url) => ipcRenderer.send('wallet:open-tab', url),
  onRequest: (fn) => ipcRenderer.on('wallet:request', (_e, request) => fn(request)),
  onPanel: (fn) => ipcRenderer.on('wallet:panel', (_e, open) => fn(open)),
  onSend: (fn) => ipcRenderer.on('wallet:send', (_e, draft) => fn(draft)),
});

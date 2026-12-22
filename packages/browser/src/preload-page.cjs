// The wallet for websites: an EIP-1193 provider under window.quinvium and window.ethereum, announced by EIP-6963.
// It is created in the page's own world, so libraries use it like any other wallet, but it only relays requests:
// the keys and every approval stay in the browser's wallet pane, and the browser determines which site a request
// comes from, not the page. Frames inside a page get no wallet, and neither do private and Tor windows: there a
// website would learn that a wallet is installed, or link the visit to an address.
// The browser's own pages (quinvium://) get window.quinviumPage instead: history, bookmarks and settings. Only the P2P
// page trades, so it gets the wallet like a website and nothing else.
const { contextBridge, ipcRenderer } = require('electron');

// The kind of window, set by the browser for every tab (additionalArguments); without it, no wallet.
const KIND = (process.argv.find((a) => a.startsWith('--quinvium-window=')) ?? '').split('=')[1] || 'unknown';

const listeners = new Set();
ipcRenderer.on('wallet:event', (_e, m) => {
  for (const fn of listeners) fn(m?.event, m?.data);
});

const bridge = {
  request: (method, params) => ipcRenderer.invoke('wallet:request', { method, params }),
  subscribe: (fn) => { listeners.add(fn); },
};

// The same name, icon and rdns as the Quinvium Wallet extension, so pages recognise it the same way.
// The Quinvium logo (yellow Q on dark), the same as the Explorer and website favicon.
const ICON = "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Crect x=%220%22 y=%220%22 width=%2264%22 height=%2264%22 rx=%2214.4%22 fill=%22%230B1622%22/%3E%3Cpath transform=%22translate%287.13 7.13%29 scale%280.78%29%22 d=%22M26.33 36.92L28.75 39.63L37.24 48.48L46.52 58.68L58.57 58.68L46.87 45.48L40.38 38.28L39.46 37.49L38.88 37.14L38.03 36.92L30.54 36.92L30.47 36.85L30.32 36.92L28.9 36.92L28.83 36.85L28.68 36.92ZM32.39 2.75L30.75 2.75L30.04 2.89L29.04 3.18L28.04 3.68L18.55 9.88L8.64 16.59L7.71 17.23L7.21 17.8L6.57 18.66L5.78 20.16L5.64 20.73L5.43 21.8L5.43 42.42L5.71 43.99L6.35 45.55L6.99 46.41L8.28 47.7L15.34 52.4L27.4 60.39L28.54 60.96L29.9 61.25L32.04 61.18L32.89 60.96L34.1 60.39L41.31 55.19L35.82 49.05L35.6 49.12L32.61 51.26L31.82 51.69L31.46 51.83L30.47 51.83L29.61 51.48L21.26 45.77L15.98 42.27L15.27 41.49L14.84 40.63L14.56 39.56L14.56 25.15L14.7 24.51L15.06 23.65L15.34 23.3L16.2 22.44L26.33 15.73L30.39 13.02L31.39 12.74L31.82 12.74L32.61 12.95L34.89 14.38L38.6 16.95L46.09 21.94L47.37 23.08L47.73 23.8L47.94 24.87L47.94 40.2L47.73 41.42L47.37 42.13L46.52 42.92L51.94 48.98L52.08 49.19L52.23 49.19L54.51 47.62L55.36 46.98L55.94 46.41L56.86 44.98L57.15 44.2L57.43 42.7L57.43 21.8L57.22 20.59L56.93 19.66L56.36 18.59L55.79 17.8L54.94 16.95L53.22 15.73L38.88 6.1L34.68 3.46L33.82 3.04Z%22 fill=%22%23FFCD02%22/%3E%3C/svg%3E";

/** Runs in the page's world. It must not use anything from this file: Electron copies only its source text. */
function install(bridge, info) {
  if (window.quinvium) return;
  const handlers = new Map();
  let chainId = null;
  let accounts = [];
  const emit = (event, ...args) => {
    for (const fn of [...(handlers.get(event) ?? [])]) {
      try { fn(...args); } catch (e) { console.error(e); }
    }
  };
  bridge.subscribe((event, data) => {
    if (event === 'chainChanged') chainId = data;
    if (event === 'accountsChanged') accounts = Array.isArray(data) ? data : [];
    emit(event, data);
  });
  // A plain error with the wallet's code: pages react to 4001 (rejected) and the contract's error data.
  const failure = (error) => Object.assign(new Error(error?.message || 'Request failed'), { code: error?.code ?? -32603, data: error?.data });

  const provider = {
    isQuinvium: true,
    isAether: true,
    isMetaMask: false,
    get chainId() { return chainId; },
    get selectedAddress() { return accounts[0] ?? null; },
    isConnected: () => true,
    async request(args) {
      if (!args || typeof args !== 'object' || typeof args.method !== 'string') {
        throw Object.assign(new Error('Invalid request'), { code: -32600 });
      }
      const answer = await bridge.request(args.method, args.params ?? []);
      if (!answer || answer.error) throw failure(answer?.error);
      if (args.method === 'eth_chainId') chainId = answer.result;
      if (args.method === 'eth_accounts' || args.method === 'eth_requestAccounts') accounts = Array.isArray(answer.result) ? answer.result : [];
      return answer.result;
    },
    enable() { return provider.request({ method: 'eth_requestAccounts' }); },
    // Older libraries: send(method, params), send(payload, callback) and sendAsync(payload, callback).
    sendAsync(payload, callback) {
      provider.request({ method: payload?.method, params: payload?.params }).then(
        (result) => callback(null, { id: payload.id, jsonrpc: '2.0', result }),
        (error) => callback(error, { id: payload?.id, jsonrpc: '2.0', error: { code: error.code, message: error.message } }),
      );
    },
    send(a, b) {
      if (typeof a === 'string') return provider.request({ method: a, params: b });
      if (typeof b === 'function') return provider.sendAsync(a, b);
      return provider.request(a);
    },
    on(event, fn) {
      if (typeof fn !== 'function') return provider;
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(fn);
      return provider;
    },
    once(event, fn) {
      const wrap = (...args) => { provider.removeListener(event, wrap); fn(...args); };
      return provider.on(event, wrap);
    },
    removeListener(event, fn) { handlers.get(event)?.delete(fn); return provider; },
    off(event, fn) { return provider.removeListener(event, fn); },
    removeAllListeners(event) {
      if (event === undefined) handlers.clear();
      else handlers.delete(event);
      return provider;
    },
  };

  // window.quinvium cannot be replaced by a script on the page; window.ethereum can, as with other wallets.
  for (const key of ['quinvium', 'quintium', 'aether']) Object.defineProperty(window, key, { value: provider, writable: false, configurable: false });
  if (!window.ethereum) window.ethereum = provider;

  const detail = Object.freeze({ info: Object.freeze(info), provider });
  const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail }));
  window.addEventListener('eip6963:requestProvider', announce);
  announce();
}

// crypto.randomUUID exists only on https pages; the wallet is offered on http pages too (a node or dApp on this computer).
function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Tor windows: WebRTC could connect around Tor and show the computer's own address, so pages do not get it. */
function noWebRtc() {
  for (const key of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCSessionDescription', 'RTCIceCandidate']) {
    try { delete window[key]; } catch { /* not there */ }
  }
  try { if (navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: undefined }); } catch { /* fine */ }
}

const web = location.protocol === 'https:' || location.protocol === 'http:';
const p2p = location.protocol === 'quinvium:' && location.host === 'p2p';
// Only websites and the P2P page in normal windows get a wallet; the browser's other pages show chain data without one.
if ((web || p2p) && KIND === 'normal') {
  contextBridge.executeInMainWorld({
    func: install,
    args: [bridge, { uuid: uuid(), name: 'Quinvium Wallet', icon: ICON, rdns: 'org.aether.wallet' }],
  });
}
if (web && KIND === 'tor') contextBridge.executeInMainWorld({ func: noWebRtc });

// The language chosen in Settings; websites never get it.
if (location.protocol === 'quinvium:') contextBridge.exposeInMainWorld('quLang', String(ipcRenderer.sendSync('lang:get') ?? 'en'));
if (location.protocol === 'quinvium:' && !p2p) {
  const call = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
  contextBridge.exposeInMainWorld('quinviumPage', {
    info: () => call('page:info'),
    history: {
      list: (query) => call('page:history:list', query),
      remove: (ids) => call('page:history:remove', ids),
    },
    clear: (what) => call('page:clear', what),
    bookmarks: {
      list: () => call('page:bookmarks:list'),
      update: (id, change) => call('page:bookmarks:update', id, change),
      remove: (id) => call('page:bookmarks:remove', id),
      move: (id, to) => call('page:bookmarks:move', id, to),
    },
    settings: {
      get: () => call('page:settings:get'),
      set: (change) => call('page:settings:set', change),
    },
    updates: {
      status: () => call('page:update:status'),
      check: () => call('page:update:check'),
      install: () => call('page:update:install'),
    },
    tor: {
      status: () => call('page:tor:status'),
      start: () => call('page:tor:start'),
      check: () => call('page:tor:check'),
      downloadPage: () => call('page:tor:download-page'),
    },
  });
}

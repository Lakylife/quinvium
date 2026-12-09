// The wallet for websites: an EIP-1193 provider under window.quinvium and window.ethereum, announced by EIP-6963.
// It is created in the page's own world, so libraries use it like any other wallet, but it only relays requests:
// the keys and every approval stay in the browser's wallet pane, and the browser determines which site a request
// comes from, not the page. Frames inside a page get no wallet.
const { contextBridge, ipcRenderer } = require('electron');

const listeners = new Set();
ipcRenderer.on('wallet:event', (_e, m) => {
  for (const fn of listeners) fn(m?.event, m?.data);
});

const bridge = {
  request: (method, params) => ipcRenderer.invoke('wallet:request', { method, params }),
  subscribe: (fn) => { listeners.add(fn); },
};

// The same name, icon and rdns as the Quinvium Wallet extension, so pages recognise it the same way.
const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3ClinearGradient id='g' x1='12' y1='6' x2='52' y2='58' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0' stop-color='%23FBE3A0'/%3E%3Cstop offset='.5' stop-color='%23E8B44A'/%3E%3Cstop offset='1' stop-color='%23A9751A'/%3E%3C/linearGradient%3E%3Cpath d='M32 3 57 17.5v29L32 61 7 46.5v-29z' fill='url(%23g)'/%3E%3Cpath d='M32 13.5 47 47h-8l-2.700-6.400H27.700L25 47h-8zM32 26l-2.100 7.800h4.200z' fill='%231B1405' fill-rule='evenodd'/%3E%3C/svg%3E";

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

// Only websites get a wallet; the browser's own pages show chain data without one.
if (location.protocol === 'https:' || location.protocol === 'http:') contextBridge.executeInMainWorld({
  func: install,
  args: [bridge, { uuid: uuid(), name: 'Quinvium Wallet', icon: ICON, rdns: 'org.aether.wallet' }],
});

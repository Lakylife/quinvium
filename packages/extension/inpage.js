// EIP-1193 and EIP-6963 provider on the page. It knows no keys; it only relays requests.
(() => {
  if (window.quinvium || window.quintium || window.aether) return;
  const pending = new Map();
  const listeners = new Map();
  let nextId = 1;
  let chainId = null;
  let accounts = [];

  const emit = (event, ...args) => { for (const fn of listeners.get(event) ?? []) { try { fn(...args); } catch (e) { console.error(e); } } };

  const provider = {
    isAether: true,
    isMetaMask: false,
    get chainId() { return chainId; },
    get selectedAddress() { return accounts[0] ?? null; },
    isConnected: () => true,
    request({ method, params }) {
      if (typeof method !== 'string') return Promise.reject(Object.assign(new Error('Invalid request'), { code: -32600 }));
      return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        window.postMessage({ source: 'aether-inpage', id, method, params: params ?? [] }, window.location.origin);
      });
    },
    enable() { return this.request({ method: 'eth_requestAccounts' }); },
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return this;
    },
    removeListener(event, fn) { listeners.get(event)?.delete(fn); return this; },
  };

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.source !== 'aether-content') return;
    const m = e.data;
    if (m.event) {
      if (m.event === 'chainChanged') chainId = m.data;
      if (m.event === 'accountsChanged') accounts = m.data;
      emit(m.event, m.data);
      return;
    }
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    // The data field carries the contract's error code; the page shows an understandable reason based on it.
    if (m.error) p.reject(Object.assign(new Error(m.error.message), { code: m.error.code ?? -32603, data: m.error.data }));
    else p.resolve(m.result);
  });

  // The Quinvium wallet has its own window.quinvium object. The earlier names window.quintium and window.aether remain for older pages.
  const frozen = Object.freeze(provider);
  Object.defineProperty(window, 'quinvium', { value: frozen, writable: false, configurable: false });
  Object.defineProperty(window, 'quintium', { value: frozen, writable: false, configurable: false });
  Object.defineProperty(window, 'aether', { value: frozen, writable: false, configurable: false });
  if (!window.ethereum) window.ethereum = provider;

  // The Quinvium logo (yellow Q on dark), the same as the Explorer and website favicon.
  const icon = "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Crect x=%220%22 y=%220%22 width=%2264%22 height=%2264%22 rx=%2214.4%22 fill=%22%230B1622%22/%3E%3Cpath transform=%22translate%287.13 7.13%29 scale%280.78%29%22 d=%22M26.33 36.92L28.75 39.63L37.24 48.48L46.52 58.68L58.57 58.68L46.87 45.48L40.38 38.28L39.46 37.49L38.88 37.14L38.03 36.92L30.54 36.92L30.47 36.85L30.32 36.92L28.9 36.92L28.83 36.85L28.68 36.92ZM32.39 2.75L30.75 2.75L30.04 2.89L29.04 3.18L28.04 3.68L18.55 9.88L8.64 16.59L7.71 17.23L7.21 17.8L6.57 18.66L5.78 20.16L5.64 20.73L5.43 21.8L5.43 42.42L5.71 43.99L6.35 45.55L6.99 46.41L8.28 47.7L15.34 52.4L27.4 60.39L28.54 60.96L29.9 61.25L32.04 61.18L32.89 60.96L34.1 60.39L41.31 55.19L35.82 49.05L35.6 49.12L32.61 51.26L31.82 51.69L31.46 51.83L30.47 51.83L29.61 51.48L21.26 45.77L15.98 42.27L15.27 41.49L14.84 40.63L14.56 39.56L14.56 25.15L14.7 24.51L15.06 23.65L15.34 23.3L16.2 22.44L26.33 15.73L30.39 13.02L31.39 12.74L31.82 12.74L32.61 12.95L34.89 14.38L38.6 16.95L46.09 21.94L47.37 23.08L47.73 23.8L47.94 24.87L47.94 40.2L47.73 41.42L47.37 42.13L46.52 42.92L51.94 48.98L52.08 49.19L52.23 49.19L54.51 47.62L55.36 46.98L55.94 46.41L56.86 44.98L57.15 44.2L57.43 42.7L57.43 21.8L57.22 20.59L56.93 19.66L56.36 18.59L55.79 17.8L54.94 16.95L53.22 15.73L38.88 6.1L34.68 3.46L33.82 3.04Z%22 fill=%22%23FFCD02%22/%3E%3C/svg%3E";
  const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {
    detail: Object.freeze({ info: Object.freeze({ uuid: 'a37e7e2a-3c33-4d38-9a5d-ae7e77a1e700', name: 'Quinvium Wallet', icon, rdns: 'org.aether.wallet' }), provider }),
  }));
  window.addEventListener('eip6963:requestProvider', announce);
  announce();
})();

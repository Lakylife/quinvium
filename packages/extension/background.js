// Wallet core. The phrase is encrypted with the password and after unlocking lives only in the browser's session memory.
importScripts('ethers.umd.min.js', 'safety.js');
// Only the Chrome extension runs this file as a service worker; the desktop app and Quinvium Browser load it into a page.
const IN_EXTENSION = typeof ServiceWorkerGlobalScope !== 'undefined' && self instanceof ServiceWorkerGlobalScope;
// Bitcoin, Solana and other EVM mainnets are in the Chrome extension only.
if (IN_EXTENSION) importScripts('chain-crypto.js', 'other-chains.js');
const { ethers } = self;
const SAFETY = self.quinviumSafety;

const KDF_ITERATIONS = 600000;
const CHAINS = self.quinviumChains ?? null;
// Use the same short idle timeout on all three platforms. Explicit choices, including 0, take precedence.
const AUTO_LOCK_MINUTES = 15;
const MAX_LOCK_MINUTES = 30 * 1440;
const HD_PATH = "m/44'/60'/0'/0/";
const DEFAULT_NETWORKS = {
  52401: { chainId: 52401, name: 'Quinvium', rpc: 'https://rpc.quinvium.com', symbol: 'QU', explorer: 'https://explorer.quinvium.com' },
  52402: { chainId: 52402, name: 'Quinvium Testnet', rpc: 'https://rpc1.quinvium.com', symbol: 'tQU', explorer: 'https://testnet.quinvium.com', registry: '0x1F29eD151d57E51706494aB3E9579B2212102C10' },
  52403: { chainId: 52403, name: 'Quinvium Dev', rpc: 'http://127.0.0.1:8547', symbol: 'dQU', explorer: 'http://127.0.0.1:8547' },
};
// The test app next to the real one has its testnet node on its own port. The extension never gets this variable.
if (self.AETHER_TEST_RPC) Object.assign(DEFAULT_NETWORKS[52402], { rpc: self.AETHER_TEST_RPC, explorer: self.AETHER_TEST_RPC });
// Inside the desktop app the wallet talks to the app's own node; the app does not allow connections to other hosts.
if (self.AETHER_LOCAL_RPC) for (const [id, url] of Object.entries(self.AETHER_LOCAL_RPC)) if (DEFAULT_NETWORKS[id] && !(self.AETHER_TEST_RPC && id === '52402')) DEFAULT_NETWORKS[id].rpc = url;
// Methods that control a node or mine never go from a web page to the node, even when the node is on this computer.
const RPC_CONTROL = /^(aether|quintium|quinvium)_(set[A-Z]\w*|getWork|submitWork|submitHashrate|poolWork|poolSubmit)$|^eth_(getWork|submitWork|submitHashrate)$/;
const RPC_PASSTHROUGH = /^(eth_(blockNumber|call|estimateGas|feeHistory|gasPrice|getBalance|getBlockBy|getBlockTransactionCountBy|getCode|getFilter|getLogs|getProof|getStorageAt|getTransactionBy|getTransactionCount|getTransactionReceipt|maxPriorityFeePerGas|newBlockFilter|newFilter|newPendingTransactionFilter|protocolVersion|syncing|uninstallFilter)|net_|web3_clientVersion|aether_)/;

const local = {
  get: async (k, d) => (await chrome.storage.local.get(k))[k] ?? d,
  set: (k, v) => chrome.storage.local.set({ [k]: v }),
};
// The page bridge forwards requests via messaging. It never needs the wallet's storage.
if (IN_EXTENSION) chrome.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
const session = chrome.storage.session;
session.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });

// ---- trezor ----------------------------------------------------------------------
const b64 = (u8) => btoa(String.fromCharCode(...new Uint8Array(u8)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encryptVault(mnemonic, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, KDF_ITERATIONS);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(mnemonic));
  return { v: 1, kdf: 'PBKDF2-SHA256', iterations: KDF_ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

async function decryptVault(vault, password) {
  const key = await deriveKey(password, unb64(vault.salt), vault.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.data));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Wrong password');
  }
}

/** Unlocked secrets: the phrase and the keys of imported accounts. A wallet from a key has no phrase. */
async function secrets() {
  let s = await session.get(['open', 'mnemonic', 'keys', 'lockAt']);
  if (!s.open) {
    if (!(await resumeSession())) return null;
    s = await session.get(['open', 'mnemonic', 'keys', 'lockAt']);
    if (!s.open) return null;
  }
  // The lock time is checked here too: an alarm can be late, for example after the computer slept.
  if (s.lockAt && s.lockAt <= Date.now()) {
    await lock();
    return null;
  }
  return { phrase: s.mnemonic ?? '', keys: s.keys ?? [] };
}
async function openSession(phrase, keys) {
  await session.set({ open: true, mnemonic: phrase, keys, derived: {} });
  if (await keepsAfterRestart()) await saveResume(phrase, keys);
}

/** Every user action extends the lock. The time is chosen in the settings. */
async function touch() {
  // 0 = no timer: the wallet stays unlocked until the user locks it (or the app or browser closes).
  const minutes = await local.get('autoLockMinutes', AUTO_LOCK_MINUTES);
  const lockAt = minutes > 0 ? Date.now() + minutes * 60_000 : 0;
  await session.set({ lockAt });
  if (minutes > 0) chrome.alarms.create('autolock', { delayInMinutes: minutes });
  else chrome.alarms.clear?.('autolock');
  const resume = await local.get('resume');
  // Written at most once a minute: every request from a page extends the lock.
  if (resume && (resume.lockAt !== lockAt) && (!lockAt || !resume.lockAt || Math.abs(resume.lockAt - lockAt) > 60_000)) await local.set('resume', { ...resume, lockAt });
}

chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'autolock') lock(); });

async function lock() {
  await session.remove(['open', 'mnemonic', 'keys', 'lockAt', 'derived']);
  await dropResume();
  broadcast('accountsChanged', []);
  globalThis.onWalletLocked?.();
}

// ---- staying unlocked after a browser restart -------------------------------------
// Chrome forgets its session memory when it closes, so without this the password is needed again after every restart.
// When the user turns it on (Chrome extension only, off by default), the unlocked keys are kept encrypted with a random
// key that the browser stores as non-extractable: script cannot read it out, it can only use it inside this extension.
// The copy is deleted when the wallet locks, when the lock time runs out, on sign-out and when the option is turned off.
const RESUME_DB = 'quinvium-resume';
function resumeDb(mode, fn) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(RESUME_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('keys');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('keys', mode);
      const req = fn(tx.objectStore('keys'));
      tx.oncomplete = () => { db.close(); resolve(req?.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
const keepsAfterRestart = async () => IN_EXTENSION && typeof indexedDB !== 'undefined' && !!(await local.get('keepAfterRestart', false));

async function saveResume(phrase, keys) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ phrase, keys })));
  await resumeDb('readwrite', (store) => store.put(key, 'session'));
  const { lockAt = 0 } = await session.get('lockAt');
  await local.set('resume', { iv: b64(iv), data: b64(data), lockAt });
}

async function dropResume() {
  if (!IN_EXTENSION) return;
  await chrome.storage.local.remove('resume');
  if (typeof indexedDB !== 'undefined') await resumeDb('readwrite', (store) => store.delete('session')).catch(() => {});
}

let resuming = null;
/** After a browser restart: opens the wallet from the kept copy, if the user allowed it and the lock time has not run out. */
function resumeSession() {
  resuming ??= (async () => {
    try {
      const rec = await local.get('resume');
      if (!rec) return false;
      if (!(await keepsAfterRestart()) || (rec.lockAt && rec.lockAt <= Date.now())) { await dropResume(); return false; }
      const key = await resumeDb('readonly', (store) => store.get('session'));
      if (!key) { await dropResume(); return false; }
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, key, unb64(rec.data));
      const { phrase, keys } = JSON.parse(new TextDecoder().decode(plain));
      await session.set({ open: true, mnemonic: phrase, keys, lockAt: rec.lockAt ?? 0 });
      if (rec.lockAt) chrome.alarms.create('autolock', { delayInMinutes: Math.max(0.5, (rec.lockAt - Date.now()) / 60_000) });
      return true;
    } catch {
      await dropResume().catch(() => {});
      return false;
    } finally {
      resuming = null;
    }
  })();
  return resuming;
}

/** All accounts: first from the phrase, then imported keys. */
async function wallets() {
  const s = await secrets();
  if (!s) return [];
  const count = s.phrase ? await local.get('accountCount', 1) : 0;
  const hd = Array.from({ length: count }, (_, i) => ethers.HDNodeWallet.fromPhrase(s.phrase, undefined, HD_PATH + i));
  return [...hd, ...s.keys.map((k) => new ethers.Wallet(k))];
}

/** Imported keys are encrypted separately with the same password. */
async function loadKeys(password) {
  const stored = await local.get('keyVault');
  return stored ? JSON.parse(await decryptVault(stored, password)) : [];
}
const saveKeys = async (keys, password) => local.set('keyVault', await encryptVault(JSON.stringify(keys), password));

function cleanKey(key) {
  const text = String(key ?? '').trim();
  const hex = text.startsWith('0x') ? text : `0x${text}`;
  if (!ethers.isHexString(hex, 32)) throw new Error('Invalid private key');
  try {
    return new ethers.Wallet(hex).privateKey;
  } catch {
    throw new Error('Invalid private key');
  }
}

async function requireSigner(address) {
  if (!(await secrets())) throw rpcError(4100, 'The wallet is locked');
  await touch();
  const list = await wallets();
  const w = address ? list.find((x) => x.address.toLowerCase() === address.toLowerCase()) : list[await local.get('selected', 0)];
  if (!w) throw rpcError(4100, 'Unknown account');
  return w;
}

/**
 * A wallet outside the app, MetaMask or WalletConnect: it holds the keys, the app knows only the address and relays requests to it.
 * The Chrome extension does not have this path; only the app provides `externalRequest`.
 */
const externalWallet = () => local.get('external', null);
function externalSign(ext, method, params) {
  if (!globalThis.externalRequest) throw new Error('External wallets are not available here');
  return globalThis.externalRequest(ext, method, params);
}

async function accountList() {
  const ext = await externalWallet();
  return ext ? [ext.address] : (await wallets()).map((w) => w.address);
}

async function selectedAddress() {
  const list = await accountList();
  return list[await local.get('selected', 0)] ?? list[0] ?? null;
}

// ---- networks and RPC ------------------------------------------------------------------
const rpcError = (code, message) => Object.assign(new Error(message), { code });

async function networks() {
  const stored = await local.get('networks', {});
  const all = { ...DEFAULT_NETWORKS, ...stored };
  // The coin's ticker is determined by the network. A stored copy from an earlier app version must not show an old one.
  for (const id of Object.keys(DEFAULT_NETWORKS)) {
    all[id] = { ...all[id], symbol: DEFAULT_NETWORKS[id].symbol, registry: DEFAULT_NETWORKS[id].registry };
    // A stored copy from an older version must not point the app's wallet at a node the app cannot reach.
    if (self.AETHER_LOCAL_RPC?.[id]) all[id].rpc = DEFAULT_NETWORKS[id].rpc;
  }
  if (CHAINS) {
    const explorer = await local.get('explorer');
    if (EXPLORERS.includes(explorer)) all[52401].explorer = explorer;
    // Everything but the node address comes from the wallet. A network that a site added earlier stays open to sites.
    const enabled = await local.get('enabledNetworks', []);
    for (const [id, def] of Object.entries(CHAINS.NETWORKS)) {
      const own = stored[id];
      all[id] = own ? { ...def, rpc: own.rpc, sendOnly: own.sendOnly === true, enabled: true } : { ...def, enabled: enabled.includes(id) };
    }
  }
  return all;
}
/** Both addresses of the Quinvium Explorer. */
const EXPLORERS = ['https://explorer.quinvium.com', 'https://quinscan.org'];
async function currentNetwork() {
  const all = await networks();
  const net = all[await local.get('chainId', 52401)];
  return net && !(net.other && !net.enabled) ? net : all[52401];
}
/**
 * The network websites work with. The other mainnets are for receiving and sending in the wallet only, so while one of
 * them is chosen, sites stay on the last network that is open to them.
 */
async function pageNetwork() {
  const net = await currentNetwork();
  if (!net.sendOnly) return net;
  const all = await networks();
  const last = all[await local.get('pageChainId', 52401)];
  return last && !last.sendOnly ? last : all[52401];
}

// Verified public nodes of the community (the app's "Share node publicly"), as the network's own nodes list them
// (quinvium_publicNodes). They are remembered, so the wallet still works when the network's own server is down.
// Only for the built-in networks with their default node, and only after a node confirms the right chain ID.
// Signing stays in the wallet, so a community node can at worst show wrong data or refuse a transaction.
const COMMUNITY_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const COMMUNITY_REFRESH_MS = 600_000;
// The genesis block of each built-in network: a community node must show it, not only the chain ID.
const GENESIS = { 52401: '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39', 52402: '0x4845f69c270efcf1f74a789a9ad85d31a5128a1907a7fdf5d1dd131eebaed121' };
const communityAt = {};
const fallbackUntil = {};
const usesDefaultNode = (n) => !self.AETHER_LOCAL_RPC && !self.AETHER_TEST_RPC && DEFAULT_NETWORKS[n.chainId]?.rpc === n.rpc && /^https:/.test(n.rpc);
// Public nodes of BNB Chain (docs.bnbchain.org), where the P2P market's USDT is locked. A network added with one of them
// falls back to the others when it does not answer. The desktop app lets its window reach only these hosts besides its own
// node (connect-src in packages/desktop/src/renderer/index.html, kept in step by test/local-rpc.test.cjs).
const PUBLIC_NODES = { 56: ['https://bsc-dataseed1.binance.org', 'https://bsc-dataseed.bnbchain.org', 'https://bsc-dataseed-public.bnbchain.org'] };
if (CHAINS) for (const [id, list] of Object.entries(CHAINS.NODES)) PUBLIC_NODES[id] ??= list;
const sameNode = (a, b) => String(a).replace(/\/+$/, '').toLowerCase() === String(b).replace(/\/+$/, '').toLowerCase();
const publicFallbacks = (n) => {
  const list = PUBLIC_NODES[n.chainId] ?? [];
  return list.some((u) => sameNode(u, n.rpc)) ? list.filter((u) => !sameNode(u, n.rpc)) : [];
};

async function post(url, method, params, timeout = 8000) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(timeout) });
  if (res.status === 429) throw new Error('Too many requests');   // not an answer: another node may have one
  return res.json();
}

function refreshCommunity(n, url) {
  if (Date.now() - (communityAt[n.chainId] ?? 0) < COMMUNITY_REFRESH_MS) return;
  communityAt[n.chainId] = Date.now();
  post(url, 'quinvium_publicNodes', []).then(async (d) => {
    const urls = (Array.isArray(d?.result) ? d.result : []).map((x) => String(x?.url ?? '')).filter((u) => COMMUNITY_URL.test(u)).slice(0, 8);
    if (!urls.length) return;
    const key = `community.${n.chainId}`;
    await local.set(key, [...new Set([...urls, ...await local.get(key, [])])].slice(0, 8));
  }).catch(() => {});
}

/** The first community node that answers with the right chain ID, or null. */
async function communityNode(n) {
  const cached = fallbackUntil[n.chainId];
  if (cached && cached.until > Date.now()) return cached.url;
  for (const url of await local.get(`community.${n.chainId}`, [])) {
    if (!COMMUNITY_URL.test(url)) continue;
    try {
      const [id, genesis] = await Promise.all([post(url, 'eth_chainId', [], 4000), post(url, 'eth_getBlockByNumber', ['0x0', false], 4000)]);
      if (BigInt(id?.result ?? -1) !== BigInt(n.chainId)) continue;
      if (GENESIS[n.chainId] && String(genesis?.result?.hash).toLowerCase() !== GENESIS[n.chainId]) continue;
      fallbackUntil[n.chainId] = { url, until: Date.now() + 60_000 };
      return url;
    } catch { /* the next one */ }
  }
  return null;
}

async function rpc(method, params = [], net) {
  const n = net ?? await currentNetwork();
  const fallback = usesDefaultNode(n);
  // While the default node is down, calls go straight to the community node found last, for a minute at a time.
  const tried = [];
  for (const url of [fallbackUntil[n.chainId]?.until > Date.now() ? fallbackUntil[n.chainId].url : null, n.rpc].filter(Boolean)) {
    tried.push(url);
    try {
      const data = await post(url, method, params, 15000);
      if (url === n.rpc && fallback) { delete fallbackUntil[n.chainId]; refreshCommunity(n, n.rpc); }
      return answer(data);
    } catch (e) {
      if (e.answered) throw e;
      if (url !== n.rpc) delete fallbackUntil[n.chainId];
    }
  }
  // A community node picked from the list can go away at any time; the network's own node then takes over.
  if (n.community && DEFAULT_NETWORKS[n.chainId]) {
    try { return answer(await post(DEFAULT_NETWORKS[n.chainId].rpc, method, params, 15000)); } catch (e) { if (e.answered) throw e; }
  }
  const other = fallback || n.community ? await communityNode(n) : null;
  if (other && !tried.includes(other)) {
    try { return answer(await post(other, method, params, 15000)); } catch (e) { if (e.answered) throw e; delete fallbackUntil[n.chainId]; }
  }
  for (const url of publicFallbacks(n)) {
    try { return answer(await post(url, method, params, 15000)); } catch (e) { if (e.answered) throw e; }
  }
  throw rpcError(-32603, `Node ${n.rpc} is not reachable`);
}
function answer(data) {
  if (data?.error) throw Object.assign(new Error(data.error.message), { code: data.error.code, data: data.error.data, answered: true });
  return data?.result;
}

// ---- approvals -----------------------------------------------------------------
const approvals = new Map();
let nextApproval = 1;

const MAX_APPROVALS_PER_SITE = 3;

const APPROVAL_WIDTH = 380;
const APPROVAL_HEIGHT = 640;

/**
 * The approval window opens at the top right of the browser window the user is looking at, as other wallets do.
 * Without a position Chrome puts it wherever it likes, sometimes on another screen or behind the browser.
 */
async function approvalPlace(windowId) {
  try {
    // The browser window of the page that asked; the last focused one only when the page's window is not known.
    const w = (windowId !== undefined && await chrome.windows.get?.(windowId).catch(() => null)) || await chrome.windows.getLastFocused?.({ windowTypes: ['normal'] });
    if (!w || w.left === undefined || w.width === undefined) return {};
    const stacked = [...approvals.values()].filter((a) => a.windowId).length;   // several windows step down, not on top of each other
    const left = Math.max(w.left, w.left + w.width - APPROVAL_WIDTH - 16);
    const top = w.top + 72 + 28 * Math.min(stacked, 4);
    return { left: Math.round(left), top: Math.round(top) };
  } catch {
    return {};
  }
}

/**
 * Asks the user in a window. data may be a promise: the window opens at once and shows that it is getting ready,
 * so a slow node does not leave the user clicking a page where nothing seems to happen.
 */
// The browser window each site last asked from, so its approval window opens next to it.
const pageWindow = new Map();
function askUser(kind, origin, data, windowId = pageWindow.get(origin)) {
  return new Promise((resolve, reject) => {
    // A page must not flood the user with windows; in that rush it is easy to approve something unwanted.
    if ([...approvals.values()].filter((a) => a.origin === origin).length >= MAX_APPROVALS_PER_SITE) {
      reject(rpcError(4001, 'Too many pending requests'));
      return;
    }
    const id = nextApproval++;
    const trust = SAFETY.siteTrust(origin);
    const a = { id, kind, origin, data: null, error: null, resolve, reject };
    approvals.set(id, a);
    // How far the site can be trusted goes with every request, so the window can warn about look-alike sites.
    Promise.resolve(data).then(
      (d) => { a.data = { ...d, trust }; },
      (e) => {
        // The page learns the real reason at once; the window says it too and closes when the user has read it.
        a.error = e?.message ?? String(e);
        a.reject(e);
      },
    );
    approvalPlace(windowId).then((place) => {
      if (!approvals.has(id)) return;
      chrome.windows.create({ url: `popup.html#approval=${id}`, type: 'popup', width: APPROVAL_WIDTH, height: APPROVAL_HEIGHT, focused: true, ...place }, (w) => {
        if (chrome.runtime.lastError && Object.keys(place).length) {
          // A position off every screen is refused; then the window opens wherever Chrome puts it.
          chrome.windows.create({ url: `popup.html#approval=${id}`, type: 'popup', width: APPROVAL_WIDTH, height: APPROVAL_HEIGHT, focused: true }, (w2) => { a.windowId = w2?.id; });
          return;
        }
        a.windowId = w?.id;
        // Chrome on macOS sometimes ignores the position of a new popup and puts it at the left edge of the screen.
        // Moving the window once it exists puts it where it belongs.
        if (w?.id !== undefined && place.left !== undefined && (Math.abs((w.left ?? place.left) - place.left) > 8 || Math.abs((w.top ?? place.top) - place.top) > 8)) {
          chrome.windows.update?.(w.id, { left: place.left, top: place.top })?.catch?.(() => {});
        }
      });
    });
  });
}

chrome.windows.onRemoved.addListener((windowId) => {
  for (const a of approvals.values()) {
    if (a.windowId === windowId) {
      approvals.delete(a.id);
      a.reject(rpcError(4001, 'The user rejected the request'));
    }
  }
});

// ---- poplatky --------------------------------------------------------------------
const hexOf = (v) => `0x${BigInt(v).toString(16)}`;

/** The node's recommendation. A foreign network lacks this method; standard methods are used there. */
async function feeEstimates(net) {
  if (net?.other) return otherFees(net);
  try {
    return await rpc('aether_feeEstimates', [], net);
  } catch {
    const tip = BigInt(await rpc('eth_maxPriorityFeePerGas', [], net));
    const history = await rpc('eth_feeHistory', ['0x1', 'latest', []], net);
    const baseFee = BigInt(history.baseFeePerGas.at(-1));
    const tier = (t, headroom, blocks) => ({ tip: t.toString(), maxFee: ((baseFee * headroom) / 100n + t).toString(), blocks, seconds: blocks * 15 });
    return { baseFee: baseFee.toString(), congested: false, blockTime: 15, tiers: { slow: tier(tip / 2n, 125n, 5), normal: tier(tip, 150n, 2), fast: tier(tip * 2n, 200n, 1) } };
  }
}

/**
 * Fees on the other EVM networks. The tip is the node's own suggestion and never less, because some networks have a
 * minimum; the speeds differ in how much room is left for the base fee to rise.
 */
async function otherFees(net) {
  const [suggested, history] = await Promise.all([rpc('eth_maxPriorityFeePerGas', [], net), rpc('eth_feeHistory', ['0x1', 'latest', []], net)]);
  const tip = BigInt(suggested);
  const baseFee = BigInt(history.baseFeePerGas.at(-1));
  const tier = (t, headroom, blocks) => ({ tip: t.toString(), maxFee: ((baseFee * headroom) / 100n + t).toString(), blocks, seconds: Math.max(2, blocks * net.blockTime) });
  return { baseFee: baseFee.toString(), congested: false, blockTime: net.blockTime, tiers: { slow: tier(tip, 115n, 5), normal: tier(tip, 150n, 2), fast: tier(tip * 2n, 200n, 1) } };
}
/** Base and OP Mainnet charge for writing the transaction to Ethereum as well; their own contract gives the upper bound. */
const L1_ORACLE = '0x420000000000000000000000000000000000000F';
async function l1Fee(net, prepared) {
  if (!net.l1Fee) return 0n;
  const size = BigInt((prepared.data.length - 2) / 2 + 130);
  return (BigInt(await rpc('eth_call', [{ to: L1_ORACLE, data: `0xf1c7a58b${size.toString(16).padStart(64, '0')}` }, 'latest'], net)) * 5n) / 4n;
}

/** The fee chosen in the wallet window. */
function applyFee(prepared, fee) {
  if (!fee) return prepared;
  const maxFee = BigInt(fee.maxFeePerGas);
  const tip = BigInt(fee.maxPriorityFeePerGas);
  if (maxFee <= 0n || tip < 0n) throw rpcError(-32602, 'The fee must be positive');
  if (tip > maxFee) throw rpcError(-32602, 'The tip cannot be higher than the maximum fee');
  return { ...prepared, maxFeePerGas: hexOf(maxFee), maxPriorityFeePerGas: hexOf(tip) };
}

// ---- transakce -------------------------------------------------------------------
async function prepareTx(from, tx, net) {
  const nonce = Number(await rpc('eth_getTransactionCount', [from, 'pending'], net));
  const call = { from, to: tx.to, value: tx.value ?? '0x0', data: tx.data ?? tx.input ?? '0x' };
  const gas = tx.gas ?? tx.gasLimit ?? `0x${((BigInt(await rpc('eth_estimateGas', [call], net)) * 12n) / 10n).toString(16)}`;
  const fees = await feeEstimates(net);
  const prepared = {
    type: 2, chainId: net.chainId, nonce, to: tx.to ?? null, value: call.value, data: call.data, gasLimit: gas,
    maxFeePerGas: hexOf(tx.maxFeePerGas ?? fees.tiers.normal.maxFee), maxPriorityFeePerGas: hexOf(tx.maxPriorityFeePerGas ?? fees.tiers.normal.tip),
  };
  return { prepared, fees, suggested: tx.maxFeePerGas !== undefined };
}

/** A signed transaction is remembered so it can be resent when the node forgets it. Large contract deployments are not. */
const MAX_KEPT_RAW = 16 * 1024;

/**
 * A replaced transaction stays in history with a link to the newer one. Only the block shows which of them goes through: the speed-up
 * may arrive late and the original gets mined.
 * @param {string} [replaces] hash transakce, kterou tahle nahrazuje
 * @param {object} [extra] what the wallet knows additionally about the transaction, for example the token being transferred, so history can describe it
 */
async function signAndSend(from, prepared, replaces, extra = {}) {
  const ext = await externalWallet();
  const net = (await networks())[prepared.chainId] ?? await currentNetwork();   // the network it was prepared for, whatever is chosen now
  let hash;
  let raw = null;
  if (ext) {
    const { to, value, data, gasLimit, maxFeePerGas, maxPriorityFeePerGas } = prepared;
    hash = await externalSign(ext, 'eth_sendTransaction', [{ from, ...(to ? { to } : {}), value: hexOf(value), data, gas: hexOf(gasLimit), maxFeePerGas, maxPriorityFeePerGas }]);
    // The nonce is chosen by a foreign wallet. The one of the transaction in the network applies; without it a failed one cannot be recognised.
    const sent = await rpc('eth_getTransactionByHash', [hash], net).catch(() => null);
    prepared = { ...prepared, nonce: sent ? Number(sent.nonce) : undefined, external: true };
  } else {
    const w = await requireSigner(from);
    raw = await w.signTransaction(prepared);
    try {
      hash = await rpc('eth_sendRawTransaction', [raw], net);
    } catch (e) {
      // The first node may have passed it on without answering; the next one then already has it.
      if (!/already known|known transaction/i.test(e.message)) throw e;
      hash = ethers.keccak256(raw);
    }
  }
  const activity = (await local.get('activity', [])).map((a) => (a.hash === replaces ? { ...a, replacedBy: hash } : a));
  activity.unshift({
    hash, from, to: prepared.to, value: prepared.value, data: prepared.data, gasLimit: prepared.gasLimit, nonce: prepared.nonce,
    maxFeePerGas: prepared.maxFeePerGas, maxPriorityFeePerGas: prepared.maxPriorityFeePerGas, chainId: prepared.chainId, at: Date.now(),
    ...(raw && raw.length <= MAX_KEPT_RAW * 2 ? { raw } : {}), ...(prepared.external ? { external: true } : {}), ...extra,
  });
  await local.set('activity', activity.slice(0, 50));
  return hash;
}

const DROP_DEPTH = 3;   // nonces used this deep in the chain can no longer be undone by a reorganisation

/**
 * Finds out what is still waiting for confirmation. Confirmed ones are not checked again.
 * A pending transaction ends in one of three ways: it gets mined, or its nonce is used by another
 * transaction and then it never happens, and neither coins nor tokens leave the account because of it. The third option is that the node
 * forgot it, for example after an outage. The signed transaction is still valid, so the wallet sends it again, the same one.
 */
async function withStatus(list, net) {
  let head = null;
  const used = new Map();
  const usedNonce = (from) => {
    if (!used.has(from)) {
      used.set(from, (async () => {
        head ??= Number(await rpc('eth_blockNumber', [], net));
        return Number(await rpc('eth_getTransactionCount', [from, hexOf(Math.max(0, head - DROP_DEPTH))], net));
      })().catch(() => null));
    }
    return used.get(from);
  };
  const checked = await Promise.all(list.map(async (a) => {
    if (a.done) return a;
    const receipt = await rpc('eth_getTransactionReceipt', [a.hash], net).catch(() => undefined);
    if (receipt === undefined) return a;
    if (receipt) return { ...a, done: true, pending: false };
    if (a.nonce === undefined) return { ...a, pending: true };
    const nonce = await usedNonce(a.from);
    if (nonce !== null && nonce > Number(a.nonce)) {
      // The nonce is gone. One more confirmation check: the transaction may have been mined just now.
      const again = await rpc('eth_getTransactionReceipt', [a.hash], net).catch(() => undefined);
      if (again === undefined) return a;
      return again ? { ...a, done: true, pending: false } : { ...a, done: true, pending: false, dropped: true };
    }
    // A replaced one is not sent again: it would bring back a cancelled payment.
    if (a.raw && !a.replacedBy) {
      const known = await rpc('eth_getTransactionByHash', [a.hash], net).catch(() => undefined);
      if (known === null) await rpc('eth_sendRawTransaction', [a.raw], net).catch(() => {});
    }
    return { ...a, pending: true };
  }));
  const update = new Map(checked.filter((a) => a.done).map((a) => [a.hash, a]));
  if (update.size) {
    const stored = await local.get('activity', []);
    await local.set('activity', stored.map((a) => update.get(a.hash) ?? a));
  }
  return checked;
}

/**
 * Addresses nothing comes back from: the zero address and the token contract itself. Both receive coins only by mistake,
 * typically after pasting a token address instead of the recipient's address.
 */
/**
 * Addresses this wallet has paid before (from this device's history and the node's index) and its own accounts.
 * A new recipient is compared with them to catch look-alike addresses planted in the history.
 */
async function knownRecipients(net, from) {
  const me = from.toLowerCase();
  const known = new Set((await accountList()).map((a) => a.toLowerCase()));
  for (const a of await local.get('activity', [])) {
    if (a.chainId !== net.chainId || a.from?.toLowerCase() !== me) continue;
    if (a.token?.to) known.add(a.token.to.toLowerCase());
    else if (a.to && BigInt(a.value ?? 0) > 0n) known.add(a.to.toLowerCase());
  }
  const txs = await rpc('aether_txs', [{ address: from, limit: 50 }], net).catch(() => null);
  for (const tx of txs?.items ?? []) if (tx.from?.toLowerCase() === me && tx.to && BigInt(tx.value ?? 0) > 0n) known.add(tx.to.toLowerCase());
  return [...known];
}

/** Whether the wallet paid this address before, and the known address it only imitates, if any. */
async function recipientCheck(to, net, from) {
  if (!to || !ethers.isAddress(to) || !from) return { known: false, similar: null };
  const known = await knownRecipients(net, from).catch(() => []);
  const lower = to.toLowerCase();
  if (known.includes(lower)) return { known: true, similar: null };
  const similar = SAFETY.similarAddress(lower, known);
  return { known: false, similar: similar ? ethers.getAddress(similar) : null };
}

function checkRecipient(to, token) {
  if (!ethers.isAddress(to)) throw new Error('Invalid recipient address');
  if (BigInt(to) === 0n) throw new Error('This is the zero address. Anything sent there is lost for good.');
  if (token && ethers.getAddress(to) === ethers.getAddress(token)) throw new Error('This is the address of the token contract itself. Tokens sent there are lost for good. Enter the recipient’s address.');
}

const TRANSFER_SELECTOR = '0xa9059cbb';   // transfer(address,uint256)
const tokenMetaCache = new Map();
/** Token symbol and decimals. Returns null for anything that is not a token. */
async function tokenMeta(token, net) {
  const key = `${net.chainId}:${token.toLowerCase()}`;
  if (!tokenMetaCache.has(key)) {
    const read = (data) => rpc('eth_call', [{ to: token, data }, 'latest'], net);
    tokenMetaCache.set(key, Promise.all([read('0x95d89b41'), read('0x313ce567')])
      .then(([symbol, decimals]) => ({ symbol: ethers.AbiCoder.defaultAbiCoder().decode(['string'], symbol)[0].slice(0, 12), decimals: Number(decimals) }))
      .catch(() => null));
  }
  return tokenMetaCache.get(key);
}

// ---- account activity ---------------------------------------------------------------
// The network's wrapped coin has the old name in genesis. The wallet shows it as W + the coin symbol, for example WtQU.
const WRAPPED_COIN = '0xae0000000000000000000000000000000000000a';
const WITHDRAWAL_TOPIC = ethers.id('Withdrawal(address,uint256)');
// Calls after which the main coin arrives through an internal transfer: they are neither in the transaction list nor in token transfers.
const NATIVE_BACK = new Set(['swapExactTokensForNative(uint256,uint256,address[],address,uint256)', 'removeLiquidityNative(address,uint256,uint256,uint256,address,uint256)', 'withdraw(uint256)'].map((sig) => ethers.id(sig).slice(0, 10)));
const FEED = { local: 25, txs: 30, transfers: 40, payouts: 20, days: 7, rows: 40, receipts: 15 };
const poolNameCache = new Map();
/** Pool name from the node for the payout. A pool's name does not change after creation, so it only needs to be fetched once. */
function poolName(pool, net) {
  const key = `${net.chainId}:${pool.toLowerCase()}`;
  if (!poolNameCache.has(key)) poolNameCache.set(key, rpc('aether_pools', [{ query: pool.toLowerCase(), limit: 1 }], net).then((r) => r?.items?.[0]?.name ?? null, () => null));
  return poolNameCache.get(key);
}
const coinMeta = async (token, net) => (token.toLowerCase() === WRAPPED_COIN ? { symbol: `W${net.symbol}`, decimals: 18 } : tokenMeta(token, net));

/**
 * Account activity, easy to understand: sent from the wallet and pending, received payments, transfers
 * tokens in both directions (both sides for a swap), pool payouts and rewards for mined blocks per day.
 * A network without the Quinvium node index (foreign RPC) returns only what this wallet sent.
 */
async function activityFeed() {
  const net = await currentNetwork();
  const address = await selectedAddress();
  if (!address) return { items: [], indexed: false };
  const me = address.toLowerCase();
  const symbol = net.symbol;
  const stored = (await local.get('activity', [])).filter((a) => a.chainId === net.chainId && a.from?.toLowerCase() === me).slice(0, FEED.local);
  const tz = -new Date().getTimezoneOffset() * 60;
  const [own, txs, transfers, payouts, mined] = await Promise.all([
    withStatus(stored, net).catch(() => stored),
    rpc('aether_txs', [{ address, limit: FEED.txs }], net).catch(() => null),
    rpc('aether_addressTransfers', [address, FEED.transfers, 0], net).catch(() => null),
    rpc('aether_poolPayouts', [address, FEED.payouts, 0], net).catch(() => null),
    rpc('aether_minedByDay', [address, { days: FEED.days, tz }], net).catch(() => null),
  ]);
  const rows = new Map();
  const row = (hash) => { if (!rows.has(hash)) rows.set(hash, { id: hash, hash, legs: [] }); return rows.get(hash); };
  // The node's index returns addresses in lower case. The wallet shows them with a checksum, as everywhere else.
  const sum = (a) => (a ? ethers.getAddress(a) : null);
  const coin = (value, sign) => ({ value: BigInt(value).toString(), decimals: 18, symbol, sign });
  for (const tx of txs?.items ?? []) {
    const r = row(tx.hash);
    const out = tx.from?.toLowerCase() === me;
    const inn = tx.to?.toLowerCase() === me;
    const value = BigInt(tx.value ?? 0);
    Object.assign(r, {
      time: Number(tx.timestamp) * 1000, status: Number(tx.status) === 1 ? 'ok' : 'failed', from: sum(tx.from), to: sum(tx.to), value: value.toString(),
      data: (tx.input ?? '0x').slice(0, 10), out, in: inn, block: Number(tx.blockNumber), nonce: Number(tx.nonce),
      fee: out ? (BigInt(tx.gasUsed ?? 0) * BigInt(tx.effectiveGasPrice ?? tx.gasPrice ?? 0)).toString() : null,
    });
    if (value > 0n && !(out && inn)) r.legs.push(coin(value, out ? -1 : 1));
  }
  const tokens = [...new Set((transfers?.items ?? []).map((x) => x.token.toLowerCase()))];
  const metas = new Map(await Promise.all(tokens.map(async (t) => [t, await coinMeta(t, net).catch(() => null)])));
  for (const x of transfers?.items ?? []) {
    const [from, to] = [x.from.toLowerCase(), x.to.toLowerCase()];
    if (from === me && to === me) continue;
    const r = row(x.hash);
    const meta = metas.get(x.token.toLowerCase());
    const sign = to === me ? 1 : -1;
    r.legs.push(x.tokenId !== undefined
      ? { nft: x.tokenId, symbol: meta?.symbol ?? 'NFT', sign, token: x.token }
      : { value: x.value, decimals: meta?.decimals ?? 18, symbol: meta?.symbol ?? `${x.token.slice(0, 6)}…`, sign, token: x.token });
    r.time ??= Number(x.timestamp) * 1000;
    r.block ??= x.number;
    r.status ??= 'ok';
    r.from ??= sum(x.from);
    r.to ??= sum(x.to);
    r.tokenFrom ??= sum(x.from);
    r.tokenTo ??= sum(x.to);
  }
  const pools = [...new Set((payouts?.items ?? []).map((p) => p.pool.toLowerCase()))];
  const names = new Map(await Promise.all(pools.map(async (p) => [p, await poolName(p, net)])));
  for (const p of payouts?.items ?? []) {
    const id = `payout:${p.hash}:${p.pool.toLowerCase()}`;
    rows.set(id, { id, hash: p.hash, kind: 'payout', time: Number(p.timestamp) * 1000, status: 'ok', block: p.number, pool: sum(p.pool), poolName: names.get(p.pool.toLowerCase()) ?? null, legs: [coin(p.amount, 1)] });
  }
  for (const d of mined?.items ?? []) {
    const id = `mined:${d.start}`;
    rows.set(id, { id, kind: 'mining', time: Number(d.time) * 1000, day: Number(d.start) * 1000, status: 'ok', blocks: d.blocks, first: d.first, last: d.last, legs: [coin(d.income, 1)] });
  }
  for (const a of own) {
    const known = rows.get(a.hash);
    if (known) { known.local = a; continue; }
    // Not in the node's index: pending, failed, replaced, or older than the first page of the index.
    const value = BigInt(a.value ?? 0);
    rows.set(a.hash, {
      id: a.hash, hash: a.hash, time: a.at, status: a.dropped ? 'dropped' : a.pending ? (a.replacedBy ? 'replaced' : 'pending') : 'ok',
      from: a.from, to: a.to ?? null, value: value.toString(), data: (a.data ?? '0x').slice(0, 10), out: true, nonce: a.nonce,
      legs: a.token ? [{ value: a.token.amount, decimals: a.token.decimals, symbol: a.token.symbol, sign: -1, token: a.token.address }] : value > 0n ? [coin(value, -1)] : [],
      tokenTo: a.token?.to ?? null, local: a,
    });
  }
  // Zero-value token transfers the wallet did not send only plant look-alike addresses in the history.
  const items = [...rows.values()].filter((r) => r.time && !SAFETY.isPoisonRow(r)).sort((x, y) => y.time - x.time).slice(0, FEED.rows);
  // The main coin arrived through an internal transfer (swap to the coin, liquidity withdrawal, unwrapping): the Withdrawal event gives the amount.
  const back = items.filter((r) => r.out && r.status === 'ok' && NATIVE_BACK.has(r.data) && !r.legs.some((l) => l.sign === 1 && !l.token)).slice(0, FEED.receipts);
  await Promise.all(back.map(async (r) => {
    const rc = await rpc('eth_getTransactionReceipt', [r.hash], net).catch(() => null);
    const got = (rc?.logs ?? []).filter((l) => l.address?.toLowerCase() === WRAPPED_COIN && l.topics?.[0] === WITHDRAWAL_TOPIC).reduce((sum, l) => sum + BigInt(l.data), 0n);
    if (got > 0n) r.legs.push(coin(got, 1));
  }));
  return { items, indexed: !!txs, address };
}

/** An ERC-20 token transfer is a contract call; the amount is in the token's own decimals. */
function tokenTransfer(token, to, value, decimals) {
  const data = `0xa9059cbb${ethers.AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [ethers.getAddress(to), ethers.parseUnits(value, decimals)]).slice(2)}`;
  return { to: ethers.getAddress(token), value: '0x0', data };
}

// ---- requests from web pages --------------------------------------------------------
const ports = new Set();

function broadcast(event, data) {
  for (const p of ports) {
    if (event === 'accountsChanged') {
      connectedOrigin(p).then((ok) => ok && p.postMessage({ event, data }));
    } else {
      p.postMessage({ event, data });
    }
  }
}

const originOf = (port) => port.sender?.origin ?? new URL(port.sender?.url ?? 'about:blank').origin;
async function connectedOrigin(port) { return !!(await local.get('sites', {}))[originOf(port)]; }

async function ensureUnlocked(origin) {
  if ((await externalWallet()) || await secrets()) return;
  await askUser('unlock', origin, {});
}

/** A page may request a signature only for the account the wallet showed it, not for another account from the vault. */
async function requireSelected(address) {
  const selected = await selectedAddress();
  if (typeof address !== 'string' || !selected || address.toLowerCase() !== selected.toLowerCase()) throw rpcError(4100, 'This account is not allowed');
}

async function dappRequest(port, method, params) {
  const origin = originOf(port);
  if (port.sender?.tab?.windowId !== undefined) pageWindow.set(origin, port.sender.tab.windowId);
  const sites = await local.get('sites', {});
  const connected = !!sites[origin];
  const hexChain = async () => `0x${(await pageNetwork()).chainId.toString(16)}`;

  switch (method) {
    case 'eth_chainId': return hexChain();
    case 'net_version': return String((await pageNetwork()).chainId);
    case 'eth_accounts': {
      if (!connected) return [];
      const a = await selectedAddress();
      return a ? [a] : [];
    }
    case 'eth_requestAccounts': {
      if (!connected) {
        await askUser('connect', origin, {});
        // Reload: another page may have completed the approval while waiting.
        const fresh = await local.get('sites', {});
        fresh[origin] = { at: Date.now() };
        await local.set('sites', fresh);
      } else {
        await ensureUnlocked(origin);
      }
      const a = await selectedAddress();
      return a ? [a] : [];
    }
    case 'wallet_getPermissions': return connected ? [{ parentCapability: 'eth_accounts' }] : [];
    case 'wallet_requestPermissions': await dappRequest(port, 'eth_requestAccounts', []); return [{ parentCapability: 'eth_accounts' }];
    case 'wallet_revokePermissions': delete sites[origin]; await local.set('sites', sites); return null;
    case 'wallet_switchEthereumChain': {
      const id = Number(BigInt(params[0].chainId));
      const all = await networks();
      if (!all[id] || all[id].sendOnly) throw rpcError(4902, 'This network has not been added to the wallet');
      if (id !== (await pageNetwork()).chainId) {
        await askUser('switch', origin, { network: all[id] });
        await setChain(id);
      }
      return null;
    }
    case 'wallet_addEthereumChain': {
      const p = params[0];
      const id = Number(BigInt(p.chainId));
      // A known network is only switched to: a page must not slip in another node for an existing network.
      const known = (await networks())[id];
      if (known && !known.sendOnly) return dappRequest(port, 'wallet_switchEthereumChain', [{ chainId: p.chainId }]);
      // The other mainnets of the wallet open to sites only this way, always with the wallet's own node, not the site's.
      const net = known ? { ...known, sendOnly: false } : { chainId: id, name: String(p.chainName).slice(0, 40), rpc: p.rpcUrls?.[0], symbol: String(p.nativeCurrency?.symbol ?? 'QU').slice(0, 8), explorer: p.blockExplorerUrls?.[0] ?? '' };
      if (!/^https?:\/\//.test(net.rpc ?? '')) throw rpcError(-32602, 'Invalid RPC address');
      // The extension connects to an address from the page only after consent, otherwise requests could be sent into the local network.
      await askUser('addNetwork', origin, { network: net });
      const remote = BigInt(await rpc('eth_chainId', [], net));
      if (remote !== BigInt(id)) throw rpcError(-32602, 'The node belongs to a different network than stated');
      const stored = await local.get('networks', {});
      stored[id] = net;
      await local.set('networks', stored);
      await setChain(id);
      return null;
    }
    case 'eth_sendTransaction': {
      if (!connected) throw rpcError(4100, 'The site is not connected');
      await ensureUnlocked(origin);
      const tx = params[0];
      const from = await selectedAddress();
      if (tx.from && tx.from.toLowerCase() !== from.toLowerCase()) throw rpcError(4100, 'This account is not allowed');
      if (await externalWallet()) return signAndSend(from, (await prepareTx(from, tx, await pageNetwork())).prepared);    // the wallet itself shows the confirmation
      const net = await pageNetwork();
      // The window opens straight away; nonce, gas and fees from the node arrive into it while it shows that it is loading.
      let prepared;
      const details = (async () => {
        const r = await prepareTx(from, tx, net);
        prepared = r.prepared;
        const recipient = prepared.to && (!prepared.data || prepared.data === '0x') ? await recipientCheck(prepared.to, net, from) : null;
        return { from, tx: prepared, network: net, fees: r.fees, suggested: r.suggested, similar: recipient?.similar ?? null };
      })();
      const answer = await askUser('transaction', origin, details);
      return signAndSend(from, applyFee(prepared, answer?.fee));
    }
    case 'personal_sign': {
      if (!connected) throw rpcError(4100, 'The site is not connected');
      await ensureUnlocked(origin);
      const ext = await externalWallet();
      if (ext) return externalSign(ext, method, params);
      // The address is hex too, so the order is recognised by it: some pages send (address, message).
      const [data, address] = ethers.isAddress(params[0]) && !ethers.isAddress(params[1]) ? [params[1], params[0]] : params;
      await requireSelected(address);
      const text = (() => { try { return ethers.toUtf8String(data); } catch { return data; } })();
      await askUser('sign', origin, { message: text, address });
      return (await requireSigner(address)).signMessage(ethers.getBytes(data));
    }
    case 'eth_signTypedData_v4': {
      if (!connected) throw rpcError(4100, 'The site is not connected');
      await ensureUnlocked(origin);
      const ext = await externalWallet();
      if (ext) return externalSign(ext, method, params);
      await requireSelected(params[0]);
      const typed = typeof params[1] === 'string' ? JSON.parse(params[1]) : params[1];
      const chain = BigInt((await pageNetwork()).chainId);
      if (typed.domain?.chainId !== undefined && BigInt(typed.domain.chainId) !== chain) throw rpcError(-32602, 'The signature is for a different network');
      const { EIP712Domain, ...types } = typed.types ?? {};
      // The signed type follows from the schema, not from what the page calls it. A page naming another type would show
      // the user a different meaning than the contract checks, so a mismatch is refused before any dialog opens.
      let primary;
      try { primary = ethers.TypedDataEncoder.getPrimaryType(types); } catch (e) { throw rpcError(-32602, `Invalid typed data: ${e.message}`); }
      if (typed.primaryType !== undefined && typed.primaryType !== primary) throw rpcError(-32602, `The typed data says ${typed.primaryType}, but its schema signs ${primary}`);
      // Whom a signature is valid for matters as much as its content; that is where token allowance scams go through.
      const shown = { kontrakt: typed.domain?.verifyingContract ?? '—', aplikace: typed.domain?.name ?? '—', zprava: typed.message };
      await askUser('sign', origin, { message: JSON.stringify(shown, null, 2), address: params[0], typed: primary });
      return (await requireSigner(params[0])).signTypedData(typed.domain, types, typed.message);
    }
    default:
      if (RPC_PASSTHROUGH.test(method) && !RPC_CONTROL.test(method)) return rpc(method, params, await pageNetwork());
      throw rpcError(4200, `Method ${method} is not supported`);
  }
}

async function setChain(id) {
  const target = (await networks())[id];
  const before = await pageNetwork();
  await local.set('chainId', id);
  if (CHAINS) {
    if (target?.sendOnly) { await local.set('pageChainId', before.chainId); return; }   // sites do not notice
    if (before.chainId === id) return;
  }
  broadcast('chainChanged', `0x${id.toString(16)}`);
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'dapp') return;
  ports.add(port);
  port.onDisconnect.addListener(() => ports.delete(port));
  port.onMessage.addListener(async ({ id, method, params }) => {
    try {
      const result = await dappRequest(port, method, params ?? []);
      port.postMessage({ id, result });
    } catch (e) {
      port.postMessage({ id, error: { code: e.code ?? -32603, message: e.message, data: e.data } });
    }
  });
});

if (IN_EXTENSION) {
  // Versions up to 2.21 counted P2P trades on the toolbar icon. An update must not leave the last number there.
  chrome.alarms.clear?.('p2p');
  chrome.action?.setBadgeText?.({ text: '' });
}

// ---- the other mainnets, coins and public nodes (Chrome extension) -----------------------------
const NO_FEE_COIN = 'There is not enough of the main coin for the network fee';
/** Bitcoin or Solana code of a network, null for a network built like Ethereum. */
const chainOf = (net) => (CHAINS && (net.kind === 'bitcoin' || net.kind === 'solana') ? CHAINS[net.kind] : null);
/** Networks for the picker: Quinvium first, then the others, then those a site added. */
async function networkList() {
  const all = Object.values(await networks());
  const rank = (n) => (DEFAULT_NETWORKS[n.chainId] ? 0 : n.other ? 1 + CHAINS.ORDER.indexOf(String(n.chainId)) : 100);
  return all.sort((a, b) => rank(a) - rank(b));
}

/** Private key of an account on Bitcoin or Solana. Only accounts from the phrase have one. */
async function otherKey(net, index) {
  const s = await secrets();
  if (!s) throw rpcError(4100, 'The wallet is locked');
  const i = index ?? await local.get('selected', 0);
  if (!s.phrase || i >= await local.get('accountCount', 1)) throw new Error('An account imported from a private key works only on Quinvium and networks like Ethereum');
  return chainOf(net).key(s.phrase, i);
}
/** Address of an account on Bitcoin or Solana, null for an imported one. Remembered until the wallet locks: deriving it is slow. */
async function otherAddress(net, index) {
  const i = index ?? await local.get('selected', 0);
  const id = `${net.kind}:${i}`;
  const { derived = {} } = await session.get('derived');
  if (derived[id]) return derived[id];
  const key = await otherKey(net, i).catch(() => null);
  if (!key) return null;
  const address = chainOf(net).address(key);
  await session.set({ derived: { ...(await session.get('derived')).derived, [id]: address } });
  return address;
}
const sentFrom = async (net, address) => (await local.get('activity', [])).filter((a) => a.chainId === net.chainId && a.from === address);

async function otherOverview(net, accounts, selected) {
  const address = await otherAddress(net, selected);
  let balance = null;
  let online = true;
  try { if (address) balance = hexOf(await chainOf(net).balance(net, address)); } catch { online = false; }
  return { network: net, networks: await networkList(), accounts, account: accounts[selected] ?? null, selected, address, path: address ? chainOf(net).path(selected) : null, balance, online, activity: [], external: null, p2pTurn: 0 };
}

/** Coins the user added or removed on a network. */
async function coinLists(net) {
  return { added: (await local.get('coins', {}))[net.chainId] ?? [], hidden: (await local.get('hiddenCoins', {}))[net.chainId] ?? [] };
}
const coinKey = (net, token) => (net.kind === 'solana' ? token : token.toLowerCase());
/** Known stablecoins and the coins the user added, without the removed ones. */
async function watchedCoins(net) {
  const { added, hidden } = await coinLists(net);
  const known = (CHAINS?.KNOWN[net.chainId] ?? []).map((c) => ({ ...c, verified: true }));
  const list = [...known, ...added.filter((c) => !known.some((k) => coinKey(net, k.token) === coinKey(net, c.token)))];
  const keep = new Set(added.map((c) => coinKey(net, c.token)));
  return list.filter((c) => !hidden.includes(coinKey(net, c.token))).map((c) => ({ ...c, verified: !!c.verified, added: keep.has(coinKey(net, c.token)) }));
}
async function otherAssets(net) {
  const chain = chainOf(net);
  const address = chain ? await otherAddress(net) : await selectedAddress();
  if (!address) return [];
  const coins = await watchedCoins(net);
  const data = `0x70a08231${address.slice(2).toLowerCase().padStart(64, '0')}`;
  const rows = chain ? await chain.assets(net, address, coins)
    : await Promise.all(coins.map(async (c) => ({ ...c, balance: BigInt(await rpc('eth_call', [{ to: c.token, data }, 'latest'], net).then((x) => (x === '0x' ? 0 : x), () => 0)).toString() })));
  return rows.filter((c) => c.added || c.balance !== '0');
}

/** A payment's recipient on Bitcoin or Solana: whether it was paid before, or only imitates an address that was. */
async function otherRecipient(net, from, to) {
  const known = new Set((await sentFrom(net, from)).map((a) => a.token?.to ?? a.to));
  for (let i = 0; i < await local.get('accountCount', 1); i += 1) known.add(await otherAddress(net, i));
  if (known.has(to)) return { known: true, similar: null };
  const body = (a) => a.replace(/^bc1./, '');
  const t = body(to);
  const similar = [...known].filter(Boolean).find((k) => { const b = body(k); return b.slice(0, 3) === t.slice(0, 3) && b.slice(-3) === t.slice(-3); });
  return { known: false, similar: similar ?? null };
}
async function otherPayment(chain, net, { to, value, token, decimals, all }) {
  const from = await otherAddress(net);
  if (!from) await otherKey(net);   // says why there is no address
  if (!chain.valid(to)) throw new Error('Invalid recipient address');
  if (to === from) throw new Error('This is your own address');
  const coin = token ? (await watchedCoins(net)).find((c) => c.token === token) : null;
  if (token && !coin) throw new Error('This coin is not in the wallet');
  const amount = all && !coin ? null : ethers.parseUnits(value, coin ? coin.decimals : net.decimals ?? decimals);
  return { from, to, value: amount, token: coin, own: await sentFrom(net, from) };
}
async function otherQuote(chain, args) {
  const net = await currentNetwork();
  const p = await otherPayment(chain, net, args);
  const [q, recipient] = await Promise.all([chain.quote(net, p), otherRecipient(net, p.from, p.to)]);
  return { ...q, ...recipient };
}
async function otherSend(chain, net, args) {
  await touch();
  const p = await otherPayment(chain, net, args);
  const tx = await chain.send(net, { ...p, key: await otherKey(net), rate: Number(args.fee?.rate), maxFee: BigInt(args.fee?.max ?? 0) });
  try {
    await tx.broadcast();
  } catch (e) {
    // A refusal means it was not sent. Without an answer it may have been: it goes to the history, which follows it
    // and sends the same payment again, so the user does not pay twice.
    if (e.answered) throw e;
  }
  const activity = await local.get('activity', []);
  activity.unshift({
    hash: tx.id, chainId: net.chainId, from: p.from, to: p.to, value: (p.token ? 0n : p.value).toString(), at: Date.now(), raw: tx.raw, fee: tx.fee.toString(), ...(tx.until ? { until: tx.until } : {}),
    ...(p.token ? { token: { address: p.token.token, symbol: p.token.symbol, decimals: p.token.decimals, to: p.to, amount: p.value.toString() } } : {}),
  });
  await local.set('activity', activity.slice(0, 50));
  return tx.id;
}
/** Status of a payment sent from here. A final one is remembered. */
async function otherStatus(net, a) {
  if (a.final) return a.final;
  const s = await chainOf(net).status(net, a);
  if (s.status !== 'pending') await local.set('activity', (await local.get('activity', [])).map((x) => (x.hash === a.hash ? { ...x, final: s, raw: undefined } : x)));
  return s;
}
async function otherFeed(net) {
  const chain = chainOf(net);
  const address = await otherAddress(net);
  if (!address) return { items: [], address };
  const [chainRows, own] = [await chain.feed(net, address, await watchedCoins(net)).catch(() => []), await sentFrom(net, address)];
  const row = (r) => ({
    id: r.hash, hash: r.hash, time: r.time, status: r.status, block: r.block ?? null, kind: r.out ? undefined : 'received', out: r.out, in: !r.out, data: '0x', value: '1', fee: r.fee,
    from: r.out ? address : r.other, to: r.out ? r.other : address, legs: r.amounts.map((x) => ({ value: x.value, decimals: x.token?.decimals ?? net.decimals, symbol: x.token?.symbol ?? net.symbol, sign: x.sign, ...(x.token ? { token: x.token.token } : {}) })),
  });
  const items = chainRows.map(row);
  const missing = own.filter((a) => !items.some((r) => r.hash === a.hash)).slice(0, 15);
  items.push(...await Promise.all(missing.map(async (a) => {
    const s = await otherStatus(net, a).catch(() => a.final ?? { status: 'pending' });
    return row({ hash: a.hash, time: s.time ? s.time * 1000 : a.at, status: s.status, block: s.block, out: true, other: a.to, fee: s.fee ?? a.fee, amounts: [a.token ? { value: a.token.amount, sign: -1, token: { decimals: a.token.decimals, symbol: a.token.symbol, token: a.token.address } } : { value: a.value, sign: -1 }] });
  })));
  return { items: items.sort((x, y) => y.time - x.time), address };
}
async function otherDetail(net, hash) {
  const item = (await local.get('activity', [])).find((a) => a.hash === hash);
  const s = await otherStatus(net, item ?? { hash }).catch(() => ({ status: 'pending' }));
  return { status: s.status, blockNumber: s.block ?? null, timestamp: s.time ?? null, fee: s.fee ?? item?.fee ?? null, token: null, explorer: net.explorer };
}

/** Name, symbol and decimals of a token contract, or null when the address is not one. */
async function readToken(net, token) {
  if (net.kind === 'solana') return CHAINS.solana.findToken(net, token);
  if (net.kind === 'bitcoin' || !ethers.isAddress(token)) return null;
  const read = (data) => rpc('eth_call', [{ to: token, data }, 'latest'], net);
  const label = (x) => { try { return ethers.AbiCoder.defaultAbiCoder().decode(['string'], x)[0]; } catch { return x?.length === 66 ? ethers.toUtf8String(ethers.stripZerosRight(x)) : ''; } };
  const optional = (e) => { if (e.answered) return '0x'; throw e; };
  const [symbol, decimals, name, supply] = await Promise.all([read('0x95d89b41').catch(optional), read('0x313ce567').catch(optional), read('0x06fdde03').catch(optional), read('0x18160ddd').catch(optional)]);
  if (decimals === '0x' || supply === '0x' || BigInt(decimals) > 36n) return null;
  const clean = CHAINS?.cleanText ?? ((s, n) => String(s).slice(0, n));
  const address = ethers.getAddress(token.toLowerCase());
  return { token: address, symbol: clean(label(symbol), 12) || short6(address), name: clean(label(name), 40), decimals: Number(decimals) };
}
const short6 = (a) => `${a.slice(0, 6)}…`;
const known = (net, token) => (CHAINS?.KNOWN[net.chainId] ?? []).find((c) => coinKey(net, c.token) === coinKey(net, token));
const coinResult = async (net, c) => {
  const watched = net.other ? await watchedCoins(net) : (await coinLists(net)).added;
  const official = known(net, c.token);
  return {
    ...c, chainId: net.chainId, network: net.name, verified: !!official, listed: watched.some((w) => coinKey(net, w.token) === coinKey(net, c.token) && (w.added || !net.other)),
    // The same symbol as a known stablecoin at another address: most often a fake.
    imitates: !official && Object.values(CHAINS.KNOWN).flat().some((k) => k.symbol.toUpperCase() === c.symbol.toUpperCase().replace(/[^A-Z0-9]/g, '')),
  };
};

/** Where the lists of public Quinvium nodes are: nodes.json of the project's sites (ops/pages/nodes.mjs checks every node in it). */
const NODE_LISTS = { 52401: ['https://explorer.quinvium.com/nodes.json', 'https://quinvium.com/nodes.json', 'https://quinscan.org/nodes.json'], 52402: ['https://testnet.quinvium.com/nodes.json'] };
const OWN_NODES = { 52401: ['https://rpc.quinvium.com', 'https://rpc-backup.quinvium.com'], 52402: ['https://rpc1.quinvium.com'] };

// ---- commands from the extension's own windows ------------------------------------------
const commands = {
  async status() {
    const vault = await local.get('vault');
    const external = await externalWallet();
    return { initialized: !!vault || !!external, unlocked: !!external || !!(await secrets()), external: external ?? null };
  },
  /** Address of the signed-in wallet. Mining payouts go here; no other address can be set. */
  address: () => selectedAddress(),
  /** Sign-in with a wallet outside the app. A signature in the app window proved ownership of the address. */
  async setExternal({ kind, name, address, rdns }) {
    if (await local.get('vault')) throw new Error('Log out of the current wallet first');
    await chrome.storage.local.set({ external: { kind, name: String(name ?? kind).slice(0, 40), rdns: rdns ?? null, address: ethers.getAddress(address) }, selected: 0 });
    broadcast('accountsChanged', [ethers.getAddress(address)]);
    return true;
  },
  newMnemonic: () => ethers.Mnemonic.fromEntropy(crypto.getRandomValues(new Uint8Array(32))).phrase,
  async create({ phrase, password }) {
    if (typeof password !== 'string' || password.length < 10) throw new Error('The password must have at least 10 characters');
    const clean = phrase.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!ethers.Mnemonic.isValidMnemonic(clean)) throw new Error('Invalid recovery phrase');
    await local.set('vault', await encryptVault(clean, password));
    await local.set('accountCount', 1);
    await local.set('selected', 0);
    await openSession(clean, []);
    await touch();
    return true;
  },
  /** A wallet from a private key only, for example from another app. It has no phrase. */
  async createFromKey({ key, password }) {
    if (typeof password !== 'string' || password.length < 10) throw new Error('The password must have at least 10 characters');
    const clean = cleanKey(key);
    await local.set('vault', await encryptVault('', password));
    await saveKeys([clean], password);
    await local.set('accountCount', 0);
    await local.set('selected', 0);
    await openSession('', [clean]);
    await touch();
    return true;
  },
  async unlock({ password }) {
    const phrase = await decryptVault(await local.get('vault'), password);
    await openSession(phrase, await loadKeys(password));
    await touch();
    const a = await selectedAddress();
    broadcast('accountsChanged', a ? [a] : []);
    return true;
  },
  lock,
  /** The user is at the computer: extends the unlock but does not open a locked wallet. */
  async touch() {
    if (await secrets()) await touch();
    return true;
  },
  /** Verifies the password before a sensitive change in the app. Returns no secret. */
  async checkPassword({ password }) {
    await decryptVault(await local.get('vault'), password);
    await touch();
    return true;
  },
  autoLock: () => local.get('autoLockMinutes', AUTO_LOCK_MINUTES),
  async setAutoLock({ minutes }) {
    if (!(Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_LOCK_MINUTES)) throw new Error('Invalid lock time');
    await chrome.storage.local.set({ autoLockMinutes: minutes });
    if (await secrets()) await touch();
    return true;
  },
  /** How long the wallet stays unlocked, and whether it stays unlocked after the browser restarts (extension only). */
  async lockSettings() {
    return { minutes: await local.get('autoLockMinutes', AUTO_LOCK_MINUTES), keepAfterRestart: await keepsAfterRestart(), canKeep: IN_EXTENSION };
  },
  async setKeepAfterRestart({ on }) {
    if (!IN_EXTENSION) throw new Error('Not available here');
    await local.set('keepAfterRestart', !!on);
    const s = on ? await secrets() : null;
    if (s) await saveResume(s.phrase, s.keys);
    else if (!on) await dropResume();
    return true;
  },
  /** Sign-out. Pages learn about it immediately; the chosen network belongs to the device and stays. */
  async wipe() {
    for (const p of ports) p.postMessage({ event: 'accountsChanged', data: [] });
    const keep = await chrome.storage.local.get(['chainId', 'networks', 'enabledNetworks', 'pageChainId', 'explorer']);
    await chrome.storage.local.clear();
    await chrome.storage.local.set(keep);
    await session.clear();
    await dropResume();
    return true;
  },
  async overview() {
    const net = await currentNetwork();
    const accounts = await accountList();
    const selected = await local.get('selected', 0);
    if (chainOf(net)) return otherOverview(net, accounts, selected);
    const address = accounts[selected] ?? null;
    let balance = null;
    let online = true;
    try {
      if (address) balance = await rpc('eth_getBalance', [address, 'latest'], net);
    } catch { online = false; }
    const recent = (await local.get('activity', [])).filter((a) => a.chainId === net.chainId).slice(0, 10);
    const activity = online ? await withStatus(recent, net) : recent;
    return { network: net, networks: await networkList(), accounts, account: address, selected, address, balance, online, activity, external: await externalWallet(), p2pTurn: await local.get('p2pTurn', 0) };
  },
  /** Accounts for selection: name, balance and where the account comes from. */
  async accounts() {
    const net = await currentNetwork();
    const names = await local.get('accountNames', {});
    const s = await secrets();
    const ext = await externalWallet();
    if (ext) names[ext.address] ??= ext.name;
    const fromPhrase = s?.phrase || ext ? await local.get('accountCount', 1) : 0;
    const list = await accountList();
    const chain = chainOf(net);
    const shown = chain ? await Promise.all(list.map((_a, i) => otherAddress(net, i))) : list;
    const balanceOf = async (a) => { try { return !a ? null : chain ? hexOf(await chain.balance(net, a)) : await rpc('eth_getBalance', [a, 'latest'], net); } catch { return null; } };
    const balances = await Promise.all(shown.map(balanceOf));
    return list.map((address, i) => ({ address, shown: shown[i], name: names[address] ?? null, index: i, number: i + 1, imported: i >= fromPhrase, balance: balances[i] }));
  },
  async renameAccount({ address, name }) {
    const names = await local.get('accountNames', {});
    const clean = String(name ?? '').trim().slice(0, 24);
    if (clean) names[address] = clean;
    else delete names[address];
    await local.set('accountNames', names);
    return true;
  },
  /** Adds an account from a private key. The password confirms the owner and encrypts the key. */
  async importKey({ key, password }) {
    const clean = cleanKey(key);
    const s = await secrets();
    if (!s) throw new Error('The wallet is locked');
    await decryptVault(await local.get('vault'), password);
    const keys = await loadKeys(password);
    const known = (await accountList()).map((a) => a.toLowerCase());
    if (known.includes(new ethers.Wallet(clean).address.toLowerCase())) throw new Error('This account is already in the wallet');
    keys.push(clean);
    await saveKeys(keys, password);
    await session.set({ keys });
    if (await keepsAfterRestart()) await saveResume(s.phrase, keys);
    await local.set('selected', known.length);
    const a = await selectedAddress();
    broadcast('accountsChanged', [a]);
    return true;
  },
  /** Tokens the address holds. The node provides the list; a foreign network does not know it and only the main coin is shown. */
  async assets() {
    const net = await currentNetwork();
    if (net.other) return otherAssets(net);
    const address = await selectedAddress();
    if (!address) return [];
    const info = await rpc('aether_addressInfo', [address], net).catch(() => null);
    const coder = ethers.AbiCoder.defaultAbiCoder();
    const read = (to, data) => rpc('eth_call', [{ to, data }, 'latest'], net);
    const { added, hidden } = await coinLists(net);
    const listedTokens = (info?.tokens ?? []).filter((t) => !hidden.includes(t.toLowerCase()));
    const extra = added.map((c) => c.token).filter((t) => !listedTokens.some((x) => x.toLowerCase() === t.toLowerCase()));
    const kept = new Set(added.map((c) => c.token.toLowerCase()));
    const rows = await Promise.all([...listedTokens, ...extra].map(async (token) => {
      try {
        const [symbol, decimals, balance] = await Promise.all([read(token, '0x95d89b41'), read(token, '0x313ce567'), read(token, `0x70a08231${coder.encode(['address'], [address]).slice(2)}`)]);
        // Anyone chooses a token name. Only the list of verified addresses decides authenticity.
        const listed = net.registry ? await read(net.registry, `0x${ethers.id('listed(address)').slice(2, 10)}${coder.encode(['address'], [token]).slice(2)}`).catch(() => '0x0') : '0x0';
        return { token, symbol: coder.decode(['string'], symbol)[0].slice(0, 12), decimals: Number(decimals), balance: BigInt(balance).toString(), verified: BigInt(listed) === 1n };
      } catch { return null; }
    }));
    return rows.filter((r) => r && (r.balance !== '0' || kept.has(r.token.toLowerCase())));
  },
  /** Gas estimate for the summary before sending. */
  async quote({ to, value, token, decimals, all }) {
    const chain = chainOf(await currentNetwork());
    if (chain) return otherQuote(chain, { to, value, token, decimals, all });
    checkRecipient(to, token);
    const from = await selectedAddress();
    const tx = token ? tokenTransfer(token, to, value, decimals) : { to: ethers.getAddress(to), value: ethers.toBeHex(ethers.parseEther(value)) };
    const net = await currentNetwork();
    if (net.other && !token && BigInt(await rpc('eth_getBalance', [from, 'latest'], net)) <= BigInt(tx.value)) throw new Error(NO_FEE_COIN);
    const [{ prepared, fees }, recipient] = await Promise.all([prepareTx(from, tx, net), recipientCheck(to, net, from)]);
    if (!net.other) return { gas: BigInt(prepared.gasLimit).toString(), fees, ...recipient };
    const [l1, balance] = await Promise.all([l1Fee(net, prepared), rpc('eth_getBalance', [from, 'latest'], net)]);
    if (BigInt(balance) < BigInt(prepared.value) + BigInt(prepared.gasLimit) * BigInt(fees.tiers.slow.maxFee) + l1) throw new Error(NO_FEE_COIN);
    return { gas: BigInt(prepared.gasLimit).toString(), fees, l1Fee: l1.toString(), ...recipient };
  },
  async addAccount() {
    const s = await secrets();
    if (!s?.phrase) throw new Error('This wallet has no recovery phrase, so it cannot create new accounts');
    const count = await local.get('accountCount', 1);
    await local.set('accountCount', count + 1);
    await local.set('selected', count);
    const a = await selectedAddress();
    broadcast('accountsChanged', [a]);
    return true;
  },
  async selectAccount({ index }) {
    await local.set('selected', index);
    const a = await selectedAddress();
    broadcast('accountsChanged', [a]);
    return true;
  },
  async setNetwork({ chainId }) {
    const net = (await networks())[chainId];
    if (!net || (net.other && !net.enabled)) throw new Error('This network is not turned on');
    return setChain(net.chainId);
  },
  async setRpc({ chainId, rpc: url, community = false }) {
    if (!/^https?:\/\//.test(url)) throw new Error('The address must start with http:// or https://');
    const all = await networks();
    const net = { ...all[chainId], rpc: url, community: !!community };
    if (chainOf(net)) await chainOf(net).checkNode(net);
    else {
      const [remote, genesis] = await Promise.all([post(url, 'eth_chainId', [], 15000), GENESIS[chainId] ? post(url, 'eth_getBlockByNumber', ['0x0', false], 15000) : null]).catch(() => { throw rpcError(-32603, `Node ${url} is not reachable`); });
      // Another network can use the same chain ID; the first block tells them apart.
      if (BigInt(answer(remote) ?? -1) !== BigInt(chainId) || (genesis && String(genesis.result?.hash).toLowerCase() !== GENESIS[chainId])) throw new Error('This node belongs to a different network');
    }
    delete fallbackUntil[chainId];
    const stored = await local.get('networks', {});
    stored[chainId] = net;
    await local.set('networks', stored);
    return true;
  },
  async send({ to, value, fee, token, decimals, symbol, chainId }) {
    const net = await currentNetwork();
    // The payment was reviewed for one network; a change in another window must not send it on a different one.
    if (chainId !== undefined && String(chainId) !== String(net.chainId)) throw new Error('The network was changed meanwhile. Review the payment again.');
    const chain = chainOf(net);
    if (chain) return otherSend(chain, net, { to, value, fee, token, decimals, symbol });
    checkRecipient(to, token);
    const from = await selectedAddress();
    const tx = token ? tokenTransfer(token, to, value, decimals) : { to: ethers.getAddress(to), value: ethers.toBeHex(ethers.parseEther(value)) };
    const { prepared } = await prepareTx(from, tx, net);
    // A token transfer has a zero amount in the transaction. History therefore needs to know how much of what went to whom.
    const extra = token ? { token: { address: ethers.getAddress(token), symbol: String(symbol ?? '').slice(0, 12), decimals: Number(decimals), to: ethers.getAddress(to), amount: ethers.parseUnits(value, decimals).toString() } } : {};
    return signAndSend(from, applyFee(prepared, fee), undefined, extra);
  },
  activityFeed: async () => { const net = await currentNetwork(); return chainOf(net) ? otherFeed(net) : activityFeed(); },
  /** Details of a transaction from history: status, block, time and the fee actually paid. For a token transfer also its symbol. */
  async txDetail({ hash }) {
    const net = await currentNetwork();
    if (chainOf(net)) return otherDetail(net, hash);
    const item = (await local.get('activity', [])).find((a) => a.hash === hash) ?? null;
    const [receipt, tx] = await Promise.all([rpc('eth_getTransactionReceipt', [hash], net).catch(() => null), rpc('eth_getTransactionByHash', [hash], net).catch(() => null)]);
    const block = receipt ? await rpc('eth_getBlockByNumber', [receipt.blockNumber, false], net).catch(() => null) : null;
    const data = item?.data ?? tx?.input ?? '0x';
    const to = item?.to ?? tx?.to ?? null;
    let token = item?.token ?? null;
    if (!token && to && data.startsWith(TRANSFER_SELECTOR)) {
      const meta = await tokenMeta(to, net);
      const [recipient, amount] = ethers.AbiCoder.defaultAbiCoder().decode(['address', 'uint256'], `0x${data.slice(10)}`);
      if (meta) token = { address: ethers.getAddress(to), ...meta, to: recipient, amount: amount.toString() };
    }
    return {
      status: receipt ? (Number(receipt.status) === 1 ? 'ok' : 'failed') : item?.dropped ? 'dropped' : 'pending',
      blockNumber: receipt ? Number(receipt.blockNumber) : null,
      timestamp: block ? Number(block.timestamp) : null,
      fee: receipt ? (BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice ?? receipt.gasPrice ?? 0)).toString() : null,
      token,
      explorer: net.explorer || null,
    };
  },
  /** Latest movements of one asset of the account from the node index. A network without the Quinvium index returns null and the list is not shown. */
  async assetHistory({ token }) {
    const net = await currentNetwork();
    if (net.other) return null;
    const address = (await selectedAddress())?.toLowerCase();
    if (!address) return null;
    const row = (hash, timestamp, from, to, value) => ({ hash, timestamp, out: from.toLowerCase() === address, other: from.toLowerCase() === address ? to : from, value: BigInt(value).toString() });
    try {
      if (token) {
        const res = await rpc('aether_addressTransfers', [address, 50, 0], net);
        return res.items.filter((r) => r.token.toLowerCase() === token.toLowerCase() && r.value !== undefined).slice(0, 10).map((r) => row(r.hash, r.timestamp, r.from, r.to, r.value));
      }
      const res = await rpc('aether_txs', [{ address, limit: 25 }], net);
      return res.items.filter((x) => BigInt(x.value) > 0n && x.to).slice(0, 10).map((x) => row(x.hash, x.timestamp, x.from, x.to, x.value));
    } catch { return null; }
  },
  async feeOptions() { return feeEstimates(await currentNetwork()); },
  /** A stuck transaction: the same nonce with a higher fee. A cancellation is an empty payment to oneself. */
  async replaceTx({ hash, cancel }) {
    const old = (await local.get('activity', [])).find((a) => a.hash === hash);
    const net = (await networks())[old?.chainId] ?? await currentNetwork();
    // A foreign wallet chooses the nonce itself. A replacement would get the next number from it and a "speed-up" would pay twice.
    if (old?.external || (await externalWallet())) throw new Error('Speed up or cancel this transaction in the wallet that signed it.');
    if (old?.nonce === undefined) throw new Error('This transaction cannot be replaced');
    const fast = (await feeEstimates(net)).tiers.fast;
    const atLeast = (a, b) => (a > b ? a : b);
    const bump = (v) => (BigInt(v) * 11n + 9n) / 10n;   // the node wants at least 10 % more
    const tip = atLeast(bump(old.maxPriorityFeePerGas), BigInt(fast.tip));
    const maxFee = atLeast(atLeast(bump(old.maxFeePerGas), BigInt(fast.maxFee)), tip);
    const body = cancel ? { to: old.from, value: '0x0', data: '0x', gasLimit: '0x5208' } : { to: old.to, value: old.value, data: old.data, gasLimit: old.gasLimit };
    return signAndSend(old.from, { type: 2, chainId: old.chainId, nonce: old.nonce, ...body, maxFeePerGas: hexOf(maxFee), maxPriorityFeePerGas: hexOf(tip) }, hash);
  },
  async revealSeed({ password }) { return decryptVault(await local.get('vault'), password); },
  /** Private key of the selected account. Always requires the password, even when the wallet is unlocked. */
  async revealKey({ password }) {
    await decryptVault(await local.get('vault'), password);
    const net = await currentNetwork();
    const chain = chainOf(net);
    if (chain) return chain.exportKey(await otherKey(net));   // in the form other wallets of that network import
    return (await wallets())[await local.get('selected', 0)].privateKey;
  },
  /** Turns on another mainnet, after the user has read whose nodes will see the address. */
  async enableNetwork({ chainId }) {
    const net = (await networks())[chainId];
    if (!net?.other) throw new Error('This network is not turned on');
    await local.set('enabledNetworks', [...new Set([...await local.get('enabledNetworks', []), String(chainId)])]);
    return setChain(net.chainId);
  },
  /** The most that can be sent of the network's coin after the fee, as text in whole coins. */
  async maxAmount({ to }) {
    const net = await currentNetwork();
    const chain = chainOf(net);
    if (chain) {
      const from = await otherAddress(net);
      return ethers.formatUnits(from ? await chain.max(net, { from, to: String(to ?? '').trim(), own: await sentFrom(net, from) }) : 0n, net.decimals);
    }
    const from = await selectedAddress();
    const target = ethers.isAddress(to) ? to : from;
    const [balance, { prepared, fees }] = await Promise.all([rpc('eth_getBalance', [from, 'latest'], net), prepareTx(from, { to: target, value: '0x0' }, net)]);
    const left = BigInt(balance) - BigInt(prepared.gasLimit) * BigInt(fees.tiers.fast.maxFee) - await l1Fee(net, prepared);
    return ethers.formatEther(left > 0n ? left : 0n);
  },
  /** Finds a coin by its address on every network that is turned on, or a known one by its name. */
  async findCoins({ query }) {
    const q = String(query ?? '').trim();
    const nets = (await networkList()).filter((n) => (n.other ? n.enabled : n.chainId === 52401) && n.kind !== 'bitcoin');
    const now = await currentNetwork();
    if (now.kind !== 'bitcoin' && !nets.some((n) => n.chainId === now.chainId)) nets.push(now);
    const evm = /^0x[0-9a-fA-F]{40}$/.test(q);
    const found = [];
    let failed = 0;
    if (evm || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) {
      const ask = nets.filter((n) => (n.kind === 'solana') !== evm);
      await Promise.all(ask.map(async (n) => {
        try { const c = await readToken(n, q); if (c) found.push(await coinResult(n, c)); } catch { failed += 1; }
      }));
    } else if (q.length >= 2) {
      for (const n of nets) for (const c of CHAINS.KNOWN[n.chainId] ?? []) if (`${c.symbol} ${c.name}`.toLowerCase().includes(q.toLowerCase())) found.push(await coinResult(n, c));
    }
    const order = (c) => (c.chainId === now.chainId ? -1 : nets.findIndex((n) => n.chainId === c.chainId));
    return { items: found.sort((a, b) => order(a) - order(b)), failed, networks: nets.map((n) => n.name) };
  },
  async addCoin({ chainId, token }) {
    const net = (await networks())[chainId];
    // What is stored comes from the chain, not from the window.
    const coin = net && (known(net, token) ?? await readToken(net, token));
    if (!coin) throw new Error('No coin found at this address');
    const coins = await local.get('coins', {});
    coins[chainId] = [...(coins[chainId] ?? []).filter((c) => coinKey(net, c.token) !== coinKey(net, coin.token)), coin].slice(-60);
    const hidden = await local.get('hiddenCoins', {});
    hidden[chainId] = (hidden[chainId] ?? []).filter((t) => t !== coinKey(net, coin.token));
    await chrome.storage.local.set({ coins, hiddenCoins: hidden });
    return coin;
  },
  /** Takes a coin off the list. The coins themselves stay on the address and it can be added again. */
  async removeCoin({ chainId, token }) {
    const net = (await networks())[chainId];
    const key = coinKey(net, token);
    const coins = await local.get('coins', {});
    coins[chainId] = (coins[chainId] ?? []).filter((c) => coinKey(net, c.token) !== key);
    const hidden = await local.get('hiddenCoins', {});
    hidden[chainId] = [...new Set([...(hidden[chainId] ?? []), key])].slice(-200);
    await chrome.storage.local.set({ coins, hiddenCoins: hidden });
    return true;
  },
  /** Every public node of a Quinvium network: the project's own, those listed on GitHub and those shared from the app. */
  async publicNodes({ chainId }) {
    const own = OWN_NODES[chainId] ?? [];
    const urls = (list) => (Array.isArray(list) ? list : []).map((x) => String(x?.url ?? x ?? '').toLowerCase()).filter((u) => COMMUNITY_URL.test(u));
    const lists = await Promise.all([
      ...(NODE_LISTS[chainId] ?? []).map((u) => fetch(u, { signal: AbortSignal.timeout(6000) }).then((r) => r.json()).then((d) => urls(d?.[chainId])).catch(() => [])),
      ...own.map((u) => post(u, 'quinvium_publicNodes', [], 6000).then((d) => urls(d?.result)).catch(() => [])),
      local.get(`community.${chainId}`, []).then(urls),
    ]);
    const net = (await networks())[chainId];
    return { own, items: [...new Set([...own, ...lists.flat(), ...(net?.community ? [net.rpc] : [])])].slice(0, 80), current: net?.rpc ?? null, automatic: net?.rpc === DEFAULT_NETWORKS[chainId]?.rpc };
  },
  /** One node of the list: whether it is on the right network, its block and how fast it answers. */
  async probeNode({ chainId, url }) {
    const at = performance.now();
    try {
      const [id, genesis, head] = await Promise.all([post(url, 'eth_chainId', []), GENESIS[chainId] ? post(url, 'eth_getBlockByNumber', ['0x0', false]) : null, post(url, 'eth_blockNumber', [])]);
      const ok = BigInt(id.result) === BigInt(chainId) && (!genesis || String(genesis.result?.hash).toLowerCase() === GENESIS[chainId]);
      return ok ? { ok, block: Number(head.result), ms: Math.round(performance.now() - at) } : { ok };
    } catch { return { ok: false }; }
  },
  async setExplorer({ url }) {
    if (!EXPLORERS.includes(url)) throw new Error('Unknown Explorer');
    await local.set('explorer', url);
    return true;
  },
  explorers: async () => ({ items: EXPLORERS, current: (await networks())[52401].explorer }),
  async sites() { return Object.keys(await local.get('sites', {})); },
  async disconnectSite({ origin }) {
    const s = await local.get('sites', {});
    delete s[origin];
    await local.set('sites', s);
    return true;
  },
  approvalGet({ id }) {
    const a = approvals.get(id);
    return a ? { id: a.id, kind: a.kind, origin: a.origin, data: a.data, error: a.error } : null;
  },
  approvalAnswer({ id, ok, fee }) {
    const a = approvals.get(id);
    if (!a || (ok && !a.data)) return false;   // nothing can be approved before its details are known
    approvals.delete(a.id);
    if (ok) a.resolve({ fee });
    else a.reject(rpcError(4001, 'The user rejected the request'));
    return true;
  },
};

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // Sensitive commands may be called only by the extension's own pages, not by website content.
  const ownPage = sender.id === chrome.runtime.id && sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`);
  if (!ownPage || !commands[msg?.cmd]) {
    reply({ error: 'Command not allowed' });
    return false;
  }
  Promise.resolve().then(() => commands[msg.cmd](msg)).then((result) => reply({ result }), (e) => reply({ error: e.message }));
  return true;
});

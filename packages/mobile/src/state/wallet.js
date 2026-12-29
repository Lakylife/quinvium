// The wallet on this phone: whether it exists and is unlocked, its accounts, the node it reads from, and what it shows
// (balance, latest blocks, activity). Keys are read from secure storage only while the wallet is unlocked and are
// forgotten when it locks.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { secureRandom } from '../platform/random.js';
import { getSecret, getSecretJson, setSecret, setSecretJson, wipeSecrets } from '../platform/secure.js';
import { store } from '../platform/store.js';
import { biometricCheck, biometricKind } from '../platform/biometrics.js';
import { useSettings, useT } from './settings.js';
import { local4 } from '../core/p2p4-local.js';
import { networkOf } from '../core/networks.js';
import { createNodePool } from '../core/nodes.js';
import { accountAt, addressOfKey, cleanKey, normalizePhrase, rootFromPhrase } from '../core/wallet.js';
import { pinMatches, pinRecord, waitAfter } from '../core/pin.js';
import { activityFeed, moreActivity } from '../core/activity.js';
import { recentBlocks, usedAccounts } from '../core/chain.js';
import { feeEstimates } from '../core/fees.js';
import { broadcast, prepareTransfer, record, replacement, signTransfer } from '../core/transfer.js';

const Ctx = createContext(null);
const REFRESH_MS = 15_000;
const MAX_SENT = 50;
const nextTick = () => new Promise((r) => setTimeout(r, 30));

// Node pools live as long as the app, one per network and node setting, so switching back is instant.
const pools = new Map();
function poolFor(network, custom) {
  const key = `${network.chainId}|${custom ?? ''}`;
  if (!pools.has(key)) pools.set(key, createNodePool({ network, fetch: (...a) => fetch(...a), store, custom }));
  return pools.get(key);
}

// The list of sent transactions is changed from several places; one queue keeps the writes in order.
let sentQueue = Promise.resolve();
function changeSent(fn) {
  sentQueue = sentQueue.then(async () => {
    const list = await store.get('wallet.sent', []);
    await store.set('wallet.sent', fn(Array.isArray(list) ? list : []).slice(0, MAX_SENT));
  }).catch(() => {});
  return sentQueue;
}

export function WalletProvider({ children }) {
  const { settings, ready: settingsReady, update } = useSettings();
  const t = useT();
  const [status, setStatus] = useState('loading');   // loading | none | locked | ready
  const [meta, setMeta] = useState(null);             // { accounts: [{ address, index, kind, name }], selected, hasPhrase }
  const [bioKind, setBioKind] = useState(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const [data, setData] = useState({ balance: null, blocks: [], feed: null, online: null, at: 0 });
  const [nodeStatus, setNodeStatus] = useState(null);
  const [prompt, setPrompt] = useState(null);         // a PIN request: { reason, resolve }
  const [toastText, setToastText] = useState(null);
  const secrets = useRef(null);                       // { root, keys } while unlocked
  const draft = useRef(null);                         // onboarding: { phrase } or { key }
  const scan = useRef(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  const network = networkOf(settings.chainId);
  const nodeSetting = settings.nodes?.[network.chainId];
  const custom = local4?.network.rpc[0] ?? (nodeSetting?.mode === 'custom' && nodeSetting.url ? nodeSetting.url : null);
  const pool = useMemo(() => poolFor(network, custom), [network, custom]);
  const call = pool.call;
  const accounts = meta?.accounts ?? [];
  const selected = Math.min(meta?.selected ?? 0, Math.max(0, accounts.length - 1));
  const account = accounts[selected] ?? null;

  // ---- start ----------------------------------------------------------------------
  useEffect(() => {
    if (!settingsReady) return;
    (async () => {
      // A reinstalled app starts empty: on iOS the Keychain would otherwise keep the old wallet after the app was deleted.
      if (!(await store.get('app.installed', false))) {
        await wipeSecrets();
        await store.set('app.installed', true);
      }
      const saved = await store.get('wallet.meta', null);
      const pin = await getSecret('wallet.pin').catch(() => null);
      setBioKind(await biometricKind());
      if (!saved?.accounts?.length || !pin) {
        setStatus('none');
        return;
      }
      setMeta(saved);
      setStatus('locked');
    })();
  }, [settingsReady]);

  const saveMeta = useCallback(async (next) => {
    setMeta(next);
    await store.set('wallet.meta', next);
  }, []);

  // ---- toast ------------------------------------------------------------------------
  const toastTimer = useRef(null);
  const toast = useCallback((text) => {
    setToastText(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastText(null), 2200);
  }, []);

  // ---- onboarding -------------------------------------------------------------------
  const setDraft = useCallback((d) => { draft.current = d; }, []);
  const getDraft = useCallback(() => draft.current, []);

  /** Saves the wallet being created or restored, protected by the PIN. Turning a phrase into keys takes a moment. */
  const finishSetup = useCallback(async ({ pin, biometrics }) => {
    const d = draft.current;
    if (!d) throw new Error('Nothing to set up');
    await nextTick();
    let phrase = null;
    let root = null;
    let keys = [];
    let list;
    if (d.phrase) {
      phrase = normalizePhrase(d.phrase);
      root = rootFromPhrase(phrase);
      list = [{ address: accountAt(root, 0).address, index: 0, kind: 'phrase' }];
    } else {
      const key = cleanKey(d.key);
      keys = [key];
      list = [{ address: addressOfKey(key), index: 0, kind: 'key' }];
    }
    await wipeSecrets();
    if (phrase) {
      await setSecret('wallet.phrase', phrase);
      await setSecret('wallet.root', root);
    }
    await setSecretJson('wallet.keys', keys);
    await setSecretJson('wallet.pin', pinRecord(pin, secureRandom));
    await setSecretJson('wallet.pinFails', { count: 0, until: 0 });
    await store.set('wallet.sent', []);
    const next = { accounts: list, selected: 0, hasPhrase: !!phrase, restored: !!d.restored, discovered: !d.restored || !phrase, created: Date.now() };
    await saveMeta(next);
    update({ biometrics: !!biometrics });
    secrets.current = { root, keys };
    draft.current = null;
    setData({ balance: null, blocks: [], feed: null, online: null, at: 0 });
    setStatus('ready');
  }, [saveMeta, update]);

  // ---- lock -------------------------------------------------------------------------
  const openSecrets = useCallback(async () => {
    const [root, keys] = await Promise.all([getSecret('wallet.root'), getSecretJson('wallet.keys', [])]);
    secrets.current = { root, keys: Array.isArray(keys) ? keys : [] };
  }, []);

  /** Checks the PIN with the wait after wrong tries. Returns { ok } or { ok: false, wait, left }. */
  const checkPin = useCallback(async (pin) => {
    const fails = await getSecretJson('wallet.pinFails', { count: 0, until: 0 });
    if ((fails?.until ?? 0) > Date.now()) return { ok: false, wait: fails.until - Date.now() };
    await nextTick();
    const ok = pinMatches(pin, await getSecretJson('wallet.pin'));
    if (!ok) {
      const count = (fails?.count ?? 0) + 1;
      const until = Date.now() + waitAfter(count);
      await setSecretJson('wallet.pinFails', { count, until });
      return { ok: false, wait: until - Date.now(), left: Math.max(0, 5 - count) };
    }
    if (fails?.count) await setSecretJson('wallet.pinFails', { count: 0, until: 0 });
    return { ok: true };
  }, []);

  const unlock = useCallback(async (pin) => {
    const r = await checkPin(pin);
    if (r.ok) {
      await openSecrets();
      setStatus('ready');
    }
    return r;
  }, [checkPin, openSecrets]);

  const bioLabels = useMemo(() => ({ cancel: t('Cancel'), fallback: t('Use PIN') }), [t]);

  const unlockWithBiometrics = useCallback(async () => {
    if (!settings.biometrics || !bioKind) return false;
    const fails = await getSecretJson('wallet.pinFails', { count: 0, until: 0 });
    if ((fails?.until ?? 0) > Date.now()) return false;
    if (!(await biometricCheck(t('Unlock Quinvium Wallet'), bioLabels))) return false;
    await openSecrets();
    setStatus('ready');
    return true;
  }, [settings.biometrics, bioKind, t, bioLabels, openSecrets]);

  const lock = useCallback(() => {
    secrets.current = null;
    if (statusRef.current === 'ready') setStatus('locked');
  }, []);

  /** Removes the wallet from this phone. Settings and known nodes stay. */
  const wipe = useCallback(async () => {
    secrets.current = null;
    draft.current = null;
    await wipeSecrets();
    await store.removeMany(['wallet.meta', 'wallet.sent']);
    setMeta(null);
    setData({ balance: null, blocks: [], feed: null, online: null, at: 0 });
    update({ biometrics: false });
    setStatus('none');
  }, [update]);

  /**
   * Confirms that the owner is here before something sensitive: Face ID / fingerprint when turned on, otherwise the PIN.
   * Resolves to true or false.
   */
  const authenticate = useCallback(async (reason) => {
    if (settings.biometrics && bioKind && (await biometricCheck(reason, bioLabels))) return true;
    return new Promise((resolve) => setPrompt({ reason, resolve }));
  }, [settings.biometrics, bioKind, bioLabels]);

  const answerPrompt = useCallback((ok) => {
    setPrompt((p) => {
      p?.resolve(ok);
      return null;
    });
  }, []);

  // Locks after the chosen time in the background.
  useEffect(() => {
    let hiddenAt = 0;
    const sub = AppState.addEventListener('change', (s) => {
      setAppState(s);
      if (s === 'background') hiddenAt = Date.now();
      if (s === 'active' && hiddenAt) {
        const away = Date.now() - hiddenAt;
        hiddenAt = 0;
        if (away >= settings.autoLock * 60_000) lock();
      }
    });
    return () => sub.remove();
  }, [settings.autoLock, lock]);

  // ---- accounts ---------------------------------------------------------------------
  const privateKeyOf = useCallback((acc) => {
    const s = secrets.current;
    if (!s) throw new Error('The wallet is locked');
    if (acc.kind === 'phrase') {
      if (!s.root) throw new Error('The wallet key is missing');
      return accountAt(s.root, acc.index).privateKey;
    }
    const key = s.keys[acc.index];
    if (!key) throw new Error('The key of this account is missing');
    return key;
  }, []);

  const selectAccount = useCallback(async (i) => {
    if (!meta || i === selected) return;
    setData((d) => ({ ...d, balance: null, feed: null }));
    await saveMeta({ ...meta, selected: i });
  }, [meta, selected, saveMeta]);

  const addAccount = useCallback(async () => {
    if (!meta?.hasPhrase || !secrets.current?.root) throw new Error('This wallet has no recovery phrase, so it cannot create new accounts');
    const index = Math.max(-1, ...meta.accounts.filter((a) => a.kind === 'phrase').map((a) => a.index)) + 1;
    const { address } = accountAt(secrets.current.root, index);
    const list = [...meta.accounts, { address, index, kind: 'phrase' }];
    setData((d) => ({ ...d, balance: null, feed: null }));
    await saveMeta({ ...meta, accounts: list, selected: list.length - 1 });
  }, [meta, saveMeta]);

  const renameAccount = useCallback(async (address, name) => {
    if (!meta) return;
    const clean = String(name ?? '').trim().slice(0, 24);
    await saveMeta({ ...meta, accounts: meta.accounts.map((a) => (a.address === address ? { ...a, name: clean || undefined } : a)) });
  }, [meta, saveMeta]);

  // After a phrase is restored, the accounts used before come back in the same order.
  useEffect(() => {
    if (status !== 'ready' || !meta?.restored || meta.discovered || !secrets.current?.root) return;
    let gone = false;
    (async () => {
      const root = secrets.current.root;
      const last = await usedAccounts(call, (i) => accountAt(root, i).address).catch(() => null);
      if (gone || last === null) return;
      const extra = Array.from({ length: last }, (_, k) => ({ address: accountAt(root, k + 1).address, index: k + 1, kind: 'phrase' }));
      await saveMeta({ ...meta, accounts: [...meta.accounts, ...extra.filter((e) => !meta.accounts.some((a) => a.address === e.address))], discovered: true });
    })();
    return () => { gone = true; };
  }, [status, meta, call, saveMeta]);

  // ---- reading the chain -------------------------------------------------------------
  useEffect(() => {
    setNodeStatus(pool.status());
    return pool.subscribe(setNodeStatus);
  }, [pool]);

  const inFlight = useRef(null);
  const viewKey = `${account?.address ?? ''}|${network.chainId}|${custom ?? ''}`;
  const viewRef = useRef(viewKey);
  viewRef.current = viewKey;
  // The pages of activity read so far, for the account and network on screen. Reading them is queued, so a refresh and
  // "Show more" never overwrite each other's pages.
  const pagesRef = useRef({ key: '', pages: null });
  const feedQueue = useRef(Promise.resolve());
  const runFeed = useCallback((fn) => {
    const run = feedQueue.current.then(fn, fn);
    feedQueue.current = run.catch(() => {});
    return run;
  }, []);
  const tz = () => -new Date().getTimezoneOffset() * 60;
  const keepStatus = useCallback(async (feed) => {
    const done = new Map(feed.sent.filter((a) => a.done).map((a) => [a.hash, a]));
    if (done.size) await changeSent((list) => list.map((a) => (done.has(a.hash) && !a.done ? { ...a, ...done.get(a.hash) } : a)));
  }, []);

  const refresh = useCallback(async () => {
    if (statusRef.current !== 'ready' || !account || inFlight.current === viewKey) return;
    const key = viewKey;
    inFlight.current = key;
    try {
      const address = account.address;
      const [balance, blocks, feed] = await Promise.all([
        call('eth_getBalance', [address, 'latest']).then((v) => BigInt(v)).catch(() => null),
        recentBlocks(call, 5).catch(() => null),
        runFeed(async () => {
          const pages = pagesRef.current.key === key ? pagesRef.current.pages : undefined;
          const sent = await store.get('wallet.sent', []);
          const f = await activityFeed({ call, net: network, address, sent, tz: tz(), pages });
          if (viewRef.current === key) pagesRef.current = { key, pages: f.pages };
          return f;
        }).catch(() => null),
      ]);
      if (feed) await keepStatus(feed);
      // The user may have switched the account or the network meanwhile.
      if (viewRef.current !== key) return;
      setData((d) => ({
        balance: balance ?? d.balance,
        blocks: blocks ?? d.blocks,
        feed: feed ?? d.feed,
        online: balance !== null,
        at: Date.now(),
      }));
    } finally {
      if (inFlight.current === key) inFlight.current = null;
    }
  }, [account, call, network, viewKey, runFeed, keepStatus]);

  /** Reads older activity ("Show more"). Resolves to the new list, or null when nothing could be read. */
  const loadMore = useCallback(async () => {
    if (statusRef.current !== 'ready' || !account) return null;
    const key = viewKey;
    const feed = await runFeed(async () => {
      const pages = pagesRef.current.key === key ? pagesRef.current.pages : null;
      if (!pages) return null;
      const sent = await store.get('wallet.sent', []);
      const f = await moreActivity({ call, net: network, address: account.address, sent, tz: tz(), pages });
      if (viewRef.current === key) pagesRef.current = { key, pages: f.pages };
      return f;
    }).catch(() => null);
    if (!feed || viewRef.current !== key) return null;
    await keepStatus(feed);
    setData((d) => ({ ...d, feed }));
    return feed;
  }, [account, call, network, viewKey, runFeed, keepStatus]);

  // A new account or network starts from an empty screen.
  useEffect(() => {
    setData({ balance: null, blocks: [], feed: null, online: null, at: 0 });
  }, [viewKey]);

  useEffect(() => {
    if (status !== 'ready' || appState !== 'active' || !account) return undefined;
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [status, appState, account, refresh]);

  // ---- sending ----------------------------------------------------------------------
  const send = useCallback(async ({ to, value, gas, fees, tier }) => {
    const acc = account;
    const key = privateKeyOf(acc);
    const tx = await prepareTransfer(call, { chainId: network.chainId, from: acc.address, to, value, gas, fees, tier });
    const { raw, hash } = await signTransfer(key, tx);
    const sentHash = await broadcast(call, raw, hash);
    await changeSent((list) => [record(tx, sentHash, raw, { from: acc.address }), ...list]);
    setTimeout(refresh, 1500);
    return sentHash;
  }, [account, privateKeyOf, call, network.chainId, refresh]);

  /** Speeds up a stuck transaction (same nonce, higher fee) or cancels it (an empty payment to oneself). */
  const replace = useCallback(async (hash, { cancel = false } = {}) => {
    const list = await store.get('wallet.sent', []);
    const old = list.find((a) => a.hash === hash);
    if (!old || old.nonce === undefined) throw new Error('This transaction cannot be replaced');
    const acc = accounts.find((a) => a.address.toLowerCase() === String(old.from).toLowerCase());
    if (!acc) throw new Error('This transaction was sent from an account that is not in this wallet');
    const fees = await feeEstimates(call);
    const tx = replacement(old, fees, { cancel });
    const { raw, hash: newHash } = await signTransfer(privateKeyOf(acc), tx);
    const sentHash = await broadcast(call, raw, newHash);
    await changeSent((l) => [record(tx, sentHash, raw, { from: old.from }), ...l.map((a) => (a.hash === hash ? { ...a, replacedBy: sentHash } : a))]);
    setTimeout(refresh, 1500);
    return sentHash;
  }, [accounts, call, privateKeyOf, refresh]);

  const sentList = useCallback(() => store.get('wallet.sent', []), []);

  /** The private key of the account on screen, for steps signed on the phone (the P2P market). Only while unlocked. */
  const accountKey = useCallback(() => privateKeyOf(account), [account, privateKeyOf]);

  const revealSecrets = useCallback(async () => {
    const [phrase, keys] = await Promise.all([getSecret('wallet.phrase'), getSecretJson('wallet.keys', [])]);
    return { phrase, key: account?.kind === 'key' ? keys?.[account.index] ?? null : account ? privateKeyOf(account) : null };
  }, [account, privateKeyOf]);

  const value = useMemo(() => ({
    status, network, call, pool, nodeStatus, accounts, selected, account, hasPhrase: !!meta?.hasPhrase, bioKind, appState,
    data, refresh, loadMore, prompt, answerPrompt, toastText, toast,
    setDraft, getDraft, finishSetup, checkPin, unlock, unlockWithBiometrics, lock, wipe, authenticate,
    selectAccount, addAccount, renameAccount, send, replace, sentList, revealSecrets, accountKey, custom,
    setScan: (v) => { scan.current = v; },
    takeScan: () => { const v = scan.current; scan.current = null; return v; },
  }), [status, network, call, pool, nodeStatus, accounts, selected, account, meta, bioKind, appState, data, refresh, loadMore, prompt, answerPrompt,
    toastText, toast, setDraft, getDraft, finishSetup, checkPin, unlock, unlockWithBiometrics, lock, wipe, authenticate, selectAccount,
    addAccount, renameAccount, send, replace, sentList, revealSecrets, accountKey, custom]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useWallet = () => useContext(Ctx);

/** The name of an account as shown everywhere. */
export function accountName(t, acc, accounts) {
  if (!acc) return '';
  if (acc.name) return acc.name;
  if (acc.kind === 'key') return t('Imported account {n}', { n: acc.index + 1 });
  return t('Account {n}', { n: acc.index + 1 });
}

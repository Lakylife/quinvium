// The P2P market of the account on screen, shared by the P2P screen and the bell on the home screen: its trades and
// offers (read every 30 s while the app is open), what waits for it, and running one step of a trade with a notice that
// shows the progress and then goes away by itself (wish of 19 December 2026).
import { ZeroHash } from 'ethers';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { post } from '../core/jsonrpc.js';
import { marketOf, otherChain, readMine, waiting, STATE } from '../core/p2p.js';
import { WRITE, checkBuyerPrompt, trader } from '../core/p2p-actions.js';
import { view4 } from '../core/p2p4.js';
import { findSecret, freshSecret, hashOf } from '../core/p2p-secret.js';
import { getP2PSecret, setP2PSecret } from '../platform/secure.js';
import { store } from '../platform/store.js';
import { secureRandom } from '../platform/random.js';
import { useT } from './settings.js';
import { useWallet } from './wallet.js';

const Ctx = createContext(null);
const REFRESH_MS = 30_000;
const DONE_MS = 5000;     // a finished step's notice stays this long
const FAIL_MS = 9000;     // an error stays a little longer, to be read

export function P2PProvider({ children }) {
  const w = useWallet();
  const t = useT();
  const market = marketOf(w.network.chainId);
  const chainId = w.network.chainId;
  const me = w.status === 'ready' ? w.account?.address ?? null : null;
  const [mine, setMine] = useState(null);
  const [known, setKnown] = useState({});       // hash -> whether the phone has the secret of this purchase
  const [reports, setReports] = useState({});   // hash -> deadline of a signed report
  const [notice, setNotice] = useState(null);   // { tone: wait | done | fail, text, hash, chain }
  const [busy, setBusy] = useState(null);       // the step running now: `${name}:${id}`
  const remote = useMemo(() => (market ? otherChain(market.pair) : null), [market]);
  const view = `${chainId}|${me ?? ''}`;
  const viewRef = useRef(view);
  viewRef.current = view;
  const reading = useRef(false);
  const running = useRef(false);

  // Public notes of this account on this network: USDT lock ids not reported yet, a deposit waiting for its offer, the
  // number of the next secret.
  const memo = useMemo(() => {
    const scope = market?.v4 ? `${market.network.genesis}.${market.exchange}.` : '';
    const k = (key) => `p2p.${chainId}.${scope}${String(me).toLowerCase()}.${key}`;
    return { get: (key) => store.getStrict(k(key), null), set: (key, v) => store.set(k(key), v), remove: (key) => store.remove(k(key)) };
  }, [chainId, me, market]);

  /** The secret of a purchase: from secure storage, or found again from the account's key (a restored wallet). */
  // Hashes whose secret is not this account's (a purchase started in a browser), so the search is not repeated every round.
  const notOurs = useRef(new Set());
  const accountKey = w.accountKey;
  const secretOf = useCallback(async (hash) => {
    const saved = await getP2PSecret(chainId, hash).catch(() => null);
    if (saved) return saved;
    const h = String(hash).toLowerCase();
    if (!market || notOurs.current.has(h)) return null;
    let key;
    try { key = accountKey(); } catch { return null; }
    const found = findSecret(key, chainId, market.exchange, hash);
    if (!found) {
      notOurs.current.add(h);
      return null;
    }
    await setP2PSecret(chainId, hash, found.secret);
    return found.secret;
  }, [chainId, market, accountKey]);

  const load = useCallback(async () => {
    if (!market || !me || reading.current) return;
    reading.current = true;
    const at = view;
    try {
      const m = await readMine(w.call, market, me, {
        remote, counterOf: (h) => memo.get(`counter.${h}`), pendingOf: (h) => memo.get(`pending.${h}`),
        claimOf: (id) => memo.get(`pending.claim.${id}`),
      });
      // Purchases where this phone needs the secret: does it have it? And reports this wallet signed for the seller.
      const buys = m.trades.filter((x) => !x.sale && !x.iSell && x.hashlock !== ZeroHash && (x.state === STATE.reserved || x.state === STATE.locked));
      const k = {};
      const r = {};
      await Promise.all(buys.map(async (x) => {
        const h = x.hashlock.toLowerCase();
        k[h] = !!(await secretOf(x.hashlock));
        r[h] = (await memo.get(`report.${x.hashlock}`)) ?? 0;
      }));
      if (viewRef.current !== at) return;
      setKnown(k);
      setReports(r);
      setMine(m);
    } catch {
      // The next round tries again; the screen keeps what it had.
    } finally {
      reading.current = false;
    }
  }, [market, me, remote, w.call, memo, secretOf, view]);

  useEffect(() => { setMine(null); setKnown({}); setReports({}); notOurs.current = new Set(); }, [view]);

  useEffect(() => {
    if (!market || !me || w.appState !== 'active') return undefined;
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [market, me, w.appState, load]);

  /** What the step function of a trade needs to know about this phone. */
  const ctxOf = useCallback((x) => {
    if (x.sale || x.iSell || x.hashlock === ZeroHash) return {};
    const h = x.hashlock.toLowerCase();
    return { secret: known[h], reportSent: reports[h] ?? 0 };
  }, [known, reports]);

  const bell = useMemo(() => (market && mine ? waiting(mine, market.pair, Date.now() / 1000, ctxOf) : []), [market, mine, ctxOf]);

  // The notice goes away by itself once a step has finished.
  const timer = useRef(null);
  const show = useCallback((n) => {
    clearTimeout(timer.current);
    setNotice(n);
    if (n && n.tone !== 'wait') timer.current = setTimeout(() => setNotice(null), n.tone === 'fail' ? FAIL_MS : DONE_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** The network's own node (or the user's own), asked directly: the steps that lock coins or reveal the secret trust only it. */
  const trusted = useCallback(async () => {
    const url = w.custom ?? w.network.rpc[0];
    const call = (method, params = []) => post((...a) => fetch(...a), url, method, params, 15_000);
    if (Number(BigInt(await call('eth_chainId', []))) !== chainId) throw new Error('Another network');
    return call;
  }, [w.custom, w.network, chainId]);

  /**
   * Runs one step after the owner confirms it (Face ID, fingerprint or PIN). `name` is a step of p2p-actions.js, `arg`
   * its trade or offer. Resolves to true when it went through. `describe(error)` turns a refusal into words.
   */
  const run = useCallback(async (name, arg, { reason, done, describe, extra } = {}) => {
    if (!market || !me || busy || running.current) return false;
    running.current = true;
    const id = `${name}:${arg?.id ?? ''}`;
    setBusy(id);
    const words = (what, x = {}) => ({
      confirm: x.chain === 'other' ? t('Sending to {network}…', { network: market.pair.network }) : t('Sending to Quinvium…'),
      sent: t('Sent, waiting for the block…'),
      signed: t('Signed and handed to the network. The seller sends it and takes the fee from the {coin} you receive.', { coin: w.network.symbol }),
    }[what]);
    try {
      await checkBuyerPrompt(name, arg, { memo, trusted, remote, pair: market.pair, me });
      if (viewRef.current !== view || !(await w.authenticate(reason ?? t('Confirm the P2P step'))) || viewRef.current !== view) return false;
      const key = w.accountKey();
      const tr = trader({
        market, chainId, me, privateKey: key, random: secureRandom, call: w.call, trusted, remote, memo,
        secrets: {
          of: secretOf,
          async fresh() {
            const start = (await memo.get('next')) ?? 0;
            const used = async (h) => (market.v4 && await view4(w.call, market.exchange, 'hashGiven', [h]))
              || WRITE.decodeFunctionResult('tradeByHashlock', await w.call('eth_call', [{ to: market.exchange, data: WRITE.encodeFunctionData('tradeByHashlock', [h]) }, 'latest']))[0] !== 0n;
            const s = await freshSecret(key, chainId, market.exchange, start, used);
            // Saved before it is used, so a closed app never loses the key to coins already locked.
            await setP2PSecret(chainId, s.hash, s.secret);
            await memo.set('next', s.index + 1);
            return hashOf(s.secret);
          },
        },
        progress: (what, x) => show({ tone: 'wait', text: words(what, x), hash: x?.hash, chain: x?.chain }),
      });
      await tr[name](arg, extra);
      show({ tone: 'done', text: done ?? t('Done') });
      return true;
    } catch (e) {
      show({ tone: 'fail', text: describe ? describe(e) : String(e?.message ?? e), hash: e?.hash });
      return false;
    } finally {
      running.current = false;
      setBusy(null);
      load();
    }
  }, [market, me, busy, w, t, chainId, trusted, remote, memo, secretOf, show, load, view]);

  const value = useMemo(() => ({ market, remote, mine, bell, ctxOf, load, run, busy, notice, dismiss: () => show(null) }),
    [market, remote, mine, bell, ctxOf, load, run, busy, notice, show]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useP2P = () => useContext(Ctx);

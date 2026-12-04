// Which node the wallet reads the chain from. There is no server of the wallet's own: it uses the network's node and,
// when that one does not answer, the public nodes people share from the Quinvium app ("Share node publicly").
// The policy is the same as in the Explorer (packages/explorer/public/app.js):
//   - a node is used only when it shows the right chain ID and the network's genesis block,
//   - the node with the newest Quinvium release comes first (web3_clientVersion). A version counts only up to the newest
//     release named in nodes.json, so a node cannot win by claiming a version that does not exist,
//   - otherwise the network's own nodes come first. A community node replaces them only when it runs a newer release and
//     shows the same settled block as they do, or when none of them answers: anyone can announce community nodes, and a
//     crowd of them must not outvote the network's node,
//   - nodes that answer are compared on a settled block; a node on another branch than the majority is skipped,
//   - a node more than a few blocks behind the best one is not used.
// Signing never leaves the phone, so a node can at worst refuse a transaction or show wrong data.
import { post, NodeDown } from './jsonrpc.js';

/** An https address of a community node: a host name only, no IP literal, port or path (as the node checks it). */
export const NODE_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
/** A node of the user's own: https with an optional port and path. */
export const CUSTOM_URL = /^https:\/\/[a-z0-9.-]+(:\d{2,5})?(\/[\w./-]*)?$/i;

export const MAX_BEHIND = 3;          // blocks a node may trail the best one and still be used
export const DEAD_MS = 180_000;       // a node that failed is not asked again for this long
export const RECHECK_MS = 600_000;    // nodes are compared again this often
const PROBE_MS = 6_000;
const CALL_MS = 15_000;
const SETTLED = 6;                    // the block this deep below the lowest head is compared between nodes
const MAX_COMMUNITY = 16;             // remembered community nodes
const MAX_PROBED = 10;                // community nodes asked in one comparison

export const hostOf = (url) => String(url ?? '').replace(/^[a-z]+:\/\//i, '').replace(/[/?#].*$/, '');

/** The release a node runs, from web3_clientVersion such as "quintium-node/2.17.0": "2.17.0", or null. */
export function versionOf(client) {
  const m = /(\d{1,4})\.(\d{1,4})\.(\d{1,4})/.exec(String(client ?? ''));
  return m ? `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}` : null;
}

/** Compares two versions such as "2.17.0": negative when a is older, positive when newer, 0 when the same. */
export function compareVersions(a, b) {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const newest = (versions) => versions.filter(Boolean).reduce((top, v) => (!top || compareVersions(v, top) > 0 ? v : top), null);

const cleanList = (list) => (Array.isArray(list) ? list : [])
  .map((n) => String(n?.url ?? n ?? '').toLowerCase())
  .filter((u) => NODE_URL.test(u));

/**
 * @param {object} o
 * @param {{ chainId: number, rpc: string[], lists: string[], genesis: string }} o.network
 * @param {typeof fetch} o.fetch
 * @param {{ get(key: string, fallback: any): Promise<any>, set(key: string, value: any): Promise<void> }} o.store
 * @param {string|null} [o.custom] the user's own node; when set, only that node is used
 * @param {() => number} [o.now]
 */
export function createNodePool({ network, fetch: fetchFn, store, custom = null, now = () => Date.now() }) {
  const chainId = network.chainId;
  const KEY = `nodes.community.${chainId}`;
  const own = network.rpc;
  const verified = new Set();
  const dead = new Map();
  const listeners = new Set();
  let current = null;
  let report = [];
  let checkedAt = 0;
  let listsAt = -Infinity;
  let picking = null;
  let release = null;    // the newest release, from nodes.json

  const isDead = (url) => (dead.get(url) ?? 0) > now();

  async function remembered() {
    return cleanList(await store.get(KEY, []));
  }

  async function remember(list) {
    const fresh = cleanList(list);
    if (!fresh.length) return;
    await store.set(KEY, [...new Set([...fresh, ...(await remembered())])].slice(0, MAX_COMMUNITY));
  }

  /**
   * nodes.json published with the website and the Explorer: works even when every node we know is down, and names the
   * newest release (ops/pages/nodes.mjs).
   */
  async function loadLists() {
    if (now() - listsAt < RECHECK_MS) return;
    listsAt = now();
    await Promise.all(network.lists.map(async (url) => {
      let timer;
      try {
        const res = await Promise.race([
          fetchFn(url, { headers: { Accept: 'application/json' } }),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), PROBE_MS); }),
        ]);
        const data = await res.json();
        release = newest([release, versionOf(data?.release)]);
        await remember(data?.[chainId]);
      } catch { /* the site is down or the list is not published there */ } finally {
        clearTimeout(timer);
      }
    }));
  }

  /** The verified public nodes a node knows (quinvium_publicNodes). */
  function learnFrom(url) {
    post(fetchFn, url, 'quinvium_publicNodes', [], PROBE_MS)
      .then((list) => remember(Array.isArray(list) ? list.slice(0, 8) : []))
      .catch(() => {});
  }

  async function probe(url, kind) {
    const started = now();
    try {
      const [id, genesis, head, client] = await Promise.all([
        post(fetchFn, url, 'eth_chainId', [], PROBE_MS),
        verified.has(url) ? null : post(fetchFn, url, 'eth_getBlockByNumber', ['0x0', false], PROBE_MS),
        post(fetchFn, url, 'eth_blockNumber', [], PROBE_MS),
        // Which release the node runs; a node that does not say is still used, only never as the newest one.
        post(fetchFn, url, 'web3_clientVersion', [], PROBE_MS).catch(() => null),
      ]);
      const ms = Math.max(1, now() - started);
      if (BigInt(id) !== BigInt(chainId)) return { url, kind, state: 'wrong-chain' };
      if (!verified.has(url)) {
        if (String(genesis?.hash ?? '').toLowerCase() !== network.genesis) return { url, kind, state: 'wrong-genesis' };
        verified.add(url);
      }
      dead.delete(url);
      return { url, kind, state: 'ok', height: Number(BigInt(head)), ms, version: versionOf(client) };
    } catch (e) {
      return { url, kind, state: e?.answered ? 'refused' : 'down' };
    }
  }

  /**
   * Nodes that answer are compared on a settled block. While a network's own node answers, its block is the reference
   * and every community node is checked against it (sameBranch); otherwise only a real majority of the community nodes
   * decides which branch is right.
   */
  async function compare(results) {
    const alive = results.filter((r) => r.state === 'ok');
    const ownAlive = alive.filter((r) => r.kind === 'own');
    const voters = ownAlive.length ? ownAlive : alive;
    if (alive.length < 2) return;
    const settled = Math.min(...voters.map((r) => r.height)) - SETTLED;
    if (settled < 1) return;
    const tag = `0x${settled.toString(16)}`;
    const hashes = await Promise.all(alive.map((r) => post(fetchFn, r.url, 'eth_getBlockByNumber', [tag, false], PROBE_MS)
      .then((b) => (b?.hash ? String(b.hash).toLowerCase() : null), () => null)));
    const votes = new Map();
    alive.forEach((r, i) => { if (hashes[i] && voters.includes(r)) votes.set(hashes[i], (votes.get(hashes[i]) ?? 0) + 1); });
    const total = [...votes.values()].reduce((a, b) => a + b, 0);
    const [top, count] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
    // A single network's node is a reference by itself; among several nodes only a real majority decides.
    if (!top || (count * 2 <= total)) return;
    alive.forEach((r, i) => {
      if (hashes[i] === top) r.sameBranch = true;
      else if (hashes[i]) r.state = 'other-branch';
    });
  }

  /**
   * The node to use among those that answer, are on the right branch and not behind: the newest release first, then
   * the network's own node, the one in use, the fastest. While a network's own node answers, a community node competes
   * only when it runs a newer release than the network's nodes and showed the same settled block.
   */
  function choose(fresh) {
    const own = fresh.filter((r) => r.kind === 'own');
    // Without a known newest release, no community node counts as newer than the network's own one.
    const cap = release ?? newest(own.map((r) => r.version));
    const ver = (r) => (r.version && cap && compareVersions(r.version, cap) <= 0 ? r.version : null);
    const ownTop = newest(own.map(ver));
    const pool = !own.length ? fresh
      : [...own, ...fresh.filter((r) => r.kind !== 'own' && r.sameBranch && ver(r) && ownTop && compareVersions(ver(r), ownTop) > 0)];
    const top = newest(pool.map(ver));
    const best = top ? pool.filter((r) => ver(r) === top) : pool;
    const owned = best.filter((r) => r.kind === 'own');
    const among = owned.length ? owned : best;
    return among.find((r) => r.url === current) ?? [...among].sort((a, b) => a.ms - b.ms)[0] ?? null;
  }

  async function compareAll(skipDead) {
    if (custom) {
      const r = await probe(custom, 'custom');
      report = [r];
      current = r.state === 'ok' ? custom : null;
      checkedAt = now();
      return current;
    }
    const ask = (url, kind) => (skipDead && isDead(url) ? { url, kind, state: 'down' } : probe(url, kind));
    // The published lists are read at most every ten minutes, alongside the nodes: they name the newest release too.
    const lists = loadLists();
    let community = (await remembered()).filter((u) => !own.includes(u)).slice(0, MAX_PROBED);
    const results = await Promise.all([...own.map((u) => ask(u, 'own')), ...community.map((u) => ask(u, 'community'))]);
    await lists;
    // Nothing answers, or no community node is known yet: ask the nodes from the published lists too.
    if (!results.some((r) => r.state === 'ok') || !community.length) {
      const more = (await remembered()).filter((u) => !own.includes(u) && !community.includes(u)).slice(0, MAX_PROBED);
      community = [...community, ...more];
      results.push(...await Promise.all(more.map((u) => ask(u, 'community'))));
    }
    await compare(results);
    const usable = results.filter((r) => r.state === 'ok');
    const ownUsable = usable.filter((r) => r.kind === 'own');
    // The best block comes from the network's own nodes while one answers, so a community node cannot push them aside.
    const best = Math.max(-1, ...(ownUsable.length ? ownUsable : usable).map((r) => r.height));
    for (const r of usable) if (r.height < best - MAX_BEHIND) r.state = 'behind';
    const chosen = choose(usable.filter((r) => r.state === 'ok'));
    current = chosen?.url ?? null;
    const rank = (r) => (r.url === current ? 0 : r.state === 'ok' ? 1 : r.state === 'behind' ? 2 : 3);
    report = results.sort((a, b) => rank(a) - rank(b) || (a.ms ?? 1e9) - (b.ms ?? 1e9));
    for (const r of report) r.used = r.url === current;
    checkedAt = now();
    if (current) learnFrom(current);
    return current;
  }

  /** Compares the nodes again. Concurrent callers share one comparison. */
  function pick({ skipDead = false } = {}) {
    picking ??= compareAll(skipDead).finally(() => {
      picking = null;
      for (const fn of listeners) fn(status());
    });
    return picking;
  }

  async function ensure() {
    if (current && !isDead(current) && now() - checkedAt < RECHECK_MS) return current;
    return pick({ skipDead: true });
  }

  /** A JSON-RPC call to the node in use. When that node does not answer, the next good one gets the same call once. */
  async function call(method, params = []) {
    const url = await ensure();
    if (!url) throw new NodeDown(custom ? 'Your node does not answer' : 'No Quinvium node answers right now');
    try {
      return await post(fetchFn, url, method, params, CALL_MS);
    } catch (e) {
      if (e?.answered || custom) throw e;
      dead.set(url, now() + DEAD_MS);
      current = null;
      const next = await pick({ skipDead: true });
      if (!next || next === url) throw e;
      return post(fetchFn, next, method, params, CALL_MS);
    }
  }

  function status() {
    const used = report.find((r) => r.url === current) ?? null;
    return {
      mode: custom ? 'custom' : 'auto',
      current,
      used,
      report: report.map((r) => ({ ...r })),
      found: report.filter((r) => r.state === 'ok' || r.state === 'behind').length,
      checkedAt,
      release,
    };
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /**
   * A community node the user adds by hand. It must pass the same checks as any other; then it is remembered and the
   * nodes are compared again. Like every community node, it is used when none of the network's nodes answers, or when
   * it runs a newer release than they do. Returns null when it was added, or the reason why not.
   */
  async function add(url) {
    const u = String(url ?? '').trim().toLowerCase().replace(/\/+$/, '');
    if (!NODE_URL.test(u)) return 'address';
    const r = await probe(u, 'community');
    if (r.state !== 'ok') return r.state;
    await remember([u]);
    await pick();
    return null;
  }

  return { call, pick, ensure, status, subscribe, remembered, add };
}

/**
 * Checks a node the user wants to use: it must answer with the network's chain ID and genesis block.
 * Returns null when it is fine, or the reason.
 */
export async function checkNode(fetchFn, network, url) {
  if (!CUSTOM_URL.test(url)) return 'address';
  try {
    const [id, genesis] = await Promise.all([
      post(fetchFn, url, 'eth_chainId', [], PROBE_MS),
      post(fetchFn, url, 'eth_getBlockByNumber', ['0x0', false], PROBE_MS),
    ]);
    if (BigInt(id) !== BigInt(network.chainId)) return 'wrong-chain';
    if (String(genesis?.hash ?? '').toLowerCase() !== network.genesis) return 'wrong-genesis';
    return null;
  } catch (e) {
    return e?.answered ? 'refused' : 'down';
  }
}

// Cloudflare Worker that serves the network's RPC from community nodes, only on its own host name rpc-backup.quinvium.com
// (a Custom Domain of the Worker). Never put it on rpc.quinvium.com or another address with everyday traffic: the free plan
// has 100,000 Worker requests a day, and a route on rpc.quinvium.com used them all up on 19 November 2026. Clients reach it
// only as their second RPC address; the Explorer, the website and the extension pick community nodes from nodes.json.
// Anyone can carry the traffic: a node shared with the app's "Share node publicly" announces its https address, the
// network's nodes check it and list it (quinvium_publicNodes), and the Explorer and the website save the list (nodes.json).
// No token, registry or approval. This Worker trusts none of them on their word and checks every node itself:
//   - the mainnet chain ID and genesis block,
//   - a head at most MAX_LAG blocks behind the best head it sees,
//   - the same block at a settled height as the majority of the nodes (a node on a fork or lying about the chain drops out).
// A node that fails a check or a request is skipped until the next check. Requests are spread at random over the healthy nodes.
// PRIMARY (a Worker variable, default https://rpc.quinvium.com/) is asked first while it exists, answers and keeps up with the
// network (a server that answers with an old block or does not answer is skipped until the next check); set it to "none" when
// our server is gone. The Worker never sends a request to its own host name. No keys and no state except
// a short in-memory cache.

const CHAIN_ID = 52401n;
const GENESIS = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';
// The Explorer's copy is rebuilt every 15 minutes, the website's on every deploy.
const NODES_JSON = ['https://explorer.quinvium.com/nodes.json', 'https://quinvium.com/nodes.json'];
const ORIGIN_TIMEOUT_MS = 6_000;
const NODE_TIMEOUT_MS = 8_000;
// Health checks (chain ID, head, settled block, node lists, the primary server's head): a node that is well answers these in
// well under a second, and a check waits for its slowest node, so one node that hangs must not hold up the round.
const CHECK_TIMEOUT_MS = 3_000;
const LIST_TTL_MS = 5 * 60_000;      // how long the list of community nodes is kept
const HEALTH_TTL_MS = 60_000;        // how often heads and the settled block are compared
const CHAIN_TTL_MS = 10 * 60_000;    // how often chain ID and genesis are checked again
const MAX_NODES = 12;                // nodes checked per round (each costs a few of the 50 subrequests a request may make)
const MAX_TRIES = 3;                 // nodes tried for one request
const MAX_LAG = 20n;
const SETTLED = 6n;
const MAX_BODY = 1_000_000;
const DEFAULT_PRIMARY = 'https://rpc.quinvium.com/';
const NODE_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
const json = { 'Content-Type': 'application/json', ...cors };

let list = { at: 0, nodes: [] };
let health = { at: 0, healthy: [], head: 0n };
let primaryCheck = { at: 0, behind: false };
const onChainAt = new Map();   // url -> time of the last successful chain ID and genesis check

/** For tests: forget everything cached. */
export function reset() {
  list = { at: 0, nodes: [] };
  health = { at: 0, healthy: [], head: 0n };
  primaryCheck = { at: 0, behind: false };
  onChainAt.clear();
}

const rpcBody = (method, params = []) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
async function post(url, body, ms) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
async function call(url, method, params = [], ms = NODE_TIMEOUT_MS) {
  const d = JSON.parse(await post(url, rpcBody(method, params), ms));
  if (d.error || d.result === undefined) throw new Error('no result');
  return d.result;
}
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };

/** Primary server, unless it is switched off or is this Worker itself. */
function primaryOf(env, self) {
  const p = String(env.PRIMARY ?? DEFAULT_PRIMARY).trim();
  if (!p || p === 'none' || !/^https:\/\//.test(p) || hostOf(p) === self) return null;
  return p;
}

/** Community node addresses: no IP literals, never this Worker or the primary server. */
const clean = (items, skip) => (Array.isArray(items) ? items : [])
  .map((n) => String(n?.url ?? n ?? '').toLowerCase().replace(/\/$/, ''))
  .filter((u) => NODE_URL.test(u) && !skip.has(hostOf(u)));

/** The website's saved list and what the primary server and the known nodes list; the last good list stays in memory. */
async function communityNodes(primary, skip) {
  if (Date.now() - list.at < LIST_TTL_MS && list.nodes.length) return list.nodes;
  const found = new Set(list.nodes);
  const gossip = (src) => call(src, 'quinvium_publicNodes', [], CHECK_TIMEOUT_MS).then((r) => clean(r, skip).forEach((u) => found.add(u))).catch(() => {});
  await Promise.all([
    ...NODES_JSON.map((src) => fetch(src, { signal: AbortSignal.timeout(NODE_TIMEOUT_MS), cf: { cacheTtl: 300 } })
      .then((r) => r.json()).then((d) => clean(d?.[String(CHAIN_ID)], skip).forEach((u) => found.add(u))).catch(() => {})),
    primary ? gossip(primary) : null,
  ]);
  // Every node shares the nodes it verified itself, so the list keeps growing without any server of ours.
  await Promise.all([...found].sort(() => Math.random() - 0.5).slice(0, 3).map(gossip));
  list = { at: Date.now(), nodes: [...found].slice(0, 32) };
  return list.nodes;
}

async function onMainnet(url) {
  if (Date.now() - (onChainAt.get(url) ?? 0) < CHAIN_TTL_MS) return true;
  try {
    const [id, block] = await Promise.all([call(url, 'eth_chainId', [], CHECK_TIMEOUT_MS), call(url, 'eth_getBlockByNumber', ['0x0', false], CHECK_TIMEOUT_MS)]);
    const ok = BigInt(id) === CHAIN_ID && String(block?.hash).toLowerCase() === GENESIS;
    if (ok) onChainAt.set(url, Date.now()); else onChainAt.delete(url);
    return ok;
  } catch { onChainAt.delete(url); return false; }
}

/** Nodes on mainnet, close to the best head and agreeing with the majority on a settled block. */
async function healthyNodes(primary, skip) {
  if (Date.now() - health.at < HEALTH_TTL_MS) return health.healthy;
  // While the check runs, other requests keep the last healthy nodes instead of each starting a check of their own; only a
  // Worker that has none yet waits for it.
  if (health.healthy.length) health = { ...health, at: Date.now() };
  const nodes = (await communityNodes(primary, skip)).slice().sort(() => Math.random() - 0.5).slice(0, MAX_NODES);
  const heads = (await Promise.all(nodes.map(async (url) => {
    const [ok, head] = await Promise.all([onMainnet(url), call(url, 'eth_blockNumber', [], CHECK_TIMEOUT_MS).then(BigInt).catch(() => null)]);
    return ok && head !== null ? { url, head } : null;
  }))).filter(Boolean);
  if (!heads.length) { health = { at: Date.now(), healthy: [], head: 0n }; return []; }
  const best = heads.reduce((m, n) => (n.head > m ? n.head : m), 0n);
  const near = heads.filter((n) => n.head + MAX_LAG >= best);
  // The settled block must be the same on all of them: the majority decides, a node on another branch drops out.
  const height = `0x${(best > MAX_LAG + SETTLED ? best - MAX_LAG - SETTLED : 0n).toString(16)}`;
  const hashes = await Promise.all(near.map((n) => call(n.url, 'eth_getBlockByNumber', [height, false], CHECK_TIMEOUT_MS).then((b) => String(b?.hash).toLowerCase()).catch(() => null)));
  const votes = new Map();
  hashes.forEach((h) => { if (h) votes.set(h, (votes.get(h) ?? 0) + 1); });
  const [winner, count] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  // A tie has no majority: then nobody is dropped for the settled block, only for chain, genesis and lag.
  const tie = [...votes.values()].filter((v) => v === count).length > 1;
  const healthy = near.filter((n, i) => hashes[i] && (tie || hashes[i] === winner)).map((n) => n.url);
  health = { at: Date.now(), healthy, head: best };
  return healthy;
}

/**
 * Whether to skip the primary server until the next check: it answers with a block more than MAX_LAG behind the best head of
 * the healthy community nodes, or it does not answer. On 8 December 2026 the server's node lost its peers and answered for half
 * an hour with an old block; on 9 December it did not answer for hours, and every request waited ORIGIN_TIMEOUT_MS for it
 * before a community node answered, too long for wallets. Checked once per HEALTH_TTL_MS. Without healthy community nodes
 * there is nothing to compare with or to fall back on, and the server keeps being asked.
 * The server is asked at the same time as the community nodes are checked, not after them. A Worker that has checked before
 * answers with what it knew and checks again in the background (waitUntil), so no request waits for a server that hangs; only
 * a fresh Worker, which knows nothing yet, waits for its first check.
 */
async function primaryBehind(primary, skip, ctx) {
  if (Date.now() - primaryCheck.at < HEALTH_TTL_MS) return primaryCheck.behind;
  const known = primaryCheck.at > 0;
  primaryCheck = { at: Date.now(), behind: primaryCheck.behind };   // concurrent requests do not repeat the check
  const check = (async () => {
    const [healthy, head] = await Promise.all([
      healthyNodes(primary, skip),
      call(primary, 'eth_blockNumber', [], CHECK_TIMEOUT_MS).then(BigInt).catch(() => null),
    ]);
    const behind = healthy.length > 0 && (head === null || head + MAX_LAG < health.head);
    primaryCheck = { at: Date.now(), behind };
    return behind;
  })();
  if (known && ctx?.waitUntil) {
    ctx.waitUntil(check.catch(() => {}));
    return primaryCheck.behind;
  }
  return check;
}

/** The primary server failed a request: the next requests skip it until the next check, while a community node can serve. */
function primaryFailed() {
  if (health.healthy.length) primaryCheck = { at: Date.now(), behind: true };
}

async function fromCommunity(primary, skip, body) {
  const healthy = (await healthyNodes(primary, skip)).slice().sort(() => Math.random() - 0.5);
  for (const url of healthy.slice(0, MAX_TRIES)) {
    try {
      return new Response(await post(url, body, NODE_TIMEOUT_MS), { headers: { ...json, 'X-Quinvium-Node': hostOf(url) } });
    } catch {
      health.healthy = health.healthy.filter((u) => u !== url);   // skipped until the next check
    }
  }
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'no community node answered' } }), { status: 502, headers: json });
}

export default {
  async fetch(request, env = {}, ctx) {
    const self = new URL(request.url).hostname;
    const primary = primaryOf(env, self);
    const skip = new Set([self, 'rpc.quinvium.com', 'rpc-backup.quinvium.com', primary && hostOf(primary)].filter(Boolean));
    const path = new URL(request.url).pathname;
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const usePrimary = primary && !(await primaryBehind(primary, skip, ctx));
    if (request.method !== 'POST') {
      if (usePrimary) {
        // /health and other plain pages: the primary server while it answers.
        try {
          const r = await fetch(new URL(path, primary).href, { signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS) });
          if (r.status < 500) return new Response(r.body, { status: r.status, headers: { 'Content-Type': r.headers.get('content-type') ?? 'text/plain', ...cors } });
          primaryFailed();
        } catch { primaryFailed(); /* down: answer from the community below */ }
      }
      if (path !== '/health' && path !== '/') return new Response('not found', { status: 404, headers: cors });
      const healthy = await healthyNodes(primary, skip);
      return new Response(JSON.stringify({ ok: healthy.length > 0, nodes: healthy.map(hostOf), head: Number(health.head) }), { status: healthy.length ? 200 : 503, headers: json });
    }
    const body = await request.text();
    if (body.length > MAX_BODY) return new Response('request too large', { status: 413, headers: cors });
    if (usePrimary) {
      try {
        const r = await fetch(primary, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS) });
        // The server's own answers, including its rate limit (429), pass on; only a dead or broken server is skipped.
        if (r.status < 500) return new Response(r.body, { status: r.status, headers: { ...json, 'X-Quinvium-Node': hostOf(primary) } });
        primaryFailed();
      } catch { primaryFailed(); /* the server does not answer */ }
    }
    return fromCommunity(primary, skip, body);
  },
};

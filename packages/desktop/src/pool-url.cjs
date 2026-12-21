// A pool's server address is set by the pool operator on chain and becomes an argument of the miner process.
// Only a plain address is accepted: http or https, a host of letters, digits, dots and dashes (or a bracketed IPv6
// address), an optional port and an optional path of letters, digits and / . - _ ~; no query, fragment, spaces or
// credentials, at most 128 characters. The same rule is in the Explorer (safePoolUrl in app.js) and the app window.
// An address without a scheme, such as 203.0.113.7:8545 (as NOMP and YIIMP operators usually give it), means http://
// and is returned with it (tester report of 18 December 2026: a bare IP and port was refused as "unusual characters").

const POOL_URL = /^https?:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]*:[0-9a-f:.]*\])(?::(\d{1,5}))?(?:\/[a-z0-9/._~-]*)?$/i;

/** @returns {string | null} the address (with http:// when it had no scheme) when it is a plain pool address, otherwise null */
function safePoolUrl(url) {
  if (typeof url !== 'string' || url.length > 128) return null;
  const full = url.includes('://') ? url : `http://${url}`;
  const m = POOL_URL.exec(full);
  if (!m || (m[1] !== undefined && Number(m[1]) > 65535)) return null;
  return full;
}

/**
 * The pool's server address as the operator keeps it on chain (setUrl). When the operator moves the server, the app
 * follows without a new release. The miner still checks every job: the work must pay into the pool and carry the
 * miner's own address, so a moved server cannot take the work.
 * @param {{ address: string, url: string } | null} saved the pool in the settings
 * @param {{ address?: string, url?: string } | undefined} found the pool as the chain shows it (aether_pools)
 * @returns {string | null} the new address, or null when nothing should change
 */
function chainPoolUrl(saved, found) {
  if (!saved || !found || String(found.address ?? '').toLowerCase() !== String(saved.address ?? '').toLowerCase()) return null;
  const url = safePoolUrl(String(found.url ?? '').replace(/\/$/, ''));
  return url && url !== saved.url ? url : null;
}

const PROBE = '0x0000000000000000000000000000000000000001';     // a placeholder miner; the probe sends no real address

/**
 * The pool contract the pool's server hands out work for (the last field of aether_poolWork), or null when the server
 * does not give out work like the Quinvium miner asks for it. A server that only speaks Stratum, or answers every call
 * with the same text, gives null.
 * @param {string} url the pool's server address
 * @param {typeof fetch} fetchFn
 * @returns {Promise<string | null>} the pool address in lower case
 */
async function servedPool(url, fetchFn = fetch, timeoutMs = 4000) {
  const target = safePoolUrl(String(url ?? '').replace(/\/$/, ''));
  if (!target) return null;
  try {
    const r = await fetchFn(target, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'aether_poolWork', params: [PROBE, 'check'] }), signal: AbortSignal.timeout(timeoutMs) });
    const work = (await r.json())?.result;
    // header hash, seed hash, target, block number, seal fields, pool address
    if (!Array.isArray(work) || work.length < 5 || !/^0x[0-9a-f]{64}$/i.test(String(work[0]))) return null;
    const pool = String(work.at(-1));
    return /^0x[0-9a-f]{40}$/i.test(pool) ? pool.toLowerCase() : null;
  } catch { return null; }
}

/**
 * Whether the app can mine through the pool's server: it must give out work like the Quinvium miner asks for it
 * (aether_poolWork) and name this pool as the one the work pays into, because the app's miner would fall back to solo
 * anywhere else.
 * @param {string} url the pool's server address from the chain
 * @param {string} pool the pool contract address
 * @param {typeof fetch} fetchFn
 * @returns {Promise<boolean>}
 */
async function poolWorks(url, pool, fetchFn = fetch, timeoutMs = 4000) {
  if (!/^0x[0-9a-f]{40}$/i.test(String(pool ?? ''))) return false;
  return (await servedPool(url, fetchFn, timeoutMs)) === pool.toLowerCase();
}

/**
 * Pools that moved to a new contract with the same server, per network: old address -> new address, in lower case.
 * A pool contract cannot be upgraded, so an operator who moves to a newer pool version creates a new pool and points
 * the server at it; the app's miner checks that every job pays into the saved pool and would mine solo from then on.
 * Quinvium Pool moved from version 2 to version 3 on 20 December 2026 (same server, operator and relayer).
 */
const POOL_SUCCESSORS = {
  mainnet: { '0xd7b63bce0e77e0e53d7309e7e64ca4346e0df5c8': '0x54816dabdb710c3dcf55d635e392526b47c64bc6' },
};

/**
 * The pool to switch to when the saved pool's server now gives out work for its listed successor, otherwise null.
 * The switch needs both: the successor is written in this file and the server itself names it, so neither a server
 * nor this list alone can move a miner to another contract.
 * @param {string} network the running network
 * @param {{ address: string } | null} saved the pool in the settings
 * @param {string | null} served the pool the server gives out work for (servedPool)
 * @param {Record<string, Record<string, string>>} [successors]
 * @returns {string | null} the new pool address in lower case
 */
function poolSuccessor(network, saved, served, successors = POOL_SUCCESSORS) {
  const next = successors[network]?.[String(saved?.address ?? '').toLowerCase()];
  return next && served && next === String(served).toLowerCase() ? next : null;
}

module.exports = { POOL_URL, safePoolUrl, chainPoolUrl, poolWorks, servedPool, POOL_SUCCESSORS, poolSuccessor };

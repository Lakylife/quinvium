// A pool's server address is set by the pool operator on chain and becomes an argument of the miner process.
// Only a plain address is accepted: http or https, a host of letters, digits, dots and dashes (or a bracketed IPv6
// address), an optional port and an optional path of letters, digits and / . - _ ~; no query, fragment, spaces or
// credentials, at most 128 characters. The same rule is in the Explorer (safePoolUrl in app.js) and the app window.

const POOL_URL = /^https?:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]*:[0-9a-f:.]*\])(?::(\d{1,5}))?(?:\/[a-z0-9/._~-]*)?$/i;

/** @returns {string | null} the address when it is a plain pool address, otherwise null */
function safePoolUrl(url) {
  if (typeof url !== 'string' || url.length > 128) return null;
  const m = POOL_URL.exec(url);
  if (!m || (m[1] !== undefined && Number(m[1]) > 65535)) return null;
  return url;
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

module.exports = { POOL_URL, safePoolUrl, chainPoolUrl };

// The browser's connection choice ("VPN"): directly, through Tor, or through a proxy of the user's VPN provider.
// It applies to websites in normal and private windows and to the wallet; Tor windows always go through Tor.
// When Tor is chosen but not connected yet, requests go to a closed port and fail: the browser never falls back to a
// direct connection on its own.
'use strict';

const MODES = ['direct', 'tor', 'custom'];
const TYPES = ['socks5', 'http', 'https'];
const CLOSED = 'socks5://127.0.0.1:9';   // nothing listens there: every request fails until Tor is ready

function validHost(host) {
  const h = String(host ?? '').trim().toLowerCase();
  if (!h || h.length > 253) return null;
  if (/^\[[0-9a-f:.]+\]$/.test(h)) return h;                                   // [IPv6]
  if (/^[0-9a-f]*:[0-9a-f:.]+$/.test(h)) return `[${h}]`;                       // IPv6 typed without brackets
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return h.split('.').every((p) => Number(p) <= 255) ? h : null;
  return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/.test(h) ? h : null;
}

/**
 * Checks what the settings page sends.
 * @returns {{mode: string, type: string, host: string, port: number, user: string}}
 * @throws {Error} with code 'mode' | 'type' | 'host' | 'port' | 'user'
 */
function normalizeProxy(input = {}) {
  const bad = (code) => Object.assign(new Error(`Invalid proxy ${code}`), { code });
  const mode = String(input.mode ?? 'direct');
  if (!MODES.includes(mode)) throw bad('mode');
  const type = String(input.type ?? 'socks5');
  if (!TYPES.includes(type)) throw bad('type');
  const user = String(input.user ?? '').trim();
  if (user.length > 200 || /[\s:@]/.test(user)) throw bad('user');
  if (mode !== 'custom') {
    // The other fields stay as typed, for switching back later.
    return { mode, type, host: validHost(input.host) ?? '', port: Number(input.port) || 0, user };
  }
  const host = validHost(input.host);
  if (!host) throw bad('host');
  const port = Number(input.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw bad('port');
  return { mode, type, host, port, user: type === 'socks5' ? '' : user };
}

/**
 * The Electron proxy configuration of a session.
 * @param {{mode: string, type?: string, host?: string, port?: number}} proxy
 * @param {number|null} torPort the SOCKS port of Tor when it is connected
 * @param {{torWindow?: boolean}} options a Tor window also sends this computer's own addresses through Tor (and so
 *   cannot reach them), as Tor Browser does
 */
function proxyConfig(proxy, torPort, { torWindow = false } = {}) {
  const mode = torWindow ? 'tor' : proxy.mode;
  if (mode === 'tor') {
    return {
      mode: 'fixed_servers',
      proxyRules: torPort ? `socks5://127.0.0.1:${torPort}` : CLOSED,
      proxyBypassRules: torWindow ? '<-loopback>' : '',
    };
  }
  if (mode === 'custom') {
    // A damaged setting without a server fails closed, as Tor does.
    if (!proxy.host || !proxy.port || !TYPES.includes(proxy.type)) return { mode: 'fixed_servers', proxyRules: CLOSED, proxyBypassRules: '' };
    return { mode: 'fixed_servers', proxyRules: `${proxy.type}://${proxy.host}:${proxy.port}`, proxyBypassRules: '<local>' };
  }
  return { mode: 'direct' };
}

module.exports = { normalizeProxy, proxyConfig, validHost, MODES, TYPES, CLOSED };

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeProxy, proxyConfig, validHost, CLOSED } = require('../src/proxy.cjs');

const code = (fn, expected) => assert.throws(fn, (e) => e.code === expected);

test('proxy server names and addresses', () => {
  assert.equal(validHost('vpn.example.com'), 'vpn.example.com');
  assert.equal(validHost(' VPN.Example.COM '), 'vpn.example.com');
  assert.equal(validHost('localhost'), 'localhost');
  assert.equal(validHost('10.8.0.1'), '10.8.0.1');
  assert.equal(validHost('256.8.0.1'), null);
  assert.equal(validHost('::1'), '[::1]');
  assert.equal(validHost('2001:db8::1'), '[2001:db8::1]');
  assert.equal(validHost('[2001:db8::1]'), '[2001:db8::1]');
  for (const bad of ['', '  ', 'two words', 'a_b.example', '-a.example', 'a-.example', 'a..example', 'http://vpn.example', 'vpn.example:1080', 'vpn.example/path', 'exаmple.com', null, undefined, 'a'.repeat(254)]) {
    assert.equal(validHost(bad), null, String(bad));
  }
});

test('the settings page: what is checked and what is kept for later', () => {
  assert.deepEqual(normalizeProxy(), { mode: 'direct', type: 'socks5', host: '', port: 0, user: '' });
  assert.deepEqual(normalizeProxy({ mode: 'tor' }), { mode: 'tor', type: 'socks5', host: '', port: 0, user: '' });
  // Switched to Tor or direct, the proxy fields stay as typed (checked), for switching back.
  assert.deepEqual(normalizeProxy({ mode: 'direct', type: 'http', host: 'VPN.example', port: '8080', user: 'me' }), { mode: 'direct', type: 'http', host: 'vpn.example', port: 8080, user: 'me' });
  assert.deepEqual(normalizeProxy({ mode: 'tor', host: 'not valid!', port: 'x' }), { mode: 'tor', type: 'socks5', host: '', port: 0, user: '' });

  assert.deepEqual(normalizeProxy({ mode: 'custom', type: 'socks5', host: '10.8.0.1', port: 1080 }), { mode: 'custom', type: 'socks5', host: '10.8.0.1', port: 1080, user: '' });
  assert.deepEqual(normalizeProxy({ mode: 'custom', type: 'https', host: 'nl.vpn.example', port: '443', user: ' me ' }), { mode: 'custom', type: 'https', host: 'nl.vpn.example', port: 443, user: 'me' });
  // Chromium cannot sign in to a SOCKS5 proxy, so a name is not kept for one.
  assert.equal(normalizeProxy({ mode: 'custom', type: 'socks5', host: 'vpn.example', port: 1080, user: 'me' }).user, '');

  code(() => normalizeProxy({ mode: 'vpn' }), 'mode');
  code(() => normalizeProxy({ mode: 'custom', type: 'socks4', host: 'vpn.example', port: 1080 }), 'type');
  code(() => normalizeProxy({ mode: 'direct', type: 'ftp' }), 'type');
  code(() => normalizeProxy({ mode: 'custom', type: 'http', host: '', port: 8080 }), 'host');
  code(() => normalizeProxy({ mode: 'custom', type: 'http', host: 'vpn example', port: 8080 }), 'host');
  for (const port of [0, -1, 65536, 1.5, '', 'abc', null]) code(() => normalizeProxy({ mode: 'custom', type: 'http', host: 'vpn.example', port }), 'port');
  for (const user of ['a b', 'a:b', 'a@b', 'x'.repeat(201)]) code(() => normalizeProxy({ mode: 'custom', type: 'http', host: 'vpn.example', port: 1, user }), 'user');
});

test('the session\'s proxy: direct, Tor (closed until it is connected), a VPN provider\'s proxy', () => {
  assert.deepEqual(proxyConfig({ mode: 'direct' }, 9150), { mode: 'direct' });
  assert.deepEqual(proxyConfig({ mode: 'tor' }, 39001), { mode: 'fixed_servers', proxyRules: 'socks5://127.0.0.1:39001', proxyBypassRules: '' });
  assert.deepEqual(proxyConfig({ mode: 'tor' }, null), { mode: 'fixed_servers', proxyRules: CLOSED, proxyBypassRules: '' }, 'never a direct connection');
  assert.deepEqual(
    proxyConfig({ mode: 'custom', type: 'socks5', host: '10.8.0.1', port: 1080 }, 39001),
    { mode: 'fixed_servers', proxyRules: 'socks5://10.8.0.1:1080', proxyBypassRules: '<local>' },
  );
  assert.equal(proxyConfig({ mode: 'custom', type: 'https', host: '[2001:db8::1]', port: 443 }, null).proxyRules, 'https://[2001:db8::1]:443');
  for (const damaged of [{ mode: 'custom', type: 'http', host: '', port: 8080 }, { mode: 'custom', type: 'http', host: 'vpn.example', port: 0 }, { mode: 'custom', type: 'gopher', host: 'vpn.example', port: 70 }]) {
    assert.deepEqual(proxyConfig(damaged, 39001), { mode: 'fixed_servers', proxyRules: CLOSED, proxyBypassRules: '' }, JSON.stringify(damaged));
  }
  assert.equal(proxyConfig({ mode: 'nonsense' }, 1).mode, 'direct');
});

test('Tor windows always go through Tor, also to this computer\'s own addresses', () => {
  for (const proxy of [{ mode: 'direct' }, { mode: 'custom', type: 'http', host: 'vpn.example', port: 8080 }, { mode: 'tor' }]) {
    assert.deepEqual(proxyConfig(proxy, 39001, { torWindow: true }), { mode: 'fixed_servers', proxyRules: 'socks5://127.0.0.1:39001', proxyBypassRules: '<-loopback>' });
    assert.deepEqual(proxyConfig(proxy, null, { torWindow: true }), { mode: 'fixed_servers', proxyRules: CLOSED, proxyBypassRules: '<-loopback>' });
  }
  assert.equal(CLOSED, 'socks5://127.0.0.1:9');
});

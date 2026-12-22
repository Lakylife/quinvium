// The P2P market is off on the public Explorer's addresses and on in the app and on people's own nodes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../public/config.js', import.meta.url), 'utf8');
const configOn = (hostname) => {
  const window = {};
  new Function('window', 'location', source)(window, { hostname });
  return window.AETHER_CONFIG;
};

test('the P2P market runs only outside the public Explorer', () => {
  for (const host of ['explorer.quinvium.com', 'quinscan.org', 'www.quinscan.org', 'rpc.quinvium.com']) assert.equal(configOn(host).p2pMarket, false, host);
  for (const host of ['127.0.0.1', 'localhost', '', '192.168.1.20', 'node.example.org', 'notquinscan.org']) assert.equal(configOn(host).p2pMarket, true, host);
});

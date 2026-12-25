// Exercise the wallet's actual methods with fresh, offline-only accounts. No browser profile or external RPC.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { ethers } = require('ethers');
const source = readFileSync(join(__dirname, '..', 'background.js'), 'utf8');

function area() {
  const values = {};
  return {
    values,
    setAccessLevel({ accessLevel }) { this.access = accessLevel; },
    async get(keys) { return Object.fromEntries([keys].flat().map(k => [k, values[k]])); },
    async set(entries) { Object.assign(values, structuredClone(entries)); },
    async remove(keys) { for (const k of keys) delete values[k]; },
  };
}

function wallet() {
  class ServiceWorkerGlobalScope {}
  const self = Object.assign(new ServiceWorkerGlobalScope(), { ethers });
  const storage = { session: area(), local: area() };
  const nop = new Proxy(() => {}, { get: (_, k) => k === 'then' ? undefined : nop, apply: () => nop });
  const chrome = new Proxy({ storage }, { get: (t, key) => t[key] ?? nop });
  let calls = 0;
  const ctx = vm.createContext({ self, globalThis: self, ServiceWorkerGlobalScope, chrome, importScripts() {},
    TextDecoder, TextEncoder, URL, crypto, btoa, atob, console, AbortSignal, setTimeout, clearTimeout, AetherText: nop,
    fetch() { calls++; throw Error('offline'); } });
  vm.runInContext(source + '\nself.walletCommands = commands;', ctx);
  return { ...storage, api: self.walletCommands, calls: () => calls };
}

test('wallet creation, lock and recovery stay local, including imported keys', async () => {
  for (const imported of [false, true]) {
    const { api, local, session, calls } = wallet();
    const account = ethers.Wallet.createRandom();
    const password = crypto.randomUUID();
    const secret = imported ? account.privateKey : account.mnemonic.phrase;
    if (imported) await api.createFromKey({ key: secret, password });
    else await api.create({ phrase: secret, password });
    assert.equal(local.access, 'TRUSTED_CONTEXTS');
    assert.equal(session.access, 'TRUSTED_CONTEXTS');
    assert.equal(await api.autoLock(), 15);
    assert.ok(local.values.vault?.data);
    assert.ok(!JSON.stringify(local.values).includes(secret));
    assert.ok(!JSON.stringify(local.values).includes(password));
    const address = await api.address();
    assert.equal(address, account.address);
    await api.setAutoLock({ minutes: 30 });
    await api.lock();
    for (const k of ['open', 'keys', 'derived', 'mnemonic', 'lockAt']) assert.ok(!(k in session.values));
    assert.equal(local.values.resume, undefined);
    await assert.rejects(api.unlock({ password: crypto.randomUUID() }), /Wrong password/);
    assert.ok(!session.values.open);
    await api.unlock({ password });
    assert.equal(await api.address(), address);
    assert.equal(await api.autoLock(), 30);
    session.values.lockAt = Date.now() - 1;
    await api.touch();
    assert.equal(session.values.open, undefined);
    assert.equal(calls(), 0);
  }
});

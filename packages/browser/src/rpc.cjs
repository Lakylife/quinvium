// JSON-RPC for the browser's own pages, made in the main process. The user's own node (the Quinvium app on this
// computer) comes first, the network's public nodes after it. A node is used only after it shows the right chain
// and, for the local node, only once it has caught up: a node still syncing would show old blocks.
'use strict';

const LOCAL = 'http://127.0.0.1:8545';
const PUBLIC = ['https://rpc.quinvium.com', 'https://rpc-backup.quinvium.com'];

const isLocal = (url) => /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);

function createRpc({ endpoints = [LOCAL, ...PUBLIC], chainId = 52401, fetch = globalThis.fetch, timeout = 8000, now = Date.now } = {}) {
  const down = new Map();      // node -> until when it is skipped after a failure
  const checked = new Map();   // node -> when it last showed the right chain

  async function post(url, body, ms) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ms),
    });
    if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
    return res.json();
  }

  async function check(url) {
    if (now() - (checked.get(url) ?? -Infinity) < 60_000) return;
    const out = await post(url, [
      { jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] },
      { jsonrpc: '2.0', id: 2, method: 'eth_syncing', params: [] },
    ], isLocal(url) ? 1500 : timeout);
    const byId = new Map((Array.isArray(out) ? out : []).map((r) => [r?.id, r]));
    if (Number(byId.get(1)?.result) !== chainId) throw new Error(`${url} is not on chain ${chainId}`);
    if (byId.get(2)?.result) throw new Error(`${url} is still syncing`);
    checked.set(url, now());
  }

  /**
   * Several calls in one request to one node. An error answer from a node (a reverted call) is final;
   * a node that does not answer is skipped for a while and the next one is asked.
   * @param {{method: string, params?: unknown[]}[]} calls
   */
  async function batch(calls) {
    let last = null;
    for (const url of endpoints) {
      if ((down.get(url) ?? 0) > now()) continue;
      try {
        await check(url);
        const body = calls.map((c, i) => ({ jsonrpc: '2.0', id: i + 1, method: c.method, params: c.params ?? [] }));
        const out = await post(url, body, timeout);
        if (!Array.isArray(out)) throw new Error(`${url} gave no batch answer`);
        const byId = new Map(out.map((r) => [r?.id, r]));
        const results = body.map((b) => {
          const r = byId.get(b.id);
          if (!r) throw new Error(`${url} left out an answer`);
          if (r.error) throw Object.assign(new Error(r.error.message ?? 'RPC error'), { rpcError: r.error });
          return r.result;
        });
        return { results, node: url, local: isLocal(url) };
      } catch (e) {
        if (e.rpcError) throw e;
        last = e;
        checked.delete(url);
        down.set(url, now() + (isLocal(url) ? 60_000 : 20_000));
      }
    }
    throw last ?? new Error('No Quinvium node answers');
  }

  return {
    endpoints,
    batch,
    async call(method, params = []) { return (await batch([{ method, params }])).results[0]; },
  };
}

module.exports = { createRpc, LOCAL, PUBLIC, isLocal };

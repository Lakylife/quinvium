// A tiny fake of Quinvium nodes for tests: each node answers JSON-RPC from a table, can be down, on another chain,
// on another branch, or behind.
export const GENESIS = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';

export function fakeNetwork(nodes, { lists = {} } = {}) {
  const calls = [];
  async function fetchFn(url, init = {}) {
    if (!init.body) {
      // nodes.json and other plain GETs
      if (!(url in lists)) throw new TypeError('Network request failed');
      return { status: 200, json: async () => lists[url] };
    }
    const req = JSON.parse(init.body);
    calls.push({ url, method: req.method, params: req.params });
    const n = nodes[url];
    if (!n || n.down) throw new TypeError('Network request failed');
    if (n.status) return { status: n.status, json: async () => ({}) };
    const reply = (result) => ({ status: 200, json: async () => ({ jsonrpc: '2.0', id: req.id, result }) });
    const fail = (message, code = -32000) => ({ status: 200, json: async () => ({ jsonrpc: '2.0', id: req.id, error: { code, message } }) });
    if (n.handle) {
      const out = await n.handle(req.method, req.params);
      if (out !== undefined) return out instanceof Error ? fail(out.message) : reply(out);
    }
    switch (req.method) {
      case 'eth_chainId': return reply(`0x${(n.chainId ?? 52401).toString(16)}`);
      case 'eth_blockNumber': return reply(`0x${(n.height ?? 1000).toString(16)}`);
      case 'eth_getBlockByNumber': {
        const number = Number(BigInt(req.params[0]));
        if (number === 0) return reply({ number: '0x0', hash: n.genesis ?? GENESIS });
        return reply({ number: req.params[0], hash: `0x${(n.branch ?? 'aa').repeat(32).slice(0, 64)}` });
      }
      case 'quinvium_publicNodes': return reply(n.publicNodes ?? []);
      case 'web3_clientVersion': return n.version ? reply(`quintium-node/${n.version}`) : fail('the method web3_clientVersion does not exist/is not available', -32601);
      default: return fail(`the method ${req.method} does not exist/is not available`, -32601);
    }
  }
  return { fetch: fetchFn, calls };
}

export function memoryStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: async (k, d) => (data.has(k) ? structuredClone(data.get(k)) : d),
    set: async (k, v) => { data.set(k, structuredClone(v)); },
  };
}

/** Deterministic "random" bytes for tests. */
export function seededBytes(seed = 1) {
  let s = seed >>> 0;
  return (n) => {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      out[i] = s >>> 24;
    }
    return out;
  };
}

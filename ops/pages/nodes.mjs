// Writes nodes.json for a site on GitHub Pages: the community RPC nodes (the app's "Share node publicly") that serve the
// network's data. The website and the Explorer read it, so even a first visit during an outage of our own servers knows
// where else to read the chain, and the Chrome wallet offers every node in it. Nodes that their operators listed in
// networks/rpc-nodes.json (a pull request or the "List my RPC node" form) are checked together with them. Pages keep no state between deploys, so the previous list is read back from the live site
// and every node in it is asked again; the network's own node is only one of the sources.
// Every listed node must answer with the expected chain ID and genesis block, be near the best head and agree with the
// majority on a settled block. Visitors check chain ID and genesis again before use.
// The script never fails the deploy: without any answer it keeps the previous list.
// The file also names the newest release (packages/website/src/downloads.json). Clients prefer the node with the newest
// release and count a node's version (web3_clientVersion) only up to this one, so a node cannot win by claiming a version
// that does not exist. The list puts nodes with the newest release first.
//
// Usage: node ops/pages/nodes.mjs --chain 52401 --genesis 0x… --rpc https://rpc.quinvium.com --previous https://quinvium.com/nodes.json --out _site/nodes.json
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({ options: { chain: { type: 'string' }, genesis: { type: 'string' }, listed: { type: 'string' }, rpc: { type: 'string', multiple: true }, previous: { type: 'string', multiple: true }, out: { type: 'string' } } });
const chainId = Number(o.chain);
const genesis = String(o.genesis ?? '').toLowerCase();
const NODE_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const MAX = 64;
const clean = (list) => (Array.isArray(list) ? list : []).map((n) => String(n?.url ?? n ?? '').toLowerCase()).filter((u) => NODE_URL.test(u));
const versionOf = (client) => { const m = /(\d{1,4})\.(\d{1,4})\.(\d{1,4})/.exec(String(client ?? '')); return m ? `${+m[1]}.${+m[2]}.${+m[3]}` : null; };
const compareVersions = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const release = (() => {
  try { return versionOf(JSON.parse(readFileSync(new URL('../../packages/website/src/downloads.json', import.meta.url), 'utf8')).version); } catch { return null; }
})();

async function post(url, method, params = []) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000) });
  const d = await r.json();
  if (d.error) throw new Error(d.error.message);
  return d.result;
}

async function onChain(url) {
  try {
    const [id, block] = await Promise.all([post(url, 'eth_chainId'), post(url, 'eth_getBlockByNumber', ['0x0', false])]);
    return Number(BigInt(id)) === chainId && String(block?.hash).toLowerCase() === genesis;
  } catch { return false; }
}

const previous = [];
for (const url of o.previous ?? []) {
  try { previous.push(...clean((await (await fetch(url, { signal: AbortSignal.timeout(8000) })).json())?.[chainId])); } catch { /* first deploy or site down */ }
}
// Sources of the list: the network's own nodes and every node already known; each one knows the nodes verified by the network.
const sources = [...new Set([...(o.rpc ?? []), ...previous])];
const listed = (() => {
  try { return clean(JSON.parse(readFileSync(o.listed ?? new URL('../../networks/rpc-nodes.json', import.meta.url), 'utf8'))[chainId]); } catch (e) { console.warn(`networks/rpc-nodes.json: ${e.message}`); return []; }
})();
const found = new Set([...listed, ...previous]);
for (const url of sources) {
  try { for (const u of clean(await post(url, 'quinvium_publicNodes'))) found.add(u); } catch { /* not answering */ }
}
// Every node is checked the same way the network's RPC gateway checks it: mainnet chain ID and genesis, a head at most
// MAX_LAG blocks behind the best one, and the same settled block as the majority. A node on another branch, a lagging one
// or one that lies about the chain is left out, so clients that pick from this list get only healthy nodes.
const MAX_LAG = 20n;
const SETTLED = 6n;
const heads = (await Promise.all([...found].slice(0, 96).map(async (url) => {
  if (!(await onChain(url))) return null;
  try {
    const [head, client] = await Promise.all([post(url, 'eth_blockNumber'), post(url, 'web3_clientVersion').catch(() => null)]);
    const version = versionOf(client);
    // A version above the newest release does not exist yet: it counts as unknown.
    return { url, head: BigInt(head), version: version && release && compareVersions(version, release) <= 0 ? version : null };
  } catch { return null; }
}))).filter(Boolean);
const best = heads.reduce((m, n) => (n.head > m ? n.head : m), 0n);
const near = heads.filter((n) => n.head + MAX_LAG >= best);
const height = `0x${(best > MAX_LAG + SETTLED ? best - MAX_LAG - SETTLED : 0n).toString(16)}`;
const hashes = await Promise.all(near.map((n) => post(n.url, 'eth_getBlockByNumber', [height, false]).then((b) => String(b?.hash).toLowerCase()).catch(() => null)));
const votes = new Map();
hashes.forEach((h) => { if (h) votes.set(h, (votes.get(h) ?? 0) + 1); });
const [winner, count] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
const tie = [...votes.values()].filter((v) => v === count).length > 1;   // no majority: nobody is dropped for the settled block
// The newest release first, then the highest block.
const newer = (a, b) => (a.version && b.version ? compareVersions(b.version, a.version) : (b.version ? 1 : 0) - (a.version ? 1 : 0));
const nodes = near.filter((n, i) => hashes[i] && (tie || hashes[i] === winner)).sort((a, b) => newer(a, b) || (b.head > a.head ? 1 : b.head < a.head ? -1 : 0)).map((n) => n.url).slice(0, MAX);
// A node that does not answer right now may be back soon; while nothing answers, the previous list stays.
const list = nodes.length ? nodes : [...new Set(previous)].slice(0, MAX);
writeFileSync(o.out, `${JSON.stringify({ [chainId]: list, ...(release ? { release } : {}), updated: new Date().toISOString() }, null, 1)}\n`);
console.log(`nodes.json: ${list.length} node(s) for chain ${chainId}${nodes.length ? '' : ' (kept from the previous deploy)'}${release ? `, newest release ${release}` : ''}`);

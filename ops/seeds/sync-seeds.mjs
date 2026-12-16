// Keeps the DNS seed (seeds.quinvium.com, testnet-seeds.quinvium.com) in step with the network, with nobody adding records
// by hand. A GitHub Action (.github/workflows/seeds.yml) runs it every 30 minutes:
//   1. A temporary node (memory only, nothing stored) joins the network through the built-in seeds, asks every peer for the
//      nodes it knows (peer exchange) and dials them all.
//   2. A node counts as a seed only when this crawler itself reached it from outside on the network's P2P port and the
//      handshake succeeded: the same chain, a signed node identity. Nodes behind a router without an open port are never
//      listed; their address is not reachable anyway.
//   3. The A records of the seed name are set to exactly those addresses: new nodes are added, nodes that are gone are
//      removed. A node must be missing in two runs in a row before its record goes, so a short restart does not drop it,
//      and when the crawl finds nothing at all (a network problem on the runner) nothing is removed.
// Cloudflare API token: permission Zone → DNS → Edit for quinvium.com only, as the secret CLOUDFLARE_DNS_TOKEN; the zone ID
// as CLOUDFLARE_ZONE_ID. Without them (or without --apply) the script only prints what it found and what it would change.
//
// Usage: node ops/seeds/sync-seeds.mjs --network mainnet --name seeds.quinvium.com [--seconds 240] [--max 24] [--apply]
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isIP } from 'node:net';
import { NETWORKS } from '../../packages/node/src/params.js';
import { Chain } from '../../packages/node/src/core/chain.js';
import { Mempool } from '../../packages/node/src/core/mempool.js';
import { Network } from '../../packages/node/src/p2p/network.js';
import { NodeIdentity } from '../../packages/node/src/p2p/identity.js';
import { isPublicIPv4 } from '../../packages/node/src/p2p/upnp.js';
import { loadAlloc } from '../../packages/node/src/node.js';

const API = 'https://api.cloudflare.com/client/v4';
const MISSING_MARK = 'quinvium-seed missing-since=';   // kept in the record's comment: the run that first missed the node

/** Joins the network for a while and returns the public IPv4 addresses it reached itself on the P2P port. */
export async function crawl(network, seconds, log = console.log) {
  const chain = await Chain.open({ network, dataDir: ':memory:', alloc: loadAlloc() });
  const net = new Network({
    chain, mempool: new Mempool(chain), port: 0, host: '127.0.0.1', seeds: network.seeds, maxOutbound: 64, maxInbound: 0,
    identity: NodeIdentity.load(null), requireIdentity: network.name === 'mainnet', agent: 'quinvium-seed-crawler',
  });
  const reached = new Set();
  const note = () => {
    for (const p of net.peers) {
      if (!p.inbound && p.ready && p.listenPort === network.ports.p2p && isIP(p.address) === 4 && isPublicIPv4(p.address)) reached.add(p.address);
    }
  };
  await net.start();
  const timer = setInterval(note, 2000);
  await new Promise((r) => { setTimeout(r, seconds * 1000); });
  clearInterval(timer);
  note();
  await net.stop?.();
  await chain.close?.();
  log(`${network.name}: reached ${reached.size} public node(s) on port ${network.ports.p2p}`);
  return [...reached].sort();
}

async function cf(token, path, init = {}) {
  const r = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(`Cloudflare ${init.method ?? 'GET'} ${path.split('?')[0]}: ${r.status} ${JSON.stringify(j.errors ?? [])}`);
  return j.result;
}

/**
 * What to change, given the records now and the addresses found. Pure, so it is tested without the API.
 * @returns {{ add: string[], remove: object[], mark: object[], unmark: object[] }}
 */
export function plan(all, found, { now = new Date().toISOString(), max = 24 } = {}) {
  // Only records this script made are changed; a record added by hand stays as it is.
  const records = all.filter((r) => String(r.comment ?? '').startsWith('quinvium-seed'));
  const have = new Map(all.map((r) => [r.content, r]));
  const out = { add: [], remove: [], mark: [], unmark: [] };
  if (!found.length) return out;   // nothing reached at all: the runner's problem, not the network's
  for (const ip of found) {
    const r = have.get(ip);
    if (!r) out.add.push(ip);
    else if (records.includes(r) && String(r.comment ?? '').startsWith(MISSING_MARK)) out.unmark.push(r);
  }
  for (const r of records) {
    if (found.includes(r.content)) continue;
    if (String(r.comment ?? '').startsWith(MISSING_MARK)) out.remove.push(r);   // missed twice in a row
    else out.mark.push({ ...r, comment: `${MISSING_MARK}${now}` });
  }
  // A DNS answer must stay small: at most `max` records, the ones already there first.
  const room = Math.max(0, max - (all.length - out.remove.length));
  out.add = out.add.slice(0, room);
  return out;
}

async function apply(token, zone, name, found, log) {
  const records = await cf(token, `/zones/${zone}/dns_records?type=A&name=${encodeURIComponent(name)}&per_page=100`);
  const p = plan(records, found);
  for (const ip of p.add) await cf(token, `/zones/${zone}/dns_records`, { method: 'POST', body: JSON.stringify({ type: 'A', name, content: ip, ttl: 300, proxied: false, comment: 'quinvium-seed' }) });
  for (const r of p.mark) await cf(token, `/zones/${zone}/dns_records/${r.id}`, { method: 'PATCH', body: JSON.stringify({ comment: r.comment }) });
  for (const r of p.unmark) await cf(token, `/zones/${zone}/dns_records/${r.id}`, { method: 'PATCH', body: JSON.stringify({ comment: 'quinvium-seed' }) });
  for (const r of p.remove) await cf(token, `/zones/${zone}/dns_records/${r.id}`, { method: 'DELETE' });
  const line = `${name}: +${p.add.length} added, -${p.remove.length} removed, ${p.mark.length} missing once, ${records.length - p.remove.length + p.add.length} record(s) now`;
  log(line);
  return line;
}

/** One line per network in the run summary, so the last successful DNS update of each network is visible on its own. */
function summary(line) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values: o } = parseArgs({ options: { network: { type: 'string', default: 'mainnet' }, name: { type: 'string' }, seconds: { type: 'string', default: '240' }, apply: { type: 'boolean' } } });
  const network = NETWORKS[o.network];
  if (!network || !o.name) throw new Error('usage: --network mainnet --name seeds.quinvium.com');
  const found = await crawl(network, Number(o.seconds));
  // Addresses are not printed: the log of a public repository is public. Only the count is.
  const token = process.env.CLOUDFLARE_DNS_TOKEN;
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  if (o.apply && token && zone) {
    const line = await apply(token, zone, o.name, found, console.log);
    summary(`${o.network}: DNS updated ${new Date().toISOString()}, ${found.length} node(s) reached; ${line}`);
  } else {
    console.log(`dry run: ${found.length} address(es) would be the A records of ${o.name}`);
    summary(`${o.network}: dry run ${new Date().toISOString()}, ${found.length} node(s) reached, DNS not changed`);
  }
  process.exit(0);   // the crawler's sockets and timers end with the process
}

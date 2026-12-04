// nodes.mjs lists only healthy community nodes: mainnet, near the best head and on the majority's branch, the newest
// release first, and names the newest release.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const G = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';
const release = JSON.parse(readFileSync(new URL('../../packages/website/src/downloads.json', import.meta.url), 'utf8')).version;
const nodes = {
  'good.example.org': { id: '0xccb1', head: 1000, hash: '0xaa', version: '2.0.0' },
  'good2.example.org': { id: '0xccb1', head: 998, hash: '0xaa', version: release },
  'boast.example.org': { id: '0xccb1', head: 999, hash: '0xaa', version: '99.0.0' },
  'fork.example.org': { id: '0xccb1', head: 1001, hash: '0xbb' },
  'slow.example.org': { id: '0xccb1', head: 900, hash: '0xaa' },
  'wrong.example.org': { id: '0x1', head: 1000, hash: '0xaa' },
};
globalThis.fetch = async (url, init = {}) => {
  if (url === 'https://previous.example.org/nodes.json') return new Response(JSON.stringify({ 52401: ['https://good.example.org', 'https://fork.example.org', 'https://slow.example.org', 'https://wrong.example.org', 'https://dead.example.org'] }));
  const host = new URL(url).hostname;
  const n = nodes[host];
  if (!n) throw new Error('down');
  const { method, params } = JSON.parse(init.body);
  const ok = (result) => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }));
  if (method === 'quinvium_publicNodes') return ok([{ url: 'https://good2.example.org' }, { url: 'https://boast.example.org' }]);
  if (method === 'web3_clientVersion') return ok(`quintium-node/${n.version}`);
  if (method === 'eth_chainId') return ok(n.id);
  if (method === 'eth_blockNumber') return ok(`0x${n.head.toString(16)}`);
  if (method === 'eth_getBlockByNumber') return ok({ hash: params[0] === '0x0' ? G : n.hash });
  throw new Error(method);
};
const out = join(mkdtempSync(join(tmpdir(), 'nodes-')), 'nodes.json');
process.argv = [process.argv[0], 'nodes.mjs', '--chain', '52401', '--genesis', G, '--rpc', 'https://rpc.example.org', '--previous', 'https://previous.example.org/nodes.json', '--out', out];
await import('./nodes.mjs');
const written = JSON.parse(readFileSync(out, 'utf8'));
// good2 runs the newest release; boast claims a version that does not exist, so it counts as unknown and comes last.
assert.deepEqual(written[52401], ['https://good2.example.org', 'https://good.example.org', 'https://boast.example.org']);
assert.equal(written.release, release);
console.log('nodes ok');

import assert from 'node:assert/strict';
const G = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';
let originUp = true; let originHead = 1000; let calls = []; let hold = null;
// Community nodes: chain ID, head and the hash they report for any block above genesis.
const nodes = {
  'good.example.org': { id: '0xccb1', head: 1000, hash: '0xaa' },
  'good2.example.org': { id: '0xccb1', head: 998, hash: '0xaa' },
  'fork.example.org': { id: '0xccb1', head: 1001, hash: '0xbb' },
  'slow.example.org': { id: '0xccb1', head: 900, hash: '0xaa' },
  'wrong.example.org': { id: '0x1', head: 1000, hash: '0xaa' },
  'junk.example.org': { id: '0xccb1', head: 'junk', hash: '0xaa' },
};
let listed = ['https://wrong.example.org', 'https://good.example.org'];
let gossip = ['https://good.example.org'];
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  calls.push(url);
  const body = init.body ? JSON.parse(init.body) : null;
  const ok = (result) => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }), { headers: { 'content-type': 'application/json' } });
  const host = new URL(url).hostname;
  if (host === 'rpc.quinvium.com') {
    if (hold) await hold;   // a server that answers only when the test lets it
    if (!originUp) throw new Error('down');
    if (!body) return new Response('ok');
    if (body.method === 'eth_blockNumber') return ok(`0x${originHead.toString(16)}`);
    return body.method === 'quinvium_publicNodes' ? ok(gossip.map((u) => ({ url: u }))) : ok('0x100');
  }
  if (url === 'https://explorer.quinvium.com/nodes.json') return new Response('not found', { status: 404 });
  if (url === 'https://quinvium.com/nodes.json') return new Response(JSON.stringify({ 52401: listed }));
  const n = nodes[host];
  if (!n) throw new Error('unexpected ' + url);
  if (body.method === 'eth_chainId') return ok(n.id);
  if (body.method === 'eth_blockNumber') return ok(`0x${n.head.toString(16)}`);
  if (body.method === 'quinvium_publicNodes') return ok(gossip.map((u) => ({ url: u })));
  if (body.method === 'eth_getBlockByNumber') return ok({ hash: body.params[0] === '0x0' ? G : n.hash });
  return ok(`answer from ${host}`);
};
const { default: w, reset } = await import('./rpc-failover-worker.js');
const req = (host = 'rpc-backup.quinvium.com') => new Request(`https://${host}/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_gasPrice', params: [] }) });

// While the server answers, it serves; when it does not, a verified community node does (wrong chain ID is skipped).
let r = await w.fetch(req()); assert.equal((await r.json()).result, '0x100');
originUp = false;
r = await w.fetch(req()); assert.equal((await r.json()).result, 'answer from good.example.org'); assert.equal(r.headers.get('x-quinvium-node'), 'good.example.org');
assert.ok(!calls.some((u) => new URL(u).hostname === 'rpc-backup.quinvium.com'), 'the Worker never calls itself');
r = await w.fetch(new Request('https://rpc-backup.quinvium.com/health'));
assert.equal(r.status, 200); assert.deepEqual((await r.json()).nodes, ['good.example.org']);
originUp = true; reset();
r = await w.fetch(new Request('https://rpc-backup.quinvium.com/health')); assert.equal(r.status, 200); assert.equal(await r.text(), 'ok');

// The server answers but is stuck on an old block (its node lost its peers): the community serves until it catches up.
reset(); originHead = 900;
r = await w.fetch(req()); assert.equal((await r.json()).result, 'answer from good.example.org');
r = await w.fetch(new Request('https://rpc-backup.quinvium.com/health')); assert.equal((await r.json()).ok, true);
originHead = 995; reset();
r = await w.fetch(req()); assert.equal((await r.json()).result, '0x100', 'a server within MAX_LAG blocks serves again');
// With no healthy community node to compare with, a lagging server still serves rather than nobody.
reset(); originHead = 900; const keep = listed; listed = ['https://wrong.example.org']; const keepGossip = gossip; gossip = [];
r = await w.fetch(req()); assert.equal((await r.json()).result, '0x100');
listed = keep; gossip = keepGossip; originHead = 1000; reset();

// The server does not answer at all (9 December 2026, for hours): after one failed request the next ones skip it until the
// next check instead of each waiting for it; at the check it stays skipped while it is silent and serves again once it answers.
reset(); r = await w.fetch(req()); assert.equal((await r.json()).result, '0x100');
originUp = false;
r = await w.fetch(req()); assert.equal((await r.json()).result, 'answer from good.example.org');
calls = [];
r = await w.fetch(req()); assert.equal((await r.json()).result, 'answer from good.example.org');
r = await w.fetch(new Request('https://rpc-backup.quinvium.com/health')); assert.equal((await r.json()).ok, true);
assert.ok(!calls.some((u) => new URL(u).hostname === 'rpc.quinvium.com'), 'a server that did not answer is skipped until the next check');
reset(); r = await w.fetch(req()); assert.equal((await r.json()).result, 'answer from good.example.org');
originUp = true; reset(); r = await w.fetch(req()); assert.equal((await r.json()).result, '0x100');
// With no healthy community node, a failed request does not make the server skipped: it is the only one left.
reset(); listed = ['https://wrong.example.org']; gossip = []; originUp = false;
r = await w.fetch(req()); assert.equal(r.status, 502);
originUp = true; r = await w.fetch(req()); assert.equal((await r.json()).result, '0x100');
listed = keep; gossip = keepGossip; reset();

// A Worker that has checked before answers at once with what it knew and checks again in the background (waitUntil): no
// request waits for a server that hangs. Once the server answers that check, it serves again.
const realNow = Date.now; let skew = 0; Date.now = () => realNow() + skew;
const pending = []; const ctx = { waitUntil: (p) => { pending.push(p); } };
reset(); originUp = false;
r = await w.fetch(req(), {}, ctx); assert.equal((await r.json()).result, 'answer from good.example.org');
assert.equal(pending.length, 0, 'a fresh Worker waits for its first check');
originUp = true; let release; hold = new Promise((res) => { release = res; });
skew += 61_000;
const answer = await Promise.race([w.fetch(req(), {}, ctx).then((x) => x.json()), new Promise((res) => setTimeout(() => res('waited'), 1000))]);
assert.equal(answer.result, 'answer from good.example.org', 'the request does not wait for the check of a server that hangs');
assert.equal(pending.length, 1);
release(); hold = null; await Promise.all(pending);
r = await w.fetch(req(), {}, ctx); assert.equal((await r.json()).result, '0x100', 'after the check the server serves again');
Date.now = realNow; reset();
// A head that is not a number drops the node, or makes the server skipped, instead of breaking the whole check.
reset(); listed = ['https://junk.example.org', 'https://good.example.org']; gossip = [];
r = await w.fetch(req('rpc.quinvium.com'), { PRIMARY: 'none' }); assert.equal((await r.json()).result, 'answer from good.example.org');
reset(); listed = keep; gossip = keepGossip; originHead = 'junk';
r = await w.fetch(req()); assert.equal((await r.json()).result, 'answer from good.example.org');
originHead = 1000; reset();

// Without a server of our own (PRIMARY=none), served as rpc.quinvium.com: never a request to rpc.quinvium.com itself.
// Anyone's node counts once it is on mainnet, near the best head and on the majority's branch: a lagging node and a node
// on another branch drop out.
reset(); calls = [];
listed = ['https://good.example.org', 'https://fork.example.org', 'https://slow.example.org', 'https://wrong.example.org'];
gossip = ['https://good2.example.org'];
const seen = new Set();
for (let i = 0; i < 40; i++) {
  r = await w.fetch(req('rpc.quinvium.com'), { PRIMARY: 'none' });
  assert.equal(r.status, 200);
  seen.add(r.headers.get('x-quinvium-node'));
}
assert.deepEqual([...seen].sort(), ['good.example.org', 'good2.example.org'], 'requests are spread over the healthy nodes only');
assert.ok(!calls.some((u) => new URL(u).hostname === 'rpc.quinvium.com'));
r = await w.fetch(new Request('https://rpc.quinvium.com/health'), { PRIMARY: 'none' });
const h = await r.json(); assert.equal(r.status, 200); assert.equal(h.head, 1001); assert.deepEqual(h.nodes.sort(), ['good.example.org', 'good2.example.org']);
r = await w.fetch(new Request('https://rpc.quinvium.com/anything'), { PRIMARY: 'none' }); assert.equal(r.status, 404);

// A PRIMARY equal to the Worker's own host name is ignored, so a forgotten variable cannot make a loop.
reset(); calls = [];
r = await w.fetch(req('rpc.quinvium.com'), { PRIMARY: 'https://rpc.quinvium.com/' });
assert.equal(r.status, 200); assert.ok(!calls.some((u) => new URL(u).hostname === 'rpc.quinvium.com'));

// No healthy node at all: a JSON-RPC error and an unhealthy /health.
reset(); listed = ['https://wrong.example.org']; gossip = [];
r = await w.fetch(req('rpc.quinvium.com'), { PRIMARY: 'none' }); assert.equal(r.status, 502); assert.ok((await r.json()).error);
reset();
r = await w.fetch(new Request('https://rpc.quinvium.com/health'), { PRIMARY: 'none' }); assert.equal(r.status, 503);
console.log('worker ok');

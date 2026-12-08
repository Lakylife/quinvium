// The Explorer on a domain reads from the network's own node while it answers, even when a community node claims a newer
// release (a node reports its release itself); with the network's node down, the community node with the newest release
// serves the page, and a node claiming a version that does not exist or showing another branch is not used. No real nodes:
// the static files come from public/, every node is a fake answered in the browser.
// Run: node packages/explorer/test/newest-node.mjs
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = join(pub, url);
  if (!file.startsWith(pub) || !existsSync(file) || statSync(file).isDirectory()) file = join(pub, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const GENESIS = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';
const OWN = 'https://own.test';
const hex = (n) => `0x${n.toString(16)}`;

/** A fake node: chain, head, branch and the release it says it runs. */
function answer(node, method, params) {
  switch (method) {
    case 'eth_chainId': return hex(52401);
    case 'eth_blockNumber': return hex(node.head);
    case 'web3_clientVersion': return `quintium-node/${node.version}`;
    case 'eth_getBlockByNumber': {
      const n = params[0] === 'latest' ? node.head : Number(BigInt(params[0]));
      if (n === 0) return { number: '0x0', hash: GENESIS, timestamp: '0x0', transactions: [] };
      return { number: hex(n), hash: `0x${(node.branch ?? 'aa').repeat(32)}`, timestamp: hex(Math.floor(Date.now() / 1000) - (node.head - n) * 15), transactions: [], miner: `0x${'11'.repeat(20)}`, gasUsed: '0x0', gasLimit: hex(10_000_000) };
    }
    case 'aether_stats': return { network: 'mainnet', chainId: 52401, height: node.head, peers: 4, mempool: 0, version: `quintium-node/${node.version}` };
    case 'quinvium_publicNodes': return [];
    default: return undefined;
  }
}

let browser;
let failed = 0;
const step = async (name, fn) => {
  try { await fn(); console.log(`[OK]   ${name}`); } catch (e) { failed++; console.log(`[FAIL] ${name}: ${e.message}`); }
};

/** Opens the Explorer with the network's node and community nodes from nodes.json; counts aether_stats per node. */
async function open(nodes, { release = '2.17.0' } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const stats = [];
  await page.route(/\/config\.js(\?|$)/, (route) => route.fulfill({ contentType: 'application/javascript', body: `window.AETHER_CONFIG = { walletConnectProjectId: '', rpc: ['${OWN}'], expect: { chainId: 52401, genesis: '${GENESIS}' } };` }));
  const listed = Object.keys(nodes).filter((u) => u !== OWN);
  await page.route('**/nodes.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ 52401: listed, ...(release ? { release } : {}), updated: new Date().toISOString() }) }));
  for (const [url, node] of Object.entries(nodes)) {
    await page.route(`${url}/**`, async (route) => {
      const req = route.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (node.down) return route.abort('connectionrefused');
      const body = JSON.parse(req.postData() ?? '{}');
      if (body.method === 'aether_stats') stats.push(url);
      const result = answer(node, body.method, body.params ?? []);
      const reply = result === undefined ? { jsonrpc: '2.0', id: body.id, error: { code: -32601, message: `the method ${body.method} does not exist/is not available` } } : { jsonrpc: '2.0', id: body.id, result };
      return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(reply) });
    });
  }
  await page.goto(`${base}/blocks`);
  await page.waitForFunction(() => /#\d/.test(document.getElementById('footer-status')?.textContent ?? ''), null, { timeout: 20000 });
  return { page, stats, footer: () => page.textContent('#footer-ver') };
}

try {
  browser = await chromium.launch();

  await step('while the network\'s node answers, a community node with a newer release does not serve the page', async () => {
    const { page, stats, footer } = await open({
      [OWN]: { head: 1000, version: '2.16.2' },
      'https://boast.community.test': { head: 1000, version: '99.0.0' },
      'https://fork.community.test': { head: 1000, version: '2.17.0', branch: 'bb' },
      'https://new.community.test': { head: 1000, version: '2.17.0' },
      'https://old.community.test': { head: 1000, version: '2.16.2' },
    });
    await page.waitForTimeout(4000);
    assert.match(await footer(), /2\.16\.2/);
    assert.ok(stats.every((u) => u === OWN), stats.join(', '));
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => /does not answer/.test(t.textContent))), false, 'no message about a node that does not answer');
    await page.close();
  });

  await step('with the network\'s node down, a made-up version and another branch do not count', async () => {
    const { page, stats, footer } = await open({
      [OWN]: { down: true },
      'https://boast.community.test': { head: 1000, version: '99.0.0' },
      'https://fork.community.test': { head: 1000, version: '2.17.0', branch: 'bb' },
      'https://new.community.test': { head: 1000, version: '2.17.0' },
      'https://old.community.test': { head: 1000, version: '2.16.2' },
    });
    await page.waitForFunction(() => /2\.17\.0/.test(document.getElementById('footer-ver')?.textContent ?? ''), null, { timeout: 30000 });
    assert.equal(stats.at(-1), 'https://new.community.test');
    await page.close();
  });

  await step('a newer community node that is behind the network\'s node is not used', async () => {
    const { page, stats, footer } = await open({
      [OWN]: { head: 1000, version: '2.16.2' },
      'https://slow.community.test': { head: 990, version: '2.17.0' },
    });
    await page.waitForTimeout(4000);
    assert.match(await footer(), /2\.16\.2/);
    assert.ok(stats.every((u) => u === OWN), stats.join(', '));
    await page.close();
  });

  await step('without the newest release in nodes.json, the network\'s node stays', async () => {
    const { page, stats, footer } = await open({
      [OWN]: { head: 1000, version: '2.16.2' },
      'https://new.community.test': { head: 1000, version: '2.17.0' },
    }, { release: null });
    await page.waitForTimeout(4000);
    assert.match(await footer(), /2\.16\.2/);
    assert.ok(stats.every((u) => u === OWN), stats.join(', '));
    await page.close();
  });

  await step('the network\'s node stays when it runs the newest release too', async () => {
    const { page, stats, footer } = await open({
      [OWN]: { head: 1000, version: '2.17.0' },
      'https://new.community.test': { head: 1002, version: '2.17.0' },
    });
    await page.waitForTimeout(4000);
    assert.match(await footer(), /2\.17\.0/);
    assert.ok(stats.every((u) => u === OWN), stats.join(', '));
    await page.close();
  });

  await step('with the network\'s node down, the community node with the newest release serves the page', async () => {
    const { page, stats, footer } = await open({
      [OWN]: { down: true },
      'https://old.community.test': { head: 1003, version: '2.16.2' },
      'https://new.community.test': { head: 1000, version: '2.17.0' },
    });
    await page.waitForFunction(() => /2\.17\.0/.test(document.getElementById('footer-ver')?.textContent ?? ''), null, { timeout: 30000 });
    assert.equal(stats.at(-1), 'https://new.community.test');
    assert.match(await footer(), /2\.17\.0/);
    await page.close();
  });
} finally {
  await browser?.close();
  server.close();
}
console.log(failed ? `FAILED ${failed}` : 'All passed.');
process.exit(failed ? 1 : 0);

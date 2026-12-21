// Pools that pay from the operator's own wallet (not a pool contract) are listed by name in deployments.json
// (`stratumPools`), added by pull request (docs/POOLS.md, "Get your pool listed"). The Explorer shows them in the
// hashrate split and next to the blocks they mine, so every entry must be well formed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const deployments = JSON.parse(readFileSync(new URL('../public/deployments.json', import.meta.url), 'utf8'));

test('every listed Stratum pool has a name, a wallet address, an https website and a fee', () => {
  const seen = new Set();
  const names = new Set();
  for (const [chain, d] of Object.entries(deployments)) {
    const list = d?.stratumPools;
    if (list === undefined) continue;
    assert.ok(Array.isArray(list), `${chain}: stratumPools is a list`);
    for (const p of list) {
      const where = `${chain}: ${JSON.stringify(p)}`;
      assert.deepEqual(Object.keys(p).sort(), ['address', 'fee', 'name', 'website'], `${where}: exactly name, address, website, fee`);
      assert.match(p.name, /^[\p{L}\p{N} .'&()_-]{2,32}$/u, `${where}: name of 2 to 32 letters, digits, spaces or . ' & ( ) _ -`);
      assert.match(p.address, /^0x[0-9a-fA-F]{40}$/, `${where}: address is the wallet that receives the block rewards`);
      assert.match(p.website, /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[\w./~%-]*)?$/i, `${where}: website is a plain https address`);
      assert.ok(typeof p.fee === 'string' && p.fee.length >= 2 && p.fee.length <= 40 && /%/.test(p.fee), `${where}: fee as text with %, such as "1 % PPLNS"`);
      const key = `${chain}:${p.address.toLowerCase()}`;
      assert.ok(!seen.has(key), `${where}: address listed once`);
      assert.ok(!names.has(`${chain}:${p.name.toLowerCase()}`), `${where}: name listed once`);
      seen.add(key);
      names.add(`${chain}:${p.name.toLowerCase()}`);
    }
  }
  assert.ok(seen.size >= 1, 'mainnet lists at least one pool');
});

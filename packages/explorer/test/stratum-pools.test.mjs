// Pools that pay from the operator's own wallet (not a pool contract) are listed by name in deployments.json
// (`stratumPools`), added by pull request (docs/POOLS.md, "Get your pool listed"). The Explorer shows them in the
// hashrate split and next to the blocks they mine, so every entry must be well formed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const deployments = JSON.parse(readFileSync(new URL('../public/deployments.json', import.meta.url), 'utf8'));

test('listed pool labels and Stratum wallets are well formed and distinct', () => {
  const seen = new Set();
  const names = new Set();
  for (const [chain, d] of Object.entries(deployments)) {
    for (const [address, name] of Object.entries(d?.contractPoolLabels ?? {})) {
      assert.match(address, /^0x[0-9a-f]{40}$/, 'contract labels use lowercase addresses');
      assert.match(name, /^[\p{L}\p{N} .'&()_-]{2,32}$/u);
      seen.add(`${chain}:${address}`);
      names.add(`${chain}:${name.toLowerCase()}`);
    }
    const list = d?.stratumPools;
    if (list === undefined) continue;
    assert.ok(Array.isArray(list), `${chain}: stratumPools is a list`);
    for (const p of list) {
      const where = `${chain}: ${JSON.stringify(p)}`;
      const fields = p.fee === null ? ['address', 'fee', 'name', 'payout', 'website'] : ['address', 'fee', 'name', 'website'];
      if (p.login === 'account') fields.push('login');
      assert.deepEqual(Object.keys(p).sort(), fields.sort(), `${where}: expected pool fields`);
      assert.match(p.name, /^[\p{L}\p{N} .'&()_-]{2,32}$/u, `${where}: name of 2 to 32 letters, digits, spaces or . ' & ( ) _ -`);
      assert.match(p.address, /^0x[0-9a-fA-F]{40}$/, `${where}: address is the wallet that receives the block rewards`);
      assert.match(p.website, /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[\w./~%-]*)?$/i, `${where}: website is a plain https address`);
      if (p.fee === null) assert.match(p.payout, /^(PPLNS|PPS|FPPS|SOLO)$/, `${where}: payout method required for an unconfirmed fee`);
      else assert.ok(typeof p.fee === 'string' && p.fee.length <= 40 && /\d\s*%/.test(p.fee), `${where}: fee as text with %, such as "1 % PPLNS"`);
      const key = `${chain}:${p.address.toLowerCase()}`;
      assert.ok(!seen.has(key), `${where}: address listed once`);
      assert.ok(!names.has(`${chain}:${p.name.toLowerCase()}`), `${where}: name listed once`);
      seen.add(key);
      names.add(`${chain}:${p.name.toLowerCase()}`);
    }
  }
});

test('mainnet names the GTPool reward wallet and the official v3 contract separately', () => {
  const { stratumPools, contractPoolLabels, poolFactory3 } = deployments[52401];
  const gt = stratumPools.find(p => p.address.toLowerCase() === '0xb9a34cb4cbc93fdce09ee50eb3e5c021341ba9df');
  assert.equal(gt?.name, 'GTPool.io');
  assert.equal(gt.website, 'https://gtpool.io/');
  assert.equal(gt.login, 'account');
  assert.match(poolFactory3, /^0x[0-9a-fA-F]{40}$/);
  assert.equal(contractPoolLabels['0x54816dabdb710c3dcf55d635e392526b47c64bc6'], 'Quinvium Pool v3');
});

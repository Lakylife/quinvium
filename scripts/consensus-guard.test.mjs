import test from 'node:test';
import assert from 'node:assert/strict';
import { judge } from './consensus-guard.mjs';

const accepted = (n) => (n === 7 ? '---\nqip: 7\nstatus: Accepted\n---' : n === 8 ? '---\nqip: 8\nstatus: Draft\n---' : null);

test('changes outside consensus code pass', () => {
  assert.equal(judge({ changed: ['packages/explorer/public/app.js'], body: '', qipStatusOnBase: accepted }).ok, true);
});

test('consensus code needs an accepted QIP or the statement "No consensus change"', () => {
  const changed = ['packages/node/src/core/difficulty.js'];
  assert.equal(judge({ changed, body: 'refactor', qipStatusOnBase: accepted }).ok, false);
  assert.equal(judge({ changed, body: 'No consensus change, only comments', qipStatusOnBase: accepted }).ok, true);
  assert.equal(judge({ changed, body: 'Implements QIP-7', qipStatusOnBase: accepted }).ok, true);
  assert.equal(judge({ changed, body: 'Implements QIP-8', qipStatusOnBase: accepted }).ok, false, 'a draft is not enough');
  assert.equal(judge({ changed, body: 'Implements QIP-9', qipStatusOnBase: accepted }).ok, false, 'an unknown QIP is not enough');
  assert.equal(judge({ changed: ['packages/node/src/crypto/ethash.js'], body: '', qipStatusOnBase: accepted }).ok, false, 'folders count too');
});

test('changed golden tests always need an accepted QIP', () => {
  const changed = ['packages/node/src/params.js', 'packages/node/test/golden.test.js'];
  assert.equal(judge({ changed, body: 'No consensus change', qipStatusOnBase: accepted }).ok, false);
  assert.equal(judge({ changed, body: 'QIP-7', qipStatusOnBase: accepted }).ok, true);
});

test('header hashing, byte encoding and the Ethash worker are consensus paths', () => {
  for (const f of ['packages/node/src/util/bytes.js', 'packages/node/src/core/pow-worker.js']) {
    assert.equal(judge({ changed: [f], body: '', qipStatusOnBase: accepted }).ok, false, f);
  }
});

test('the lockfile counts only when the node\'s production dependency tree changes', async () => {
  const { nodeDependencyTree } = await import('./consensus-guard.mjs');
  const lock = (evm, web) => ({
    packages: {
      '': { workspaces: ['packages/node'] },
      'packages/node': { dependencies: { '@ethereumjs/evm': '10.1.3' }, devDependencies: { solc: '0.8.38' } },
      'node_modules/@aether/node': { link: true, resolved: 'packages/node' },
      'node_modules/@ethereumjs/evm': { version: evm, integrity: `sha512-${evm}`, dependencies: { '@noble/hashes': '^2' } },
      'node_modules/@noble/hashes': { version: '2.4.0', integrity: 'sha512-h' },
      'node_modules/@ethereumjs/evm/node_modules/@noble/hashes': { version: '1.8.0', integrity: 'sha512-old' },
      'node_modules/solc': { version: '0.8.38', integrity: 'sha512-s', dev: true },
      'node_modules/vite': { version: web, integrity: `sha512-${web}`, dev: true },
    },
  });
  const tree = nodeDependencyTree(lock('10.1.3', '5.0.0'));
  assert.ok(tree['node_modules/@ethereumjs/evm/node_modules/@noble/hashes'].startsWith('1.8.0'), 'the nested copy wins over the hoisted one');
  assert.equal(tree['node_modules/solc'], undefined, 'dev tools of the node are not in the tree');
  const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  assert.ok(same(tree, nodeDependencyTree(lock('10.1.3', '6.0.0'))), 'a website library update keeps the normal process');
  assert.ok(!same(tree, nodeDependencyTree(lock('10.1.4', '5.0.0'))), 'an EVM update is a consensus change');
  assert.equal(judge({ changed: ['package-lock.json#packages/node'], body: '', qipStatusOnBase: accepted }).ok, false);
  assert.equal(judge({ changed: ['package-lock.json'], body: '', qipStatusOnBase: accepted }).ok, true);
});

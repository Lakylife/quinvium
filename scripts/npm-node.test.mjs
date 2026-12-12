// The npm package quinvium-node: same dependency versions as the repository lockfile, the right entry point and files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, nodeVersion, packageJson, shrinkwrap, PACKAGE_NAME } from './npm-node.mjs';

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

test('the version is the one the node reports', () => {
  assert.match(nodeVersion(), /^\d+\.\d+\.\d+$/);
  assert.equal(packageJson(nodeVersion()).version, nodeVersion());
});

test('npx quinvium-node runs the node', () => {
  const pkg = packageJson('1.2.3');
  assert.equal(pkg.name, PACKAGE_NAME);
  assert.deepEqual(Object.keys(pkg.bin), [PACKAGE_NAME]);
  assert.equal(pkg.bin[PACKAGE_NAME], 'src/cli.js');
  assert.equal(pkg.repository.url, 'git+https://github.com/Lakylife/quinvium.git');
  assert.ok(!pkg.private);
});

test('the shrinkwrap pins every package to the version in package-lock.json', () => {
  const pkg = packageJson('1.2.3');
  const sw = shrinkwrap(lock, '1.2.3', pkg);
  const entries = Object.entries(sw.packages).filter(([k]) => k !== '');
  assert.ok(entries.length > 10);
  for (const name of Object.keys(pkg.dependencies)) assert.ok(sw.packages[`node_modules/${name}`], `${name} missing`);
  for (const [path, e] of entries) {
    const original = lock.packages[path] ?? lock.packages[`packages/node/${path}`];
    assert.ok(original, `${path} is not in package-lock.json`);
    assert.equal(e.version, original.version, path);
    assert.equal(e.integrity, original.integrity, path);
    assert.ok(e.resolved?.startsWith('https://registry.npmjs.org/'), path);
    assert.ok(!e.dev && !e.devOptional, path);
  }
  // Development tools of the workspace stay out.
  for (const dev of ['ethers', 'solc', 'playwright', 'electron']) assert.ok(!sw.packages[`node_modules/${dev}`], dev);
});

test('the built package has the node, the Explorer and the website manifest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'npm-node-'));
  try {
    const { version } = build(dir);
    for (const f of ['package.json', 'npm-shrinkwrap.json', 'README.md', 'LICENSE', 'site-manifest.json', 'src/cli.js', 'src/node.js', 'src/rpc/vm-worker.js', 'src/genesis/predeploys.json', 'src/explorer/index.html']) {
      assert.ok(existsSync(join(dir, f)), f);
    }
    assert.ok(readFileSync(join(dir, 'src/cli.js'), 'utf8').startsWith('#!/usr/bin/env node'));
    assert.equal(JSON.parse(readFileSync(join(dir, 'site-manifest.json'), 'utf8')).version, version);
    assert.ok(!existsSync(join(dir, 'test')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

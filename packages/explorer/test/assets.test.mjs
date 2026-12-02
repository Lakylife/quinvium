// Every script and stylesheet link in index.html carries the fingerprint of the file's current content,
// so a browser never runs a new page with an old cached app.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fingerprinted } from '../../../scripts/explorer-assets.mjs';

test('index.html links the current scripts and styles (run node scripts/explorer-assets.mjs after editing them)', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('/app.js?v='));
  assert.equal(html, fingerprinted(), 'index.html is out of date: run node scripts/explorer-assets.mjs');
});

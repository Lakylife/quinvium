#!/usr/bin/env node
// Adds a fingerprint of each script and stylesheet to its link in the Explorer's index.html (/app.js?v=…).
// Cloudflare keeps scripts in browsers for hours but the page only for minutes; without the fingerprint a new page
// ran with an old app.js after every update (untranslated menu items, "Page not found" on new pages).
// Run after changing any Explorer .js or .css file: node scripts/explorer-assets.mjs
// With --check it only reports whether index.html is up to date (packages/explorer/test/assets.test.mjs uses it).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'explorer', 'public');

export function fingerprinted() {
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  return html.replace(/(src|href)="\/([\w.-]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"/g, (all, attr, file) => {
    if (!existsSync(join(dir, file))) return all;
    const v = createHash('sha256').update(readFileSync(join(dir, file))).digest('hex').slice(0, 10);
    return `${attr}="/${file}?v=${v}"`;
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const now = readFileSync(join(dir, 'index.html'), 'utf8');
  const next = fingerprinted();
  if (process.argv.includes('--check')) {
    if (now !== next) { console.error('index.html is out of date: run node scripts/explorer-assets.mjs'); process.exit(1); }
    console.log('index.html is up to date');
  } else if (now !== next) {
    writeFileSync(join(dir, 'index.html'), next);
    console.log('index.html updated');
  } else console.log('index.html is up to date');
}

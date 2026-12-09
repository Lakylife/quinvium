'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const i18n = require('../src/shared/i18n.js');

const SRC = path.join(__dirname, '..', 'src');
const SOURCES = [
  'main.cjs', 'ui/index.html', 'ui/ui.js',
  'pages/home.html', 'pages/name.html', 'pages/error.html', 'pages/assets/home.js', 'pages/assets/name.js', 'pages/assets/error.js',
].map((f) => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]);
const NAMESPACES = [...new Set(Object.keys(i18n.TEXT).map((k) => k.split('.')[0]))];
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('every text exists in English and Czech with the same placeholders', () => {
  for (const [key, entry] of Object.entries(i18n.TEXT)) {
    assert.equal(entry.length, i18n.LANGUAGES.length, key);
    for (const text of entry) assert.ok(typeof text === 'string' && text.trim(), key);
    assert.deepEqual(placeholders(entry[1]), placeholders(entry[0]), key);
  }
});

test('every text the browser uses exists, and every text is used', () => {
  const used = new Set();
  const keyRe = new RegExp(`['"\`]((?:${NAMESPACES.join('|')})\\.[a-zA-Z]+)['"\`]`, 'g');
  for (const [file, text] of SOURCES) {
    for (const m of text.matchAll(keyRe)) {
      if (/\.(json|c?js|html|css|png|svg)$/.test(m[1])) continue;   // a file name such as wallet.json
      used.add(m[1]);
      assert.ok(m[1] in i18n.TEXT, `${file} uses ${m[1]}, which has no text`);
    }
    for (const m of text.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)) {
      used.add(m[1]);
      assert.ok(m[1] in i18n.TEXT, `${file} uses ${m[1]}, which has no text`);
    }
  }
  const unused = Object.keys(i18n.TEXT).filter((k) => !used.has(k));
  assert.deepEqual(unused, []);
});

test('the language follows the system: Czech for Czech, English otherwise', () => {
  assert.equal(i18n.pick(['cs-CZ', 'en-US']), 'cs');
  assert.equal(i18n.pick(['cs_CZ']), 'cs');
  assert.equal(i18n.pick(['de-DE', 'cs']), 'cs');
  assert.equal(i18n.pick(['en-CZ', 'cs-CZ']), 'en');
  assert.equal(i18n.pick(['de-DE']), 'en');
  assert.equal(i18n.pick([]), 'en');
  assert.equal(i18n.pick(undefined), 'en');
  assert.equal(i18n.pick('CS'), 'cs');
});

test('texts are filled in', () => {
  assert.equal(i18n.t('name.free', { name: 'jan.qu' }, 'en'), 'jan.qu is free');
  assert.equal(i18n.t('name.free', { name: 'jan.qu' }, 'cs'), 'Jméno jan.qu je volné');
  assert.equal(i18n.t('home.block', { n: 5, txs: 2, miner: 'jan.qu' }, 'en'), 'Block 5: 2 transactions, mined by jan.qu');
  assert.equal(i18n.t('no.such.key'), 'no.such.key');
  assert.equal(i18n.t('nav.back', {}, 'xx'), 'Back');
  i18n.setLang(['cs-CZ']);
  assert.equal(i18n.lang, 'cs');
  assert.equal(i18n.t('nav.back'), 'Zpět');
  i18n.setLang(['en-US']);
  assert.equal(i18n.t('nav.back'), 'Back');
});

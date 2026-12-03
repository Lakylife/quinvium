// Every text of the app has a Czech translation, with the same {placeholders}, and plural forms work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import cs from '../src/i18n/cs.js';
import en from '../src/i18n/en.js';
import { translate } from '../src/i18n/index.js';

const SRC = new URL('../src/', import.meta.url).pathname;

function sourceTexts() {
  const files = [];
  (function walk(dir) {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) { if (f !== 'i18n') walk(p); } else if (p.endsWith('.js')) files.push(p);
    }
  })(SRC);
  const texts = new Map();
  const re = /\bt\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const file of files) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(re)) {
      const text = m[2].replace(/\\(.)/g, '$1');
      texts.set(text, file.slice(SRC.length));
    }
  }
  return texts;
}

const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const forms = (v) => (v && typeof v === 'object' ? Object.values(v) : [v]);

test('every text of the app is translated to Czech', () => {
  const texts = sourceTexts();
  assert.ok(texts.size > 200, `found only ${texts.size} texts`);
  const missing = [...texts].filter(([text]) => !(text in cs)).map(([text, file]) => `${file}: ${text}`);
  assert.deepEqual(missing, []);
});

test('no translation is left over from a text that is gone', () => {
  const texts = sourceTexts();
  assert.deepEqual(Object.keys(cs).filter((k) => !texts.has(k)), []);
  assert.deepEqual(Object.keys(en).filter((k) => !texts.has(k)), []);
});

test('translations keep the placeholders of the English text', () => {
  const wrong = [];
  for (const [key, value] of [...Object.entries(cs), ...Object.entries(en)]) {
    const want = placeholders(key);
    for (const form of forms(value)) if (placeholders(form) !== want) wrong.push(`${key} → ${form}`);
  }
  assert.deepEqual(wrong, []);
});

test('plural forms follow the number', () => {
  assert.equal(translate('en', '{n} accounts', { n: 1 }), '1 account');
  assert.equal(translate('en', '{n} accounts', { n: 3 }), '3 accounts');
  assert.equal(translate('cs', '{n} accounts', { n: 1 }), '1 účet');
  assert.equal(translate('cs', '{n} accounts', { n: 3 }), '3 účty');
  assert.equal(translate('cs', '{n} accounts', { n: 5 }), '5 účtů');
  assert.equal(translate('cs', '{n} accounts', { n: 0 }), '0 účtů');
  assert.equal(translate('cs', 'Wrong PIN. {n} tries left before a pause.', { n: 2 }), 'Špatný PIN. Zbývají 2 pokusy před pauzou.');
});

test('a text without a translation falls back to English', () => {
  assert.equal(translate('cs', 'Some new text {x}', { x: 1 }), 'Some new text 1');
  assert.equal(translate('de', 'Send'), 'Send');
});

// Every text of the app is translated to every language of the app, with the same {placeholders}, and plural forms work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ar from '../src/i18n/ar.js';
import cs from '../src/i18n/cs.js';
import de from '../src/i18n/de.js';
import en from '../src/i18n/en.js';
import es from '../src/i18n/es.js';
import fr from '../src/i18n/fr.js';
import ja from '../src/i18n/ja.js';
import zh from '../src/i18n/zh.js';
import { LANGUAGES, pluralForm, translate } from '../src/i18n/index.js';

const DICTS = { cs, de, es, fr, ja, zh, ar };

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

test('the language list and the dictionaries match', () => {
  assert.deepEqual(LANGUAGES.map((l) => l.code), ['en', 'cs', 'de', 'es', 'fr', 'ja', 'zh', 'ar']);
  assert.deepEqual(Object.keys(DICTS), LANGUAGES.map((l) => l.code).filter((c) => c !== 'en'));
});

test('every text of the app is translated to every language', () => {
  const texts = sourceTexts();
  assert.ok(texts.size > 300, `found only ${texts.size} texts`);
  for (const [lang, dict] of Object.entries(DICTS)) {
    const missing = [...texts].filter(([text]) => !(text in dict)).map(([text, file]) => `${lang} ${file}: ${text}`);
    assert.deepEqual(missing, []);
  }
});

test('no translation is left over from a text that is gone', () => {
  const texts = sourceTexts();
  for (const dict of [en, ...Object.values(DICTS)]) assert.deepEqual(Object.keys(dict).filter((k) => !texts.has(k)), []);
});

test('translations keep the placeholders of the English text', () => {
  const wrong = [];
  for (const [lang, dict] of [['en', en], ...Object.entries(DICTS)]) {
    for (const [key, value] of Object.entries(dict)) {
      const want = placeholders(key);
      for (const form of forms(value)) if (typeof form !== 'string' || !form.trim() || placeholders(form) !== want) wrong.push(`${lang}: ${key} → ${form}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('texts with a number have the plural forms of each language', () => {
  const need = { cs: ['one', 'few', 'other'], de: ['one', 'other'], es: ['one', 'other'], fr: ['one', 'other'] };
  const wrong = [];
  for (const key of Object.keys(en)) {
    for (const [lang, dict] of Object.entries(DICTS)) {
      const v = dict[key];
      if (need[lang]) {
        if (!v || typeof v !== 'object' || need[lang].some((f) => !(f in v))) wrong.push(`${lang}: ${key}`);
      } else if (typeof v === 'object' && !('other' in v)) wrong.push(`${lang}: ${key}`);
    }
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
  assert.equal(translate('de', '{n} accounts', { n: 1 }), '1 Konto');
  assert.equal(translate('de', '{n} accounts', { n: 2 }), '2 Konten');
  assert.equal(translate('es', '{n} accounts', { n: 0 }), '0 cuentas');
  assert.equal(translate('fr', '{n} accounts', { n: 0 }), '0 compte');
  assert.equal(translate('fr', '{n} accounts', { n: 2 }), '2 comptes');
  assert.equal(translate('ja', '{n} accounts', { n: 2 }), 'アカウント 2 件');
  assert.equal(translate('ar', '{n} accounts', { n: 11 }), 'الحسابات: 11');
  // A number already formatted for people still picks the right form.
  assert.equal(pluralForm('cs', '1\u00a0234'), 'other');
  assert.equal(pluralForm('de', '1'), 'one');
  assert.equal(translate('es', 'Confirmed · {n} confirmations', { n: '1.234' }), 'Confirmada · 1.234 confirmaciones');
});

test('a text without a translation falls back to English', () => {
  assert.equal(translate('cs', 'Some new text {x}', { x: 1 }), 'Some new text 1');
  assert.equal(translate('xx', 'Send'), 'Send');
  assert.equal(translate('de', 'Send'), 'Senden');
});

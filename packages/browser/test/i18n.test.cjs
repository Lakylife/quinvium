'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const i18n = require('../src/shared/i18n.js');

const SRC = path.join(__dirname, '..', 'src');
const PAGES = ['home', 'name', 'error', 'history', 'bookmarks', 'settings', 'tor'];
const SOURCES = [
  'main.cjs', 'ui/index.html', 'ui/ui.js',
  ...PAGES.flatMap((p) => [`pages/${p}.html`, `pages/assets/${p}.js`]),
].map((f) => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]);
const NAMESPACES = [...new Set(Object.keys(i18n.TEXT).map((k) => k.split('.')[0]))];
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('every text exists in all eight languages with the same placeholders', () => {
  assert.deepEqual(i18n.LANGUAGES, ['en', 'cs', 'de', 'es', 'fr', 'ja', 'zh', 'ar']);
  for (const [key, entry] of Object.entries(i18n.TEXT)) {
    assert.equal(entry.length, i18n.LANGUAGES.length, key);
    entry.forEach((text, i) => {
      assert.ok(typeof text === 'string' && text.trim(), `${key} in ${i18n.LANGUAGES[i]}`);
      assert.deepEqual(placeholders(text), placeholders(entry[0]), `${key} in ${i18n.LANGUAGES[i]}`);
    });
  }
  // Translated, not copied: most texts differ from English in every language (names and numbers may stay).
  for (let i = 1; i < i18n.LANGUAGES.length; i += 1) {
    const same = Object.values(i18n.TEXT).filter((entry) => entry[i] === entry[0] && /[a-z]{4}/.test(entry[0])).length;
    assert.ok(same < 25, `${i18n.LANGUAGES[i]}: ${same} texts are the same as in English`);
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

test('English unless the user picks another language; the language of the computer plays no part', () => {
  assert.equal(i18n.pick('cs'), 'cs');
  assert.equal(i18n.pick(['cs-CZ', 'en-US']), 'cs');
  assert.equal(i18n.pick(['cs_CZ']), 'cs');
  assert.equal(i18n.pick(['de-DE', 'cs']), 'de');
  assert.equal(i18n.pick('ZH-cn'), 'zh');
  assert.equal(i18n.pick(['en-CZ', 'cs-CZ']), 'en');
  assert.equal(i18n.pick(['pt-BR']), 'en');
  assert.equal(i18n.pick([]), 'en');
  assert.equal(i18n.pick(undefined), 'en');
  // Without a choice from the browser (quLang) the texts are English.
  assert.equal(i18n.lang, 'en');
  const src = fs.readFileSync(path.join(SRC, 'main.cjs'), 'utf8');
  assert.doesNotMatch(src, /getPreferredSystemLanguages|app\.getLocale\(\)/);
  assert.match(src, /i18n\.setLang\(settings\(\)\.language\)/);
  assert.equal(require('../src/profile.cjs').DEFAULT_SETTINGS?.language ?? 'en', 'en');
  // Arabic runs right to left with Latin digits, as in the wallet.
  i18n.setLang('ar');
  assert.equal(i18n.rtl, true);
  assert.equal(i18n.locale, 'ar-u-nu-latn');
  i18n.setLang('en');
  assert.equal(i18n.rtl, false);
});

test('texts are filled in', () => {
  assert.equal(i18n.t('name.free', { name: 'jan.qu' }, 'en'), 'jan.qu is free');
  assert.equal(i18n.t('name.free', { name: 'jan.qu' }, 'cs'), 'Jméno jan.qu je volné');
  assert.equal(i18n.t('home.block', { n: 5, txs: 2, miner: 'jan.qu' }, 'en'), 'Block 5: 2 transactions, mined by jan.qu');
  assert.equal(i18n.t('no.such.key'), 'no.such.key');
  assert.equal(i18n.t('nav.back', {}, 'xx'), 'Back');
  i18n.setLang('cs');
  assert.equal(i18n.lang, 'cs');
  assert.equal(i18n.t('nav.back'), 'Zpět');
  assert.equal(i18n.t('upd.button', {}, 'de'), 'Aktualisieren');
  assert.equal(i18n.t('upd.downloading', { p: 42 }, 'ja').includes('42'), true);
  i18n.setLang('en');
  assert.equal(i18n.t('nav.back'), 'Back');
});

test('Arabic reads right to left in the pages, the wallet pane and the fields of the window', () => {
  const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');
  // The wallet draws its screens by script, so the browser's layer sets the language and direction of its page.
  assert.match(read('wallet/shim.js'), /const use = \(code\) => \{ setLang\(code\); i18n\.apply\(document\); \};/);
  // The window stays left to right; each field takes its direction from its own text (hint, search or address).
  assert.match(read('ui/ui.css'), /input, input::placeholder \{ unicode-bidi: plaintext; \}/);
  // Joined Arabic letters get no letter spacing and no monospace labels.
  for (const f of ['pages/assets/pages.css', 'wallet/wallet.css']) assert.match(read(f), /:lang\(ar\), :lang\(ar\) \* \{ letter-spacing: 0 !important; \}/);
});

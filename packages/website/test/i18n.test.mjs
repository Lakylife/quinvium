// Every text of the English site has a translation in every language, with the same links and markup.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { units, translateHtml, lookup } from '../src/translate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '..', 'public');
const LANGS = ['cs', 'de', 'es', 'fr', 'ja', 'zh', 'ar'];
const dicts = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(join(here, '..', 'src', 'i18n', `${l}.json`), 'utf8'))]));
const english = [];
for (const name of readdirSync(pub)) {
  const p = join(pub, name);
  if (name.endsWith('.html') && name !== '404.html') english.push(p);
  // The blog is written in English only and is not translated (blog.mjs); api/ and docs/ only redirect to the Explorer (build.mjs).
  else if (statSync(p).isDirectory() && !LANGS.includes(name) && !['blog', 'api', 'docs'].includes(name) && existsSync(join(p, 'index.html'))) english.push(join(p, 'index.html'));
}
const all = [...new Set(english.flatMap((f) => units(readFileSync(f, 'utf8'))))];
const tags = (html) => [...html.matchAll(/<(\w+)([^>]*)>/g)].map((m) => `${m[1]}${(m[2].match(/\s(href|class|data-[\w-]+)="[^"]*"/g) ?? []).sort().join('')}`).sort();

test('the English site has texts to translate', () => {
  assert.ok(english.length >= 13, `pages: ${english.length}`);
  assert.ok(all.length > 300, `texts: ${all.length}`);
});

for (const l of LANGS) {
  test(`${l}: every text is translated and keeps its links and markup`, () => {
    const missing = all.filter((u) => !lookup(dicts[l], u));
    assert.deepEqual(missing, []);
    for (const u of all) assert.deepEqual(tags(lookup(dicts[l], u)), tags(u), `${l}: ${u.slice(0, 80)}`);
  });
}

test('built pages: language, direction, alternates and links stay in the language', () => {
  for (const l of LANGS) {
    const html = readFileSync(join(pub, l, 'mining', 'index.html'), 'utf8');
    assert.match(html, new RegExp(`<html lang="${l}"${l === 'ar' ? ' dir="rtl"' : ''}>`));
    assert.match(html, /hreflang="x-default"/);
    assert.match(html, new RegExp(`href="/${l}/download/"`), 'internal links point to the same language');
    assert.match(html, /href="\/quinvium-whitepaper.pdf"|href="\/Quinvium-Symbol.ttf"|href="\/site.css(\?v=\w+)?"/, 'files are not prefixed');
  }
  const sitemap = readFileSync(join(pub, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /hreflang="ar" href="https:\/\/quinvium.com\/ar\/"/);
});

test('the blog: English only, linked from every language, in the sitemap and the feed', () => {
  const posts = readdirSync(join(here, '..', 'src', 'blog')).filter((f) => f.endsWith('.md')).map((f) => f.slice(11, -3));
  assert.ok(posts.length >= 1);
  const sitemap = readFileSync(join(pub, 'sitemap.xml'), 'utf8');
  const feed = readFileSync(join(pub, 'blog', 'feed.xml'), 'utf8');
  for (const s of posts) {
    assert.ok(existsSync(join(pub, 'blog', s, 'index.html')), s);
    assert.match(sitemap, new RegExp(`<loc>https://quinvium.com/blog/${s}/</loc>`));
    assert.match(feed, new RegExp(`<link>https://quinvium.com/blog/${s}/</link>`));
  }
  assert.match(sitemap, /<loc>https:\/\/quinvium.com\/blog\/<\/loc>/);
  assert.doesNotMatch(sitemap, /quinvium.com\/\w\w\/blog\//, 'no translated blog addresses');
  for (const l of LANGS) {
    assert.ok(!existsSync(join(pub, l, 'blog')), `${l}/blog`);
    const home = readFileSync(join(pub, l, 'index.html'), 'utf8');
    assert.match(home, /href="\/blog\/"/, `${l}: the blog link stays English`);
    assert.doesNotMatch(home, new RegExp(`href="/${l}/blog/`));
  }
  const post = readFileSync(join(pub, 'blog', posts[0], 'index.html'), 'utf8');
  assert.match(post, /<meta property="og:type" content="article">/);
  assert.match(post, /"@type":"BlogPosting"/);
  assert.doesNotMatch(post, /hreflang="cs" href="https:\/\/quinvium.com\/cs\/blog/);
});

// site.js writes live numbers into every [data-live] element. On the body that would replace the whole page with a number.
test('live numbers fill only their own places, never the page', () => {
  for (const f of english) assert.doesNotMatch(readFileSync(f, 'utf8').match(/<body[^>]*>/)[0], /data-live=/, f);
});

test('a translation never touches code', () => {
  const html = '<p>Run <code>quinvium --help</code> now</p><pre>Run it</pre><script>var Run = 1</script>';
  const out = translateHtml(html, { 'Run <code>quinvium --help</code> now': 'Spusťte <code>quinvium --help</code> hned', 'Run it': 'X' });
  assert.equal(out, '<p>Spusťte <code>quinvium --help</code> hned</p><pre>Run it</pre><script>var Run = 1</script>');
});

test('a new version number needs no new translation', () => {
  assert.equal(lookup({ 'Version {ver}. Free.': 'Verze {ver}. Zdarma.' }, 'Version 9.8.7. Free.'), 'Verze 9.8.7. Zdarma.');
  assert.equal(lookup({}, 'Version 9.8.7.'), null);
});

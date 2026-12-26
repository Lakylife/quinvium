#!/usr/bin/env node
// Builds the static quinvium.com website into packages/website/public.
// Run: node packages/website/src/build.mjs
//
// Every page is pages/<file>.html with {{macros}} from pages.mjs, wrapped in the shared head, menu and footer below.
// The site is written in English; the other languages are translated from the finished pages (translate.mjs).
// The Content-Security-Policy allows no inline styles or scripts, so the build moves every style="…" of the pages into
// site.css as a class of its own, and all scripts are files (theme.js, site.js, and home.js for the film on the home page).
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPLORER, GITHUB, NAV, PAGES, SITE, TESTNET_EXPLORER, macros } from './pages.mjs';
import { markdown } from './markdown.mjs';
import { blogIndex, blogPost, blogTeaser, readPosts, rss } from './blog.mjs';
import { translateHtml } from './translate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public');
// Languages of the site, as in the Explorer. Each one lives under /<code>/ and is made from i18n/<code>.json.
const SITE_LANGS = { en: 'English', cs: 'Čeština', de: 'Deutsch', es: 'Español', fr: 'Français', ja: '日本語', zh: '中文', ar: 'العربية' };
const OG_LOCALE = { en: 'en_US', cs: 'cs_CZ', de: 'de_DE', es: 'es_ES', fr: 'fr_FR', ja: 'ja_JP', zh: 'zh_CN', ar: 'ar_AR' };
const RTL = new Set(['ar']);
const langPath = (l, path) => (l === 'en' ? path : `/${l}${path}`);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const hash = (s) => createHash('sha256').update(s).digest('hex');
const read = (f) => readFileSync(join(here, f), 'utf8');

// What a page may load. Everything comes from this site; site.js asks the network's public node and community nodes
// (connect-src https:). GitHub Pages cannot send headers, so the policy is in each page; frame-ancestors and HSTS need a
// response header, which only a proxy in front of GitHub Pages (Cloudflare) can add.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-src 'none'; upgrade-insecure-requests";

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// ------------------------------------------------------------------ content
// The whitepaper page shows docs/WHITEPAPER.md from its abstract on; the title and version line are the page's own.
const source = readFileSync(join(here, '..', '..', '..', 'docs', 'WHITEPAPER.md'), 'utf8');
const md = markdown(source);
const version = /version ([\d.]+)/i.exec(source)?.[1] ?? '1.0';
const date = /version [\d.]+ · ([^*\n]+)/i.exec(source)?.[1]?.trim() ?? '';
const transparency = read('transparency.mjs');
writeFileSync(join(out, 'transparency.js'), transparency);
const transparencyCss = read('transparency.css');
writeFileSync(join(out, 'transparency.css'), transparencyCss);
const dl = JSON.parse(read('downloads.json'));
// Quinvium Browser has releases of its own (browser-v<version> on GitHub) and its own checksum lists (downloads/browser/).
const br = JSON.parse(read('browser.json'));
// Blog posts (blog/*.md), newest first. The home page shows the latest three.
const posts = readPosts(join(here, 'blog'));
const fill = macros({ dl, br, wp: { html: md.html.slice(md.html.indexOf('<h2')), toc: md.toc, version, date }, blog: blogTeaser(posts) });

// Inline styles become classes. The selector carries the weight of two ids (:not(#\#) matches every element), so
// such a rule wins over the stylesheet as the style attribute did, and a style set later by a script still wins over it.
const INLINE = /^(a|abbr|b|br|code|em|i|kbd|small|span|strong|sub|sup|time|u)$/;
const styles = new Map();
function hoist(html, where) {
  return html.replace(/<([a-zA-Z][\w-]*)\b([^>]*?)\sstyle="([^"]*)"([^>]*)>/g, (m, tag, a, decl, b) => {
    // A class on an inline element would become part of a translated text (translate.mjs), so layout stays on blocks.
    if (INLINE.test(tag)) throw new Error(`${where}: style on <${tag}>, use a class in site.css: ${m.slice(0, 120)}`);
    const d = decl.trim().replace(/;$/, '');
    if (!styles.has(d)) styles.set(d, `z${hash(d).slice(0, 6)}`);
    const c = styles.get(d);
    const attrs = a + b;
    return `<${tag}${/\sclass="/.test(attrs) ? attrs.replace(/\sclass="([^"]*)"/, (x, v) => ` class="${v} ${c}"`) : ` class="${c}"${attrs}`}>`;
  });
}

// ------------------------------------------------------------------ shared parts
const u = (slug) => (slug ? `/${slug}/` : '/');
const label = (s) => PAGES.find((p) => p.slug === s)?.label;
const target = (s) => (s === '@parameters' ? ['/developers/#parameters', 'Network parameters'] : s === '@testnet' ? [TESTNET_EXPLORER, 'Testnet'] : [u(s), label(s)]);
const THEME = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor"/></svg>';
const BARS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9h16M4 15.5h16"/></svg>';

function header(p) {
  const top = NAV.map(([g, items]) => (typeof items === 'string'
    ? `<a class="top${p.slug === items ? ' here' : ''}" href="${u(items)}" data-m=""${p.slug === items ? ' aria-current="page"' : ''}>${g}</a>`
    : `<button class="top${items.some(([s]) => s === p.slug) ? ' here' : ''}" type="button" data-m="${g.toLowerCase()}" aria-expanded="false">${g}</button>`)).join('');
  const panels = NAV.filter(([, items]) => typeof items !== 'string').map(([g, items]) => `<div class="fly" data-f="${g.toLowerCase()}"><div class="wrap">${items.map(([s, d]) => {
    const [href, name] = target(s);
    return `<a href="${href}"><b>${name}</b><span>${d}</span></a>`;     // site.js marks the open page, so a panel is the same text on every page
  }).join('')}</div></div>`).join('');
  // Phones: every page in one list, then the languages.
  const all = NAV.map(([g, items]) => (typeof items === 'string' ? `<div><p class="mg">${g}</p><a href="${u(items)}">${label(items)}</a></div>`
    : `<div><p class="mg">${g}</p>${items.map(([s]) => { const [href, name] = target(s); return `<a href="${href}">${name}</a>`; }).join('')}</div>`)).join('');
  return `<header class="nav" id="nav">
  <div class="in">
    <a class="logo" href="/"><img src="/logo.svg" alt="" width="28" height="28">Quinvium</a>
    <nav class="grp l" aria-label="Main">${top}<a class="top" href="${EXPLORER}" data-m="">Explorer</a></nav>
    <div class="grp">
      <button class="top l" type="button" data-m="lang" aria-expanded="false" aria-label="Language"><!--langcode--></button>
      <button class="top tg" type="button" id="theme" aria-label="Dark or light theme">${THEME}</button>
      <a class="btn dl l" href="/download/"><span>Download</span></a>
      <button class="top s mb" type="button" data-m="all" aria-expanded="false" aria-label="Menu">${BARS}</button>
    </div>
  </div>
  ${panels}
  <div class="fly" data-f="lang"><div class="wrap" translate="no"><!--langmenu--></div></div>
  <div class="fly" data-f="all"><div class="wrap mob">${all}<div><p class="mg">Explorer</p><a href="${EXPLORER}">explorer.quinvium.com</a></div><div class="langs" translate="no"><!--langlist--></div></div></div>
</header>`;
}

const footer = `<footer><div class="wrap">
  <div class="g"><div><b>Learn</b><a href="/about/">About</a><a href="/whitepaper/">Whitepaper</a><a href="/tokenomics/">Tokenomics</a><a href="/roadmap/">Roadmap</a><a href="/faq/">FAQ</a><a href="/blog/">Blog</a></div><div><b>Use</b><a href="/wallets/">Quinvium Wallet</a><a href="/browser/">Quinvium Browser</a><a href="/download/">Download</a><a href="/ecosystem/">Ecosystem</a><a href="${EXPLORER}">Explorer</a></div><div><b>Mine and build</b><a href="/mining/">Mining</a><a href="/developers/">Developers</a><a href="${EXPLORER}/api">Documentation and API</a><a href="${TESTNET_EXPLORER}">Testnet</a></div><div><b>Community</b><a href="https://x.com/Quinvium" rel="me">X (Twitter)</a><a href="https://t.me/Quinvium" rel="me">Telegram</a><a href="https://bitcointalk.org/index.php?topic=5600215.0">Bitcointalk</a><a href="${GITHUB}">GitHub</a></div><div><b>Help</b><a href="${GITHUB}/releases">Releases</a><a href="${GITHUB}/issues">Report an issue</a><a href="/security/">Security</a><a href="/contact/">Contact</a></div></div>
  <div class="e num"><p>Open, decentralised software. No company, no owner. Chain ID 52401, block #<span data-live="height">–</span>.</p><p><a href="${GITHUB}/blob/main/LICENSE">MIT License</a>, <a href="/legal/">Disclaimer</a>, <a href="/privacy/">Privacy</a>. No cookies, no tracking.</p></div>
</div></footer>`;

// Texts the scripts write themselves. They are part of the page so the translation covers them; {n} and {t} are values.
const STRINGS = [['now', 'just now'], ['s', '{n} s ago'], ['min', '{n} min ago'], ['h', '{n} h ago'], ['mined', 'being mined'], ['tx', '{n} tx, {t}'],
  ['latest', 'Latest block, {t}'], ['guesses', '{n} guesses a second.'], ['mining', 'Mining…'],
  ['again', 'Mine the next one'], ['found', 'Found after {n} guesses.'], ['guess', 'Guess {n}'], ['day1', 'Day one'],
  ['solo', 'Solo, you would find a block about once every {t}.'], ['down', 'No node is answering right now.']];
const strings = `<div hidden id="strings">${STRINGS.map(([k, t]) => `<p data-k="${k}">${t}</p>`).join('')}</div>`;

/**
 * Structured data for search engines. Quinvium is a network, not a company: a WebSite on every page,
 * the download page also describes the app as SoftwareApplication. "<" is escaped so no text can close the script tag.
 */
function ldJson(p, path) {
  const site = { '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'Quinvium', url: `${SITE}/`, description: 'A programmable proof-of-work blockchain mined on graphics cards.', inLanguage: 'en', sameAs: [GITHUB, 'https://x.com/Quinvium', 'https://t.me/Quinvium', 'https://bitcointalk.org/index.php?topic=5600215.0'] };
  const page = { '@type': 'WebPage', '@id': `${SITE}${path}#page`, url: `${SITE}${path}`, name: p.title, description: p.desc, isPartOf: { '@id': `${SITE}/#website` }, inLanguage: 'en' };
  const graph = [site, page];
  if (p.post) {
    graph.push({
      '@type': 'BlogPosting', '@id': `${SITE}${path}#post`, headline: p.title, description: p.desc, datePublished: p.post.date, url: `${SITE}${path}`,
      mainEntityOfPage: { '@id': `${SITE}${path}#page` }, isPartOf: { '@id': `${SITE}/#website` }, inLanguage: 'en',
      image: `${SITE}${p.post.image ?? '/og.png'}`, author: { '@type': 'Organization', name: 'Quinvium community', url: `${SITE}/` },
    });
  }
  if (p.slug === 'download') {
    graph.push({
      '@type': 'SoftwareApplication', name: 'Quinvium', applicationCategory: 'FinanceApplication', operatingSystem: 'macOS 13+, Windows 10, Windows 11',
      softwareVersion: dl.version, downloadUrl: `${SITE}${path}`, license: 'https://opensource.org/licenses/MIT', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: 'Wallet, full node, GPU mining, Explorer and Swap for the Quinvium network.',
    });
  }
  if (p.slug === 'browser') {
    graph.push({
      '@type': 'SoftwareApplication', name: 'Quinvium Browser', applicationCategory: 'BrowserApplication', operatingSystem: 'macOS 13+, Windows 10, Windows 11',
      softwareVersion: br.version, downloadUrl: `${SITE}${path}`, license: 'https://opensource.org/licenses/MIT', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: 'A web browser with the Quinvium wallet and .qu names built in.',
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

// ------------------------------------------------------------------ pages (English)
const built = [];
const NOT_FOUND = { slug: '404', file: '404', title: 'Not found', desc: 'This page does not exist.', bar: '#000000' };
// Every blog post is a page of its own, in English only like the blog itself.
const POSTS = posts.map((post) => ({ slug: `blog/${post.slug}`, title: post.title, desc: post.description, bar: '#f3f3f4', en: true, post }));
for (const p of [...PAGES, ...POSTS, NOT_FOUND]) {
  const path = u(p.slug);
  const body = p.post ? blogPost(p.post, posts) : p.slug === 'blog' ? blogIndex(posts)
    : read(`pages/${p.file ?? p.slug}.html`).replace(/\{\{(.+?)\}\}/gs, (m, k) => fill(k.trim()));
  const id = p.post ? 'post' : p.slug || 'home';
  // A post or a page may have its own link preview; the others share og.png. A page's own picture is 1200 x 630 like og.png.
  const ogImage = `${SITE}${p.post?.image ?? p.image ?? '/og.png'}`;
  const html = hoist(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(p.slug ? `${p.title} · Quinvium` : p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="theme-color" content="${p.bar}">${p === NOT_FOUND ? '\n<meta name="robots" content="noindex">' : `
<link rel="canonical" href="${SITE}${path}">
<!--alternates-->
<meta property="og:type" content="${p.post ? 'article' : 'website'}">${p.post ? `\n<meta property="article:published_time" content="${p.post.date}">` : ''}
<meta property="og:site_name" content="Quinvium">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${ogImage}">${p.post?.image ? '' : `
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(p.imageAlt ?? 'Quinvium: the blockchain mined on graphics cards')}">`}
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@Quinvium">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.desc)}">
<meta name="twitter:image" content="${ogImage}">
<script type="application/ld+json">${ldJson(p, path)}</script>`}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="Quinvium blog" href="/blog/feed.xml">
<link rel="preload" href="/fonts/instrument-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css?v=VER_css">
<script src="/theme.js?v=VER_theme"></script>
<script src="/site.js?v=VER_site" defer></script>${id === 'transparency' ? '<link rel="stylesheet" href="/transparency.css?v=' + hash(transparencyCss).slice(0, 10) + '"><script type="module" src="/transparency.js?v=' + hash(transparency).slice(0, 10) + '"></script>' : ''}${id === 'home' ? '\n<script src="/home.js?v=VER_home" defer></script>' : ''}
</head>
<body data-page="${id}" data-level="${p.live ?? 'height'}">
<a class="skip" href="#p-${id}">Skip to content</a>
${header(p)}
<main id="p-${id}">
${body.trim()}
</main>
${footer}
${strings}
</body>
</html>
`, p.file ?? p.slug);
  built.push({ p, path, html });
}

// ------------------------------------------------------------------ files the pages load
const css = `${read('site.css')}\n/* Values written as style="…" in pages/*.html, moved here by build.mjs (the policy allows no inline styles). */\n${[...styles].map(([d, c]) => `.${c}:not(#\\#):not(#\\#) { ${d}; }`).join('\n')}\n`;
const files = { css, theme: read('theme.js'), site: read('site.js'), home: read('home.js') };
const ver = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, hash(v).slice(0, 10)]));
writeFileSync(join(out, 'site.css'), css);
for (const k of ['theme', 'site', 'home']) writeFileSync(join(out, `${k}.js`), files[k]);

// ------------------------------------------------------------------ every page in every language
const dicts = Object.fromEntries(Object.keys(SITE_LANGS).filter((l) => l !== 'en').map((l) => {
  const f = join(here, 'i18n', `${l}.json`);
  return [l, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}];
}));
const missing = Object.fromEntries(Object.keys(dicts).map((l) => [l, new Set()]));
// A page that exists only in English (the blog) offers the home page of each other language.
const langLinks = (cur, path, en = false) => Object.entries(SITE_LANGS).map(([l, name]) => `<a href="${en && l !== 'en' ? langPath(l, '/') : langPath(l, path)}" hreflang="${l}" lang="${l}" data-l${l === cur ? ' aria-current="true"' : ''}><b>${name}</b></a>`).join('');
const alternates = (path) => [...Object.keys(SITE_LANGS).map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${langPath(l, path)}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}${path}">`].join('\n');
/** Links inside the site point to the same language. Files (.pdf, .png …), downloads, the English-only blog and the language menu stay as they are. */
const localize = (html, l) => html.replace(/<a\b[^>]*>/g, (tag) => (/\sdata-l\b/.test(tag) ? tag : tag.replace(/href="\/(?!\/)([^"]*)"/, (m, rest) => {
  if (rest.startsWith('downloads/') || rest === 'blog/' || rest.startsWith('blog/') || /\.[a-z0-9]+($|[?#])/i.test(rest.split('#')[0])) return m;
  return `href="/${l}/${rest}"`;
})));
const urls = [];
for (const { p, path, html } of built) {
  const en = html.replace(/VER_(css|theme|site|home)\b/g, (m, k) => ver[k]);
  if (p === NOT_FOUND) {
    // GitHub Pages answers every unknown address with this page, in English.
    writeFileSync(join(out, '404.html'), en.replace('<!--langcode-->', '<span translate="no">EN</span>').replace('<!--langmenu-->', langLinks('en', '/')).replace('<!--langlist-->', langLinks('en', '/')));
    continue;
  }
  for (const l of p.en ? ['en'] : Object.keys(SITE_LANGS)) {
    let page = l === 'en' ? en : translateHtml(en, dicts[l], missing[l]);
    if (l !== 'en') {
      page = localize(page, l)
        .replace('<html lang="en">', `<html lang="${l}"${RTL.has(l) ? ' dir="rtl"' : ''}>`)
        .replace(`<link rel="canonical" href="${SITE}${path}">`, `<link rel="canonical" href="${SITE}${langPath(l, path)}">`)
        .replace(`<meta property="og:url" content="${SITE}${path}">`, `<meta property="og:url" content="${SITE}${langPath(l, path)}">`)
        .replace('<meta property="og:locale" content="en_US">', `<meta property="og:locale" content="${OG_LOCALE[l]}">`)
        .replace(/"inLanguage":"en"/g, `"inLanguage":"${l}"`);
    }
    page = page.replace('<!--alternates-->', p.en ? '' : alternates(path)).replace('<!--langcode-->', `<span translate="no">${l.toUpperCase()}</span>`)
      .replace('<!--langmenu-->', langLinks(l, path, p.en)).replace('<!--langlist-->', langLinks(l, path, p.en));
    urls.push(langPath(l, path));
    const dir = join(out, langPath(l, path));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), page);
  }
}
for (const [l, set] of Object.entries(missing)) if (set.size) console.warn(`${l}: ${set.size} texts without a translation (they stay in English)`);

// ------------------------------------------------------------------ search engines, security contact, static files
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
// Where to report a vulnerability (RFC 9116). Renewed at every build; a file that is not renewed within a year expires.
const securityTxt = [
  `Contact: ${GITHUB}/security/advisories/new`,
  `Expires: ${new Date(Date.now() + 360 * 86400_000).toISOString().slice(0, 10)}T00:00:00.000Z`,
  'Preferred-Languages: en, cs',
  `Canonical: ${SITE}/.well-known/security.txt`,
  `Policy: ${GITHUB}/blob/main/SECURITY.md`,
  '',
].join('\n');
mkdirSync(join(out, '.well-known'), { recursive: true });
writeFileSync(join(out, '.well-known', 'security.txt'), securityTxt);
writeFileSync(join(out, 'security.txt'), securityTxt);
const lastmod = new Date().toISOString().slice(0, 10);
const english = built.filter((b) => b.p !== NOT_FOUND && !b.p.en).map((b) => b.path);
const xlinks = (path) => Object.keys(SITE_LANGS).map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${langPath(l, path)}"/>`).join('');
// The blog is in English only: one address each, without language alternates, dated by its newest post.
const blogUrls = [['/blog/', posts[0]?.date ?? lastmod], ...posts.map((p) => [p.path, p.date])];
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${english.flatMap((path) => Object.keys(SITE_LANGS).map((l) => `  <url><loc>${SITE}${langPath(l, path)}</loc><lastmod>${lastmod}</lastmod><priority>${path === '/' ? '1.0' : '0.8'}</priority>${xlinks(path)}</url>`)).concat(blogUrls.map(([path, d]) => `  <url><loc>${SITE}${path}</loc><lastmod>${d}</lastmod><priority>0.6</priority></url>`)).join('\n')}\n</urlset>\n`);
writeFileSync(join(out, 'blog', 'feed.xml'), rss(posts, SITE));
for (const f of ['logo.svg', 'Quinvium-Symbol.ttf']) copyFileSync(join(here, f), join(out, f));
copyFileSync(join(here, 'logo.svg'), join(out, 'favicon.svg'));
// Pictures and the frames of the film on the home page (rendered in Blender), and the fonts (SIL Open Font License).
for (const d of ['img', 'seq', 'hd', 'fonts', 'video']) cpSync(join(here, d), join(out, d), { recursive: true });
// Checksum lists of each release (downloads/<version>/SHA256SUMS.txt): the app compares them with GitHub before opening a download.
if (existsSync(join(here, 'downloads'))) cpSync(join(here, 'downloads'), join(out, 'downloads'), { recursive: true });
cpSync(join(here, 'screens'), join(out, 'screens'), { recursive: true });   // screenshots of the app (packages/desktop/test/download-screens.mjs)
for (const f of ['og.png', 'apple-touch-icon.png', 'quinvium-whitepaper.pdf']) { try { copyFileSync(join(here, f), join(out, f)); } catch { console.warn(`missing ${f}, run node src/og.mjs and node src/pdf.mjs`); } }
// Short addresses people type for the developer documentation, which lives in the Explorer. GitHub Pages cannot send a
// redirect, so each is a tiny page that moves on at once; search engines are told the Explorer page is the real one.
for (const [path, target] of [['api', `${EXPLORER}/api`], ['api/rest', `${EXPLORER}/api/rest`], ['docs', `${EXPLORER}/api`]]) {
  mkdirSync(join(out, path), { recursive: true });
  writeFileSync(join(out, path, 'index.html'), `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>Quinvium API documentation</title><meta name="robots" content="noindex"><link rel="canonical" href="${target}"><meta http-equiv="refresh" content="0; url=${target}"></head><body><p>The documentation has moved to <a href="${target}">${target}</a>.</p></body></html>\n`);
}
console.log(`Done: ${urls.length} pages in ${out}`);

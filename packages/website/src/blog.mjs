// The blog of quinvium.com: news, releases and monthly reports. Each post is blog/<date>-<slug>.md with a short
// front matter (title, date, description and an optional image for link previews) and Markdown below it.
// The blog is written in English only, so its pages are not translated (build.mjs).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { markdown } from './markdown.mjs';
import { GITHUB, SITE, icon } from './pages.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 2026-12-11 → 11 December 2026 */
export const longDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };

/** Every post, newest first. */
export function readPosts(dir) {
  return readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(f)).map((f) => {
    const src = readFileSync(join(dir, f), 'utf8').replace(/\r/g, '');
    const fm = /^---\n([\s\S]*?)\n---\n/.exec(src);
    if (!fm) throw new Error(`blog/${f}: no front matter`);
    const meta = Object.fromEntries(fm[1].split('\n').filter((l) => l.trim()).map((l) => {
      const k = l.indexOf(':');
      return [l.slice(0, k).trim(), l.slice(k + 1).trim().replace(/^"(.*)"$/, '$1')];
    }));
    for (const k of ['title', 'date', 'description']) if (!meta[k]) throw new Error(`blog/${f}: no ${k}`);
    if (!f.startsWith(meta.date)) throw new Error(`blog/${f}: the file name does not start with its date ${meta.date}`);
    const slug = f.slice(11, -3);
    const body = src.slice(fm[0].length);
    const md = markdown(body);
    const words = body.replace(/[#*`|>\-[\]()!]/g, ' ').split(/\s+/).filter(Boolean).length;
    return { ...meta, slug, file: f, path: `/blog/${slug}/`, html: md.html, toc: md.toc, minutes: Math.max(1, Math.round(words / 220)) };
  }).sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));
}

const time = (d) => `<time datetime="${d}">${longDate(d)}</time>`;
// A post may name one of the site's 3D scenes (img/<scene>.webp) in its front matter; the blog's own scene is the default.
const SCENE = 'dev';
const scene = (p) => `/img/${p.scene ?? SCENE}.webp`;
/** One post in a list: its scene, the date, the title and the description, all one link. `d` staggers the scroll reveal. */
const card = (p, k = 0) => `<li class="up"${k ? ` style="--d: ${k}"` : ''}><a href="${p.path}"><span class="pi"><img src="${scene(p)}" alt="" loading="lazy"></span><span class="pt"><span class="pd num"><span>${time(p.date)}</span></span><b>${esc(p.title)}</b><span class="dim">${esc(p.description)}</span><span class="lnk">Read</span></span></a></li>`;

/** The page /blog/: the newest post large, then the others. */
export function blogIndex(posts) {
  const [top, ...rest] = posts;
  return `<section class="hero cy bh" data-nav="ink"><div class="wrap bhw"><div class="ht"><h1>Blog.</h1><p class="lead">News, releases and monthly reports from the Quinvium network.</p><div class="row"><a class="btn k" href="${top ? top.path : '/blog/'}">Read the latest</a><a class="btn o" href="/blog/feed.xml">RSS feed</a></div></div><img src="/img/${SCENE}.webp" alt="A miniature miner types on a laptop with a dog beside them."></div></section>
${top ? `<section class="sec cw half"><div class="wrap"><a class="bfeat up" href="${top.path}"><span class="pi"><img src="${scene(top)}" alt="" loading="lazy"></span><span class="pt"><span class="pd num"><span>Latest · ${time(top.date)}</span></span><b>${esc(top.title)}</b><span class="lead">${esc(top.description)}</span><span class="lnk">Read</span></span></a>${rest.length ? `<ul class="posts">${rest.map((p, k) => card(p, k % 3)).join('')}</ul>` : ''}</div></section>` : ''}`;
}

// Share links open the network's own channels; nothing is loaded from them until the reader clicks.
const share = (p) => {
  const url = encodeURIComponent(`${SITE}${p.path}`), text = encodeURIComponent(p.title);
  return `<div class="share"><a href="https://x.com/intent/post?url=${url}&amp;text=${text}" rel="noopener" target="_blank">X</a><a href="https://t.me/share/url?url=${url}&amp;text=${text}" rel="noopener" target="_blank">Telegram</a><button class="cp" type="button" data-copy="${SITE}${p.path}" aria-label="Copy link" data-copied="Copied">${icon('copy')}</button></div>`;
};

/** The page of one post: the article with its contents and sharing beside it, then the two posts around it. */
export function blogPost(p, posts) {
  const i = posts.indexOf(p);
  const others = [posts[i - 1], posts[i + 1]].filter(Boolean);
  const toc = p.toc.length >= 3 ? `<p class="tk">In this post</p>${p.toc.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}` : '';
  return `<section class="hero cy bh" data-nav="ink"><div class="wrap bhw"><div class="ht"><p class="pd num"><span><a href="/blog/">Blog</a> · ${time(p.date)} · ${p.minutes} min read</span></p><h1>${esc(p.title)}</h1><p class="lead">${esc(p.description)}</p></div><img src="${scene(p)}" alt=""></div></section>
<section class="sec cw half"><div class="wrap paper bpaper"><aside class="toc btoc">${toc}<p class="tk">Share</p>${share(p)}</aside><div><article class="wp post">${p.html}</article>
<div class="sign"><img src="/logo.svg" alt="" width="44" height="44"><div><b>Written by the Quinvium community</b><p class="dim">No company, no owner. Every post is a file in the open repository: spotted a mistake? <a href="${GITHUB}/blob/main/packages/website/src/blog/${p.file}">Suggest a change on GitHub</a>.</p></div>${share(p)}</div></div></div></section>
${others.length ? `<section class="sec ct half"><div class="wrap"><h2 class="ph2 up">More from the blog.</h2><ul class="posts">${others.map(card).join('')}</ul></div></section>` : ''}
<section class="cw nextsec"><div class="wrap"><a class="next" href="/blog/"><span>Keep reading</span><b>All posts</b></a></div></section>`;
}

/** The latest posts on the home page. Titles stay in English on the translated home pages. */
export function blogTeaser(posts) {
  return `<ul class="posts" translate="no">${posts.slice(0, 3).map(card).join('')}</ul>`;
}

/** RSS 2.0 feed of every post. */
export function rss(posts, site) {
  const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rfc = (d) => new Date(`${d}T12:00:00Z`).toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Quinvium blog</title>
<link>${site}/blog/</link>
<atom:link href="${site}/blog/feed.xml" rel="self" type="application/rss+xml"/>
<description>News, releases and monthly reports from the Quinvium network.</description>
<language>en</language>
${posts.length ? `<lastBuildDate>${rfc(posts[0].date)}</lastBuildDate>\n` : ''}${posts.map((p) => `<item>
<title>${x(p.title)}</title>
<link>${site}${p.path}</link>
<guid isPermaLink="true">${site}${p.path}</guid>
<pubDate>${rfc(p.date)}</pubDate>
<description>${x(p.description)}</description>
</item>`).join('\n')}
</channel>
</rss>
`;
}

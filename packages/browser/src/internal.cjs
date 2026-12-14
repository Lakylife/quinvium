// The browser's own pages: quinvium://home, quinvium://name/jan.qu, quinvium://error, quinvium://history, bookmarks,
// settings and quinvium://tor. Files come only from the pages, shared and fonts folders; chain data is JSON that the
// main process reads from a node. History, bookmarks and settings are never served here: those pages ask the browser
// over IPC, which answers only the page's own main frame. Every answer carries a strict Content-Security-Policy, and
// the scheme is not CORS-enabled, so websites cannot read these answers.
'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const PAGES = {
  home: 'home.html', name: 'name.html', error: 'error.html', tor: 'tor.html', history: 'history.html', bookmarks: 'bookmarks.html', settings: 'settings.html',
};

const headers = (type) => ({
  'content-type': type,
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
});

/**
 * @param {{dirs: {pages: string, shared: string, fonts: string}, chain: {home: Function, name: Function}, version: string}} options
 */
function createInternal({ dirs, chain, version }) {
  const notFound = () => new Response('Not found', { status: 404, headers: headers('text/plain; charset=utf-8') });
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: headers(TYPES['.json']) });

  async function file(dir, rel) {
    const root = path.resolve(dir);
    const full = path.resolve(root, rel);
    if (!full.startsWith(root + path.sep)) return notFound();
    const type = TYPES[path.extname(full).toLowerCase()];
    if (!type) return notFound();
    try {
      return new Response(await fs.readFile(full), { headers: headers(type) });
    } catch {
      return notFound();
    }
  }

  async function handle(request) {
    let url;
    let route;
    try {
      url = new URL(request.url);
      route = decodeURIComponent(url.pathname);
    } catch {
      return notFound();
    }
    if (route.startsWith('/assets/')) return file(path.join(dirs.pages, 'assets'), route.slice(8));
    if (route.startsWith('/shared/')) return file(dirs.shared, route.slice(8));
    if (route.startsWith('/fonts/')) return file(dirs.fonts, route.slice(7));
    try {
      if (url.host === 'home' && route === '/data.json') return json({ ...(await chain.home()), version });
      if (url.host === 'name' && route.endsWith('.qu.json')) return json(await chain.name(route.slice(1, -'.qu.json'.length)));
    } catch {
      // The pages show their own message; what went wrong inside the browser stays there.
      return json({ error: 'unavailable' }, 502);
    }
    // Any other address of a known page shows that page; an unknown page shows the home page.
    return file(dirs.pages, PAGES[url.host] ?? PAGES.home);
  }

  return { handle };
}

module.exports = { createInternal, CSP };

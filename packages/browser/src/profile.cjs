// What the browser keeps between runs, in its own data folder: settings, the history of normal windows and bookmarks.
// Each is a JSON file readable only by the user. History is written a moment after a visit, not on every page.
// Private and Tor windows never write anything here; main.cjs only records visits of normal windows.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_HISTORY = 5000;
const MAX_BOOKMARKS = 2000;
const MAX_URL = 4096;
const MAX_TITLE = 300;

const DEFAULT_SETTINGS = {
  theme: 'light',
  language: 'en',            // English unless the user picks another language, whatever the computer's language
  bookmarksBar: true,
  autoUpdateCheck: true,     // look for a new version on GitHub now and then; installing always needs a click
  proxy: { mode: 'direct', type: 'socks5', host: '', port: 0, user: '' },
};
// The first start: the network's own sites, so the bookmarks bar shows what it is for.
const FIRST_BOOKMARKS = [
  { url: 'https://explorer.quinvium.com/', title: 'Quinvium Explorer' },
  { url: 'https://quinvium.com/', title: 'Quinvium' },
];

function writeAtomic(file, text) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/**
 * @param {{dir: string, now?: () => number, delay?: number, write?: (file: string, text: string) => void,
 *   onError?: (error: Error) => void}} options onError hears about writes that failed where no one waits for them
 */
function createProfile({ dir, now = Date.now, delay = 1500, write = writeAtomic, onError = (e) => console.error('Profile not saved:', e.message) }) {
  const file = (name) => path.join(dir, name);
  const read = (name, fallback) => {
    try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { return fallback; }
  };
  const exists = (name) => fs.existsSync(file(name));

  // ---- settings ----
  let settings = read('settings.json', {});
  const settingsApi = {
    get() {
      return { ...DEFAULT_SETTINGS, ...settings, proxy: { ...DEFAULT_SETTINGS.proxy, ...(settings.proxy ?? {}) } };
    },
    set(change) {
      settings = { ...settings, ...change };
      write(file('settings.json'), JSON.stringify(settings, null, 1));
      return settingsApi.get();
    },
  };

  // ---- history: newest last in the file, newest first in answers ----
  let history = read('history.json', []);
  if (!Array.isArray(history)) history = [];
  history = history.filter((h) => h && typeof h.url === 'string' && Number.isFinite(h.time) && Number.isInteger(h.id));
  let nextVisit = history.reduce((m, h) => Math.max(m, h.id), 0) + 1;
  let timer = null;
  const saveHistory = () => {
    timer = null;
    write(file('history.json'), JSON.stringify(history));
  };
  const historyChanged = () => {
    if (history.length > MAX_HISTORY) history = history.slice(history.length - MAX_HISTORY);
    if (!timer) {
      // A failed write on the timer must not stop the browser; the next change writes everything again.
      timer = setTimeout(() => { try { saveHistory(); } catch (e) { onError(e); } }, delay);
      timer.unref?.();
    }
  };

  const historyApi = {
    /** A visit: the same address as the newest visit only moves that visit to now. Returns the visit's id. */
    visit(url, title = '') {
      const u = clip(url, MAX_URL);
      if (!u) return null;
      const last = history[history.length - 1];
      if (last && last.url === u) {
        last.time = now();
        if (title) last.title = clip(title, MAX_TITLE);
        historyChanged();
        return last.id;
      }
      const entry = { id: nextVisit++, url: u, title: clip(title, MAX_TITLE), time: now() };
      history.push(entry);
      historyChanged();
      return entry.id;
    },
    retitle(id, title) {
      const entry = history.find((h) => h.id === id);
      if (!entry || !title) return;
      entry.title = clip(title, MAX_TITLE);
      historyChanged();
    },
    /** Newest first; `query` matches the title or the address; `before` (a time) pages back. */
    list({ query = '', before = Infinity, limit = 200 } = {}) {
      const q = String(query).toLowerCase().trim();
      const items = [];
      for (let i = history.length - 1; i >= 0 && items.length <= limit; i -= 1) {
        const h = history[i];
        if (h.time >= before) continue;
        if (q && !h.url.toLowerCase().includes(q) && !h.title.toLowerCase().includes(q)) continue;
        items.push({ ...h });
      }
      const more = items.length > limit;
      return { items: items.slice(0, limit), more };
    },
    remove(ids) {
      const drop = new Set([ids].flat().map(Number));
      history = history.filter((h) => !drop.has(h.id));
      historyChanged();
    },
    /** Deletes visits from `since` (a time) until now; 0 deletes everything. Throws if the file cannot be written. */
    clear(since = 0) {
      history = history.filter((h) => h.time < since);
      if (timer) clearTimeout(timer);
      saveHistory();
    },
    get size() { return history.length; },
  };

  // ---- bookmarks, in the order of the bookmarks bar ----
  let bookmarks = exists('bookmarks.json') ? read('bookmarks.json', []) : null;
  let nextBookmark = 1;
  const saveBookmarks = () => write(file('bookmarks.json'), JSON.stringify(bookmarks, null, 1));
  if (!Array.isArray(bookmarks)) {
    bookmarks = FIRST_BOOKMARKS.map((b) => ({ id: nextBookmark++, url: b.url, title: b.title, added: now() }));
    try { saveBookmarks(); } catch (e) { onError(e); }   // a read-only folder must not stop the browser from starting
  }
  bookmarks = bookmarks.filter((b) => b && typeof b.url === 'string' && Number.isInteger(b.id));
  nextBookmark = bookmarks.reduce((m, b) => Math.max(m, b.id), 0) + 1;

  const bookmarksApi = {
    list: () => bookmarks.map((b) => ({ ...b })),
    find: (url) => bookmarks.find((b) => b.url === url) ?? null,
    add({ url, title, icon = null }) {
      const u = clip(url, MAX_URL);
      if (!u) return null;
      const found = bookmarksApi.find(u);
      if (found) return { ...found };
      if (bookmarks.length >= MAX_BOOKMARKS) return null;
      const b = { id: nextBookmark++, url: u, title: clip(title, MAX_TITLE) || u, added: now() };
      // The site's icon as the browser fetched it (a small data: image), so the bar needs no network.
      if (typeof icon === 'string' && icon.length <= 40_000 && /^data:image\/(png|x-icon|vnd\.microsoft\.icon|gif|webp|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(icon)) b.icon = icon;
      bookmarks.push(b);
      saveBookmarks();
      return { ...b };
    },
    update(id, { title, url } = {}) {
      const b = bookmarks.find((x) => x.id === Number(id));
      if (!b) return null;
      if (title !== undefined) b.title = clip(title, MAX_TITLE) || b.url;
      if (url !== undefined && clip(url, MAX_URL)) b.url = clip(url, MAX_URL);
      saveBookmarks();
      return { ...b };
    },
    remove(id) {
      const before = bookmarks.length;
      bookmarks = bookmarks.filter((b) => b.id !== Number(id));
      if (bookmarks.length !== before) saveBookmarks();
      return bookmarks.length !== before;
    },
    move(id, to) {
      const from = bookmarks.findIndex((b) => b.id === Number(id));
      if (from < 0) return false;
      const [b] = bookmarks.splice(from, 1);
      bookmarks.splice(Math.max(0, Math.min(bookmarks.length, Number(to) || 0)), 0, b);
      saveBookmarks();
      return true;
    },
  };

  return {
    settings: settingsApi,
    history: historyApi,
    bookmarks: bookmarksApi,
    /** Writes what is still waiting (history), for quitting. */
    flush() {
      if (timer) { clearTimeout(timer); saveHistory(); }
    },
  };
}

module.exports = { createProfile, DEFAULT_SETTINGS, FIRST_BOOKMARKS, MAX_HISTORY };

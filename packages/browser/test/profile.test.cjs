'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createProfile, DEFAULT_SETTINGS, FIRST_BOOKMARKS, MAX_HISTORY } = require('../src/profile.cjs');

const POSIX = process.platform !== 'win32';
function tmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qb-profile-'));
  test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function setup(options = {}) {
  const dir = options.dir ?? tmp();
  let clock = options.start ?? 1_700_000_000_000;
  const profile = createProfile({ dir, now: () => clock, delay: 20, ...options });
  return { dir, profile, tick: (ms = 1000) => { clock += ms; return clock; }, now: () => clock };
}
const readJson = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = `data:image/png;base64,${Buffer.from('png').toString('base64')}`;

test('the first start: default settings and the network\'s own sites as bookmarks, files only for the user', () => {
  const { dir, profile } = setup();
  assert.deepEqual(profile.settings.get(), DEFAULT_SETTINGS);
  assert.equal(profile.settings.get().proxy.mode, 'direct', 'the connection is direct until the user chooses');
  assert.deepEqual(profile.bookmarks.list().map((b) => [b.id, b.url, b.title]), FIRST_BOOKMARKS.map((b, i) => [i + 1, b.url, b.title]));
  assert.deepEqual(readJson(dir, 'bookmarks.json').map((b) => b.url), FIRST_BOOKMARKS.map((b) => b.url));
  assert.equal(fs.existsSync(path.join(dir, 'settings.json')), false, 'settings are written when changed');
  if (POSIX) assert.equal(fs.statSync(path.join(dir, 'bookmarks.json')).mode & 0o777, 0o600);
  assert.equal(profile.history.size, 0);
  // Bookmarks the user deleted do not come back.
  for (const b of profile.bookmarks.list()) profile.bookmarks.remove(b.id);
  assert.deepEqual(setup({ dir }).profile.bookmarks.list(), []);
});

test('settings: changes are kept, the proxy keeps its defaults for what is not set', () => {
  const { dir, profile } = setup();
  const next = profile.settings.set({ theme: 'dark', proxy: { mode: 'tor' } });
  assert.equal(next.theme, 'dark');
  assert.deepEqual(next.proxy, { ...DEFAULT_SETTINGS.proxy, mode: 'tor' });
  assert.equal(next.bookmarksBar, true);
  if (POSIX) assert.equal(fs.statSync(path.join(dir, 'settings.json')).mode & 0o777, 0o600);
  const again = setup({ dir }).profile.settings.get();
  assert.equal(again.theme, 'dark');
  assert.equal(again.proxy.mode, 'tor');
  assert.equal(again.proxy.type, 'socks5');
  // A damaged file is not a reason not to start.
  fs.writeFileSync(path.join(dir, 'settings.json'), '{ damaged');
  fs.writeFileSync(path.join(dir, 'history.json'), '"not a list"');
  fs.writeFileSync(path.join(dir, 'bookmarks.json'), '[{"id":1,"url":"https://a.example/","title":"A"},{"url":3},null,{"id":"2","url":"x"}]');
  const damaged = setup({ dir }).profile;
  assert.deepEqual(damaged.settings.get(), DEFAULT_SETTINGS);
  assert.equal(damaged.history.size, 0);
  assert.deepEqual(damaged.bookmarks.list().map((b) => b.url), ['https://a.example/']);
  assert.equal(damaged.bookmarks.add({ url: 'https://b.example/', title: 'B' }).id, 2);
});

test('history: newest first, a reload is one visit, titles come later, search and pages', () => {
  const { profile, tick } = setup();
  const a = profile.history.visit('https://a.example/', 'A');
  tick();
  const again = profile.history.visit('https://a.example/', '');
  assert.equal(again, a, 'the same address as the newest visit only moves it');
  tick();
  const b = profile.history.visit('https://b.example/path?q=1');
  profile.history.retitle(b, '  Bee\n  page  ');
  tick();
  profile.history.visit('https://a.example/', 'A again');
  const { items, more } = profile.history.list();
  assert.equal(more, false);
  assert.deepEqual(items.map((h) => [h.url, h.title]), [['https://a.example/', 'A again'], ['https://b.example/path?q=1', 'Bee page'], ['https://a.example/', 'A']]);
  assert.ok(items[0].time > items[1].time && items[1].time > items[2].time);
  assert.equal(profile.history.size, 3);

  assert.deepEqual(profile.history.list({ query: 'BEE' }).items.map((h) => h.id), [b]);
  assert.deepEqual(profile.history.list({ query: 'q=1' }).items.map((h) => h.id), [b]);
  const first = profile.history.list({ limit: 2 });
  assert.equal(first.items.length, 2);
  assert.equal(first.more, true);
  const rest = profile.history.list({ before: first.items[1].time, limit: 2 });
  assert.deepEqual(rest.items.map((h) => h.id), [a]);
  assert.equal(rest.more, false);
  assert.equal(profile.history.visit('   '), null);
  // Answers are copies: changing them changes nothing.
  items[0].url = 'https://changed.example/';
  assert.equal(profile.history.list().items[0].url, 'https://a.example/');
  profile.flush();
});

test('history: written a moment later, at once on quitting, limited to the newest visits', async () => {
  const { dir, profile } = setup();
  profile.history.visit('https://a.example/', 'A');
  assert.equal(fs.existsSync(path.join(dir, 'history.json')), false, 'not on every page');
  await wait(60);
  assert.deepEqual(readJson(dir, 'history.json').map((h) => h.url), ['https://a.example/']);
  if (POSIX) assert.equal(fs.statSync(path.join(dir, 'history.json')).mode & 0o777, 0o600);
  profile.history.visit('https://b.example/', 'B');
  profile.flush();
  assert.deepEqual(readJson(dir, 'history.json').map((h) => h.url), ['https://a.example/', 'https://b.example/']);

  const big = setup({ delay: 10_000 });
  for (let i = 0; i < MAX_HISTORY + 5; i += 1) big.profile.history.visit(`https://site.example/${i}`);
  assert.equal(big.profile.history.size, MAX_HISTORY);
  big.profile.flush();
  const saved = readJson(big.dir, 'history.json');
  assert.equal(saved.length, MAX_HISTORY);
  assert.equal(saved[0].url, 'https://site.example/5', 'the oldest visits go first');
  // Ids keep growing after a restart, so a deleted visit's id is never reused.
  const next = setup({ dir: big.dir });
  const id = next.profile.history.visit('https://new.example/');
  assert.equal(id, MAX_HISTORY + 6);
  next.profile.flush();
});

test('writes that fail where no one waits are reported, not thrown; clearing history that cannot be written throws', async () => {
  const errors = [];
  let fail = true;
  const write = (file, text) => { if (fail) throw new Error('disk full'); fs.writeFileSync(file, text); };
  const { dir, profile } = setup({ write, onError: (e) => errors.push(e.message) });
  assert.equal(profile.bookmarks.list().length, FIRST_BOOKMARKS.length, 'the first bookmarks, though they could not be written');
  profile.history.visit('https://a.example/');
  await wait(60);
  assert.deepEqual(errors, ['disk full', 'disk full']);
  assert.throws(() => profile.history.clear(0), /disk full/);
  fail = false;
  profile.history.visit('https://b.example/');
  profile.flush();
  assert.deepEqual(readJson(dir, 'history.json').map((h) => h.url), ['https://b.example/']);
});

test('history: deleting visits, the last hour or everything', () => {
  const { dir, profile, tick, now } = setup();
  const ids = [];
  for (let i = 0; i < 5; i += 1) { ids.push(profile.history.visit(`https://s${i}.example/`)); tick(30 * 60_000); }
  profile.history.remove(ids[1]);
  profile.history.remove([String(ids[2]), ids[3]]);
  assert.deepEqual(profile.history.list().items.map((h) => h.id), [ids[4], ids[0]]);
  profile.history.clear(now() - 60 * 60_000);
  assert.deepEqual(profile.history.list().items.map((h) => h.id), [ids[0]]);
  assert.deepEqual(readJson(dir, 'history.json').map((h) => h.id), [ids[0]], 'clearing is written at once');
  profile.history.clear(0);
  assert.equal(profile.history.size, 0);
  assert.deepEqual(readJson(dir, 'history.json'), []);
  assert.deepEqual(setup({ dir }).profile.history.list().items, []);
});

test('bookmarks: add once, the site\'s icon only as a small image, edit, delete and order', () => {
  const { dir, profile } = setup();
  const b = profile.bookmarks.add({ url: 'https://c.example/', title: '  Cee\tsite ', icon: PNG });
  assert.equal(b.id, 3);
  assert.equal(b.title, 'Cee site');
  assert.equal(b.icon, PNG);
  assert.deepEqual(profile.bookmarks.add({ url: 'https://c.example/', title: 'Other' }), b, 'an address is bookmarked once');
  assert.equal(profile.bookmarks.find('https://c.example/').id, b.id);
  assert.equal(profile.bookmarks.find('https://none.example/'), null);
  assert.equal(profile.bookmarks.add({ url: 'https://untitled.example/' }).title, 'https://untitled.example/');
  assert.equal(profile.bookmarks.add({ url: '' }), null);

  for (const icon of ['https://evil.example/icon.png', 'data:text/html;base64,PHNjcmlwdD4=', `data:image/png;base64,${'A'.repeat(40_001)}`, 'data:image/png;base64,abc def', 42]) {
    const x = profile.bookmarks.add({ url: `https://icon${String(icon).length}.example/`, icon });
    assert.equal(x.icon, undefined, String(icon).slice(0, 40));
  }

  assert.equal(profile.bookmarks.update(b.id, { title: 'C' }).title, 'C');
  assert.equal(profile.bookmarks.update(b.id, { title: ' ' }).title, 'https://c.example/', 'an empty name shows the address');
  assert.equal(profile.bookmarks.update(b.id, { url: 'https://c2.example/' }).url, 'https://c2.example/');
  assert.equal(profile.bookmarks.update(b.id, { url: '' }).url, 'https://c2.example/', 'an address cannot be emptied');
  assert.equal(profile.bookmarks.update(999, { title: 'x' }), null);

  const order = () => profile.bookmarks.list().map((x) => x.id);
  const start = order();
  assert.equal(profile.bookmarks.move(b.id, 0), true);
  assert.deepEqual(order(), [b.id, ...start.filter((id) => id !== b.id)]);
  profile.bookmarks.move(String(b.id), 999);
  assert.equal(order().at(-1), b.id);
  profile.bookmarks.move(b.id, -5);
  assert.equal(order()[0], b.id);
  assert.equal(profile.bookmarks.move(999, 0), false);

  assert.equal(profile.bookmarks.remove(String(b.id)), true);
  assert.equal(profile.bookmarks.remove(b.id), false);
  assert.equal(profile.bookmarks.find('https://c2.example/'), null);
  assert.deepEqual(readJson(dir, 'bookmarks.json').map((x) => x.id), order(), 'every change is written');
});

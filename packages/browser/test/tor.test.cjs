'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const {
  createTor, platformOf, findBundle, bootstrapOf, torrc, untar, extract, probeSocks, compareVersions, TOR_KEY, KEY_URLS, DIST, AUS,
} = require('../src/tor.cjs');

const POSIX = process.platform !== 'win32';
const fixtures = path.join(__dirname, 'fixtures', 'openpgp');
const fixture = (name) => fs.readFileSync(path.join(fixtures, name));
const FPR = Object.fromEntries(fs.readFileSync(path.join(fixtures, 'fingerprints.txt'), 'utf8').trim().split('\n').map((l) => l.split(' ')));
// The stand-in Expert Bundle (tor/tor and data/geoip), signed by the RSA test key's subkey.
const BUNDLE = fixture('bundle.tar.gz');
const KEY = { fingerprint: FPR.rsa, urls: ['https://keys.test/rsa'] };
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

function tmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qb-tor-'));
  test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function touch(file, mode = 0o755) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '#!/bin/sh\n', { mode });
  return file;
}

// ---- fakes: the network, tor processes, codesign --------------------------------------------------------------
function fakeFetch(routes) {
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    const r = routes[url];
    if (r instanceof Error) throw r;
    if (r === undefined) return new Response('not found', { status: 404 });
    const buf = Buffer.isBuffer(r) ? r : Buffer.from(typeof r === 'string' ? r : JSON.stringify(r));
    return new Response(buf, { status: 200, headers: { 'content-length': String(buf.length) } });
  };
  return { fetch, calls };
}
const noNetwork = () => fakeFetch(new Proxy({}, { get: () => new Error('no network in this test') }));

const LOG = (n) => `Dec 12 09:00:00.000 [notice] Bootstrapped ${n}% (conn): Connecting to a relay\n`;
const connects = (child) => { child.stdout.write(LOG(5)); child.stdout.write(`${LOG(50).trim()}\r\n`); child.stderr.write(LOG(100)); };
const exits = (code) => (child) => { child.stderr.write('[warn] Could not bind to 127.0.0.1\n'); child.emit('exit', code); };
const silent = () => {};

function fakeSpawn(...scripts) {
  const calls = [];
  const spawn = (bin, args, opts) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.killed = false;
    child.kill = () => { child.killed = true; setImmediate(() => child.emit('exit', null)); return true; };
    calls.push({ bin, args, opts, child });
    const script = scripts[Math.min(calls.length, scripts.length) - 1] ?? connects;
    setImmediate(() => script(child));
    return child;
  };
  return { spawn, calls };
}

function setup({ routes = {}, fetch, scripts = [], ...options } = {}) {
  const dir = options.dir ?? tmp();
  const home = options.home ?? tmp();
  const net = fetch ?? fakeFetch(routes);
  const sp = fakeSpawn(...scripts);
  const states = [];
  const logs = [];
  const probed = [];
  const tor = createTor({
    dir,
    home,
    fetch: net.fetch,
    platform: 'linux',
    arch: 'x64',
    env: { PATH: '' },
    spawn: sp.spawn,
    pid: 4242,
    probe: async (port) => { probed.push(port); return false; },
    log: (m) => logs.push(m),
    key: KEY,
    systemPaths: [],
    ...options,
  });
  tor.onChange((s) => { if (states[states.length - 1] !== s.state) states.push(s.state); });
  return { tor, dir, home, fetch: net, spawn: sp, states, logs, probed };
}

// The Tor Project's files for one version, as the browser downloads them.
function release(version, { bundle = BUNDLE, signature = fixture('bundle.tar.gz.asc'), sums } = {}) {
  const file = `tor-expert-bundle-linux-x86_64-${version}.tar.gz`;
  const folder = `${DIST}${version}/`;
  return {
    [`${folder}sha256sums-signed-build.txt`]: sums ?? [
      `${sha256('browser')}  tor-browser-linux-x86_64-${version}.tar.xz`,
      `${sha256('macos')}  tor-expert-bundle-macos-x86_64-${version}.tar.gz`,
      `${sha256(bundle)}  ${file}`,
      '',
    ].join('\n'),
    [`${folder}${file}`]: bundle,
    [`${folder}${file}.asc`]: signature,
    'https://keys.test/rsa': fixture('key.rsa.pgp'),
  };
}
const latest = (version) => ({ [`${AUS}download-linux-x86_64.json`]: { version, binary: 'ignored' } });

// ---- small parts --------------------------------------------------------------------------------------------
test('the Tor Project\'s names for this computer', () => {
  assert.deepEqual(platformOf('darwin', 'arm64'), { os: 'macos', arch: 'aarch64' });
  assert.deepEqual(platformOf('darwin', 'x64'), { os: 'macos', arch: 'x86_64' });
  assert.deepEqual(platformOf('win32', 'x64'), { os: 'windows', arch: 'x86_64' });
  assert.deepEqual(platformOf('win32', 'arm64'), { os: 'windows', arch: 'x86_64' }, 'Windows on Arm runs the x86_64 build');
  assert.deepEqual(platformOf('win32', 'ia32'), { os: 'windows', arch: 'i686' });
  assert.deepEqual(platformOf('linux', 'x64'), { os: 'linux', arch: 'x86_64' });
  assert.equal(platformOf('linux', 'arm64'), null);
  assert.equal(platformOf('freebsd', 'x64'), null);
  assert.equal(platformOf('linux', 'riscv64'), null);
});

test('versions, the bundle in the checksum list and tor\'s progress', () => {
  assert.ok(compareVersions('15.0.10', '15.0.9') > 0);
  assert.ok(compareVersions('14.5.9', '15.0') < 0);
  assert.equal(compareVersions('15.0', '15.0.0'), 0);

  const plat = { os: 'linux', arch: 'x86_64' };
  const sums = [
    `${'a'.repeat(64)}  tor-browser-linux-x86_64-15.0.3.tar.xz`,
    `${'B'.repeat(64)} *tor-expert-bundle-linux-x86_64-15.0.3.tar.gz`,
    `${'c'.repeat(64)}  tor-expert-bundle-linux-i686-15.0.3.tar.gz`,
  ].join('\r\n');
  assert.deepEqual(findBundle(sums, '15.0.3', plat), { file: 'tor-expert-bundle-linux-x86_64-15.0.3.tar.gz', sha256: 'b'.repeat(64) });
  // A differently named version (as in 15.0.3-build2) is found by its platform.
  assert.deepEqual(findBundle(sums, '15.0.4', plat)?.file, 'tor-expert-bundle-linux-x86_64-15.0.3.tar.gz');
  assert.equal(findBundle(sums, '15.0.3', { os: 'windows', arch: 'x86_64' }), null);
  assert.equal(findBundle(`${'d'.repeat(63)}  tor-expert-bundle-linux-x86_64-15.0.3.tar.gz`, '15.0.3', plat), null, 'not a SHA-256');

  assert.equal(bootstrapOf('Dec 12 09:00:00.000 [notice] Bootstrapped 45% (loading_descriptors): Loading relay descriptors'), 45);
  assert.equal(bootstrapOf('[notice] Bootstrapped 100% (done): Done'), 100);
  assert.equal(bootstrapOf('Bootstrapped 140%'), 100);
  assert.equal(bootstrapOf('[notice] Opening Socks listener on 127.0.0.1:9150'), null);
});

test('torrc: tor\'s own port, data folder and owner; paths are quoted', () => {
  const rc = torrc({ port: 39123, dataDir: 'C:\\Users\\Jan "J"\\Tor\\data', pid: 77 });
  assert.match(rc, /^SocksPort 127\.0\.0\.1:39123$/m);
  assert.match(rc, /^DataDirectory "C:\\\\Users\\\\Jan \\"J\\"\\\\Tor\\\\data"$/m);
  assert.match(rc, /^__OwningControllerProcess 77$/m);
  assert.match(rc, /^ClientOnly 1$/m);
  assert.doesNotMatch(rc, /GeoIP/);
  assert.doesNotMatch(rc, /ControlPort|ORPort|ExitRelay 1/, 'only a client: no control port, never a relay');
  const geo = torrc({ port: 1, dataDir: '/d', pid: 1, geoip: '/t/geoip', geoip6: '/t/geoip6' });
  assert.match(geo, /^GeoIPFile "\/t\/geoip"$/m);
  assert.match(geo, /^GeoIPv6File "\/t\/geoip6"$/m);
});

test('the pinned key is the Tor Browser developers\' key, fetched from the Tor Project first', () => {
  assert.equal(TOR_KEY, 'EF6E286DDA85EA2A4BA7DE684E2C6E8793298290');
  assert.match(KEY_URLS[0], /^https:\/\/openpgpkey\.torproject\.org\/\.well-known\/openpgpkey\/torproject\.org\/hu\//);
  assert.ok(KEY_URLS.every((u) => u.startsWith('https://')));
  assert.ok(DIST.startsWith('https://dist.torproject.org/') && AUS.startsWith('https://aus1.torproject.org/'));
});

// ---- the archive reader -------------------------------------------------------------------------------------
function header(name, { size = 0, type = '0', mode = 0o644, link = '', prefix = '' } = {}) {
  const h = Buffer.alloc(512);
  h.write(name, 0, 100, 'utf8');
  h.write(`${mode.toString(8).padStart(7, '0')}\0`, 100, 8, 'latin1');
  h.write('0000000\0', 108, 8, 'latin1');
  h.write('0000000\0', 116, 8, 'latin1');
  h.write(`${size.toString(8).padStart(11, '0')}\0`, 124, 12, 'latin1');
  h.write('00000000000\0', 136, 12, 'latin1');
  h.write('        ', 148, 8, 'latin1');
  h.write(type, 156, 1, 'latin1');
  h.write(link, 157, 100, 'utf8');
  h.write('ustar\0', 257, 6, 'latin1');
  h.write('00', 263, 2, 'latin1');
  h.write(prefix, 345, 155, 'utf8');
  let sum = 0;
  for (const b of h) sum += b;
  h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'latin1');
  return h;
}
function entry(name, data = '', options = {}) {
  const body = Buffer.from(data);
  return Buffer.concat([header(name, { ...options, size: body.length }), body, Buffer.alloc((512 - (body.length % 512)) % 512)]);
}
function paxRecord(key, value) {
  const rest = ` ${key}=${value}\n`;
  for (let digits = 1; ; digits += 1) if (String(rest.length + digits).length === digits) return `${rest.length + digits}${rest}`;
}
const tarball = (...entries) => zlib.gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
const exists = (p) => fs.existsSync(p);

test('the bundle is unpacked with its folders and the program\'s mode', async () => {
  const entries = untar(BUNDLE);
  assert.deepEqual(entries.map((e) => [e.name, e.type]), [['tor/', '5'], ['tor/tor', '0'], ['data/', '5'], ['data/geoip', '0']]);
  assert.equal(entries[1].mode, 0o755);
  assert.equal(entries[1].data.toString(), '#!/bin/sh\necho tor\n');
  const root = tmp();
  await extract(BUNDLE, root);
  assert.equal(fs.readFileSync(path.join(root, 'data', 'geoip'), 'utf8'), 'geoip\n');
  if (POSIX) {
    assert.equal(fs.statSync(path.join(root, 'tor', 'tor')).mode & 0o777, 0o755);
    assert.equal(fs.statSync(path.join(root, 'data', 'geoip')).mode & 0o111, 0);
  }
});

test('long names: GNU long names, pax paths and the ustar prefix', async () => {
  const long = `tor/${'x'.repeat(120)}/tor`;
  const gz = tarball(
    entry('././@LongLink', `${long}\0`, { type: 'L' }),
    entry(long.slice(0, 99), 'gnu'),
    entry('PaxHeaders/a', paxRecord('path', 'pax/é/name.txt'), { type: 'x' }),
    entry('short-name-ignored', 'pax'),
    entry('pax/global', paxRecord('comment', 'x'), { type: 'g' }),
    entry('name.txt', 'prefix', { prefix: 'deep/folder' }),
    entry('hard', '', { type: '1', link: 'name.txt' }),
  );
  assert.deepEqual(untar(gz).map((e) => e.name), [long, 'pax/é/name.txt', 'deep/folder/name.txt', 'hard']);
  const root = tmp();
  await extract(gz, root);
  assert.equal(fs.readFileSync(path.join(root, ...long.split('/')), 'utf8'), 'gnu');
  assert.equal(fs.readFileSync(path.join(root, 'pax', 'é', 'name.txt'), 'utf8'), 'pax');
  assert.equal(fs.readFileSync(path.join(root, 'deep', 'folder', 'name.txt'), 'utf8'), 'prefix');
  assert.equal(exists(path.join(root, 'hard')), false, 'hard links are left out');
  assert.equal(exists(path.join(root, 'short-name-ignored')), false);
});

test('an archive cannot write outside its folder', async () => {
  const base = tmp();
  const root = path.join(base, 'root');
  fs.mkdirSync(root);
  for (const name of ['../evil', 'tor/../../evil', '/tmp/evil', 'C:/evil', 'tor\\..\\evil', '..']) {
    await assert.rejects(extract(tarball(entry(name, 'x')), root), /Unsafe path/, name);
  }
  await assert.rejects(extract(tarball(entry('PaxHeaders/a', paxRecord('path', '../evil'), { type: 'x' }), entry('fine', 'x')), root), /Unsafe path/);
  await assert.rejects(extract(tarball(entry('tor/', '', { type: '5' }), entry('tor/out', '', { type: '2', link: '../../evil' })), root), /Unsafe link/);
  await assert.rejects(extract(tarball(entry('abs', '', { type: '2', link: '/etc/passwd' })), root), /Unsafe link/);
  assert.equal(exists(path.join(base, 'evil')), false);
  assert.deepEqual(fs.readdirSync(base), ['root']);
  if (POSIX) {
    // A link that stays inside is written as a relative link.
    const ok = path.join(base, 'ok');
    await extract(tarball(entry('tor/tor', 'x', { mode: 0o755 }), entry('bin/tor', '', { type: '2', link: '../tor/tor' })), ok);
    assert.equal(fs.readlinkSync(path.join(ok, 'bin', 'tor')), path.join('..', 'tor', 'tor'));
  }
});

test('damaged and cut archives are refused', () => {
  const good = Buffer.concat([entry('a', 'hello'), Buffer.alloc(1024)]);
  const damaged = Buffer.from(good);
  damaged[0] = 'b'.charCodeAt(0);
  assert.throws(() => untar(zlib.gzipSync(damaged)), /Damaged tar header/);
  assert.throws(() => untar(zlib.gzipSync(good.subarray(0, 514))), /Truncated/);
  assert.throws(() => untar(Buffer.from('not gzip')));
});

// ---- is a Tor already running? ------------------------------------------------------------------------------
function server(onConnection) {
  return new Promise((resolve) => {
    const srv = net.createServer(onConnection);
    srv.listen(0, '127.0.0.1', () => {
      test.after(() => srv.close());
      resolve(srv.address().port);
    });
  });
}

test('a SOCKS5 server must answer the greeting with "no authentication"', async () => {
  const socks = await server((s) => s.once('data', (d) => s.end(Buffer.from(d[0] === 5 && d[1] >= 1 ? [5, 0] : [0]))));
  const password = await server((s) => s.once('data', () => s.end(Buffer.from([5, 0xff]))));
  const web = await server((s) => s.once('data', () => s.end('HTTP/1.1 400 Bad Request\r\n\r\n')));
  const closed = await server((s) => s.destroy());
  const mute = await server(() => {});
  const free = await new Promise((resolve) => {
    const srv = net.createServer().listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
  assert.equal(await probeSocks(socks), true);
  assert.equal(await probeSocks(password), false);
  assert.equal(await probeSocks(web), false);
  assert.equal(await probeSocks(closed), false);
  assert.equal(await probeSocks(mute, 100), false);
  assert.equal(await probeSocks(free), false);
});

// ---- starting tor ------------------------------------------------------------------------------------------
test('download: the Expert Bundle is checked against the pinned key and the checksum list, unpacked and started', async () => {
  const s = setup({ routes: { ...latest('15.0.3'), ...release('15.0.3') } });
  const progress = [];
  s.tor.onChange((st) => progress.push(st.progress));
  const port = await s.tor.start();
  assert.equal(typeof port, 'number');
  assert.deepEqual(s.tor.status(), { state: 'ready', progress: 100, source: 'download', port, error: null, detail: null, version: '15.0.3' });
  assert.deepEqual(s.states, ['starting', 'downloading', 'verifying', 'starting', 'ready']);
  assert.ok(progress.includes(50) && progress.includes(100), 'tor\'s progress is reported');

  // What was downloaded, in order; the version came from the first update file.
  assert.deepEqual(s.fetch.calls, [
    `${AUS}download-linux-x86_64.json`,
    `${DIST}15.0.3/sha256sums-signed-build.txt`,
    `${DIST}15.0.3/tor-expert-bundle-linux-x86_64-15.0.3.tar.gz`,
    `${DIST}15.0.3/tor-expert-bundle-linux-x86_64-15.0.3.tar.gz.asc`,
    'https://keys.test/rsa',
  ]);

  // The program, its own torrc and its libraries.
  const bin = path.join(s.dir, 'tor-15.0.3', 'tor', 'tor');
  assert.equal(s.spawn.calls.length, 1);
  const { bin: started, args, opts } = s.spawn.calls[0];
  assert.equal(started, bin);
  if (POSIX) assert.equal(fs.statSync(bin).mode & 0o111, 0o111);
  assert.deepEqual(args, ['-f', path.join(s.dir, 'torrc'), '--defaults-torrc', path.join(s.dir, 'torrc-defaults')]);
  assert.equal(opts.env.LD_LIBRARY_PATH, path.dirname(bin));
  assert.equal(opts.env.PATH, '');
  assert.equal(fs.readFileSync(path.join(s.dir, 'torrc-defaults'), 'utf8'), '', 'tor\'s own defaults file is not used');
  const rc = fs.readFileSync(path.join(s.dir, 'torrc'), 'utf8');
  assert.match(rc, new RegExp(`^SocksPort 127\\.0\\.0\\.1:${port}$`, 'm'));
  assert.match(rc, /^__OwningControllerProcess 4242$/m);
  assert.ok(rc.includes(`GeoIPFile "${path.join(s.dir, 'tor-15.0.3', 'data', 'geoip').replace(/\\/g, '\\\\')}"`));
  assert.ok(rc.includes(`DataDirectory "${path.join(s.dir, 'data').replace(/\\/g, '\\\\')}"`));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(s.dir, 'bundle.json'), 'utf8')), { version: '15.0.3', folder: 'tor-15.0.3', bin: 'tor/tor' });
  assert.deepEqual(fs.readdirSync(s.dir).sort(), ['bundle.json', 'data', 'tor-15.0.3', 'torrc', 'torrc-defaults']);
  assert.ok(s.logs.includes('Tor 15.0.3 downloaded and verified'));

  // The next start of the browser uses the download without the network.
  const again = setup({ dir: s.dir, fetch: noNetwork() });
  await again.tor.start();
  assert.equal(again.tor.status().source, 'download');
  assert.equal(again.tor.status().version, '15.0.3');
  assert.equal(again.spawn.calls[0].bin, bin);
  assert.deepEqual(again.fetch.calls, []);
});

test('a download that is not signed by the pinned key, or does not match the checksum, is thrown away', async () => {
  const cases = {
    'signed by another key': release('15.0.3', { signature: fixture('data.ed.asc') }),
    'a signature of other data': release('15.0.3', { signature: fixture('data.rsa.asc') }),
    // The checksum list is changed to match changed data, but the signature is of the original.
    changed: (() => {
      const changed = Buffer.from(BUNDLE);
      changed[changed.length - 5] ^= 1;
      return release('15.0.3', { bundle: changed });
    })(),
    'another checksum': release('15.0.3', { sums: `${sha256('else')}  tor-expert-bundle-linux-x86_64-15.0.3.tar.gz\n` }),
    'a key that is not the pinned one': { ...release('15.0.3'), 'https://keys.test/rsa': fixture('key.ed.pgp') },
  };
  for (const [name, files] of Object.entries(cases)) {
    const s = setup({ routes: { ...latest('15.0.3'), ...files } });
    await assert.rejects(s.tor.start(), (e) => e.code === 'signature', name);
    const st = s.tor.status();
    assert.equal(st.state, 'failed', name);
    assert.equal(st.error, 'signature', name);
    assert.match(st.detail, name === 'another checksum' ? /checksum/ : /not signed by the Tor Project/, name);
    assert.equal(s.spawn.calls.length, 0, `${name}: nothing was started`);
    assert.deepEqual(fs.readdirSync(s.dir), [], `${name}: nothing was kept`);
  }
});

test('the version from the download folder when the update files are missing; the key from its second address', async () => {
  const listing = '<a href="../">../</a> <a href="14.5.9/">14.5.9/</a> <a href="15.0.10/">15.0.10/</a> <a href="15.0.2/">15.0.2/</a> <a href="15.0a1/">';
  const s = setup({
    routes: {
      [`${AUS}download-linux-x86_64.json`]: { version: '15.0.10<script>' },
      [`${AUS}downloads.json`]: '{ not json',
      [DIST]: listing,
      ...release('15.0.10'),
    },
    key: { fingerprint: FPR.rsa, urls: ['https://keys.test/missing', 'https://keys.test/rsa'] },
  });
  await s.tor.start();
  assert.equal(s.tor.status().version, '15.0.10');
  assert.deepEqual(s.fetch.calls.slice(0, 4), [`${AUS}download-linux-x86_64.json`, `${AUS}download-linux.json`, `${AUS}downloads.json`, DIST]);
  assert.ok(s.fetch.calls.some((u) => u === 'https://keys.test/missing'));
});

test('Tor Browser and tor of a package manager come before a download; one that fails gives way to the next', async () => {
  const pathDir = tmp();
  const home = tmp();
  const browserTor = touch(path.join(home, 'tor-browser', 'Browser', 'TorBrowser', 'Tor', 'tor'));
  const systemTor = touch(path.join(pathDir, 'tor'));
  const both = setup({ home, env: { PATH: pathDir }, fetch: noNetwork() });
  await both.tor.start();
  assert.equal(both.tor.status().source, 'tor-browser');
  assert.equal(both.spawn.calls[0].bin, browserTor);

  const failing = setup({ home, env: { PATH: pathDir }, fetch: noNetwork(), scripts: [exits(1), connects] });
  await failing.tor.start();
  assert.equal(failing.tor.status().source, 'system');
  assert.deepEqual(failing.spawn.calls.map((c) => c.bin), [browserTor, systemTor]);
  assert.ok(failing.logs.some((l) => l === 'tor from tor-browser did not start: tor stopped (exit 1)'));

  const known = setup({ systemPaths: [path.join(pathDir, 'missing'), systemTor], fetch: noNetwork() });
  await known.tor.start();
  assert.equal(known.tor.status().source, 'system');
  assert.equal(known.spawn.calls[0].bin, systemTor);
  assert.deepEqual(known.probed, [], 'a tor of its own first');
});

test('a Tor that is already running (Tor Browser\'s 9150, then 9050)', async () => {
  const s = setup({ fetch: noNetwork(), probe: async (port) => port === 9050 });
  assert.equal(await s.tor.start(), 9050);
  assert.deepEqual(s.tor.status(), { state: 'ready', progress: 100, source: 'running', port: 9050, error: null, detail: null, version: null });
  assert.equal(s.spawn.calls.length, 0);
});

test('tor that does not connect in time is stopped; without a download the failure is reported', async () => {
  const pathDir = tmp();
  touch(path.join(pathDir, 'tor'));
  const s = setup({ env: { PATH: pathDir }, scripts: [silent], bootstrapTimeout: 60, arch: 'arm64' });
  await assert.rejects(s.tor.start(), (e) => e.code === 'unsupported');
  assert.equal(s.spawn.calls[0].child.killed, true);
  assert.ok(s.logs.some((l) => l === 'tor from system did not start: Tor did not connect'));
  assert.deepEqual(s.probed, [9150, 9050]);
  assert.equal(s.tor.status().state, 'failed');
  assert.equal(s.tor.status().error, 'unsupported');
  assert.deepEqual(s.fetch.calls, [], 'Linux on Arm has no build to download');

  // Progress keeps it alive: each new line of progress gives it more time.
  const slow = (child) => {
    let n = 0;
    const step = () => { n += 20; child.stdout.write(LOG(Math.min(n, 100))); if (n < 100) setTimeout(step, 30); };
    step();
  };
  const t = setup({ env: { PATH: pathDir }, scripts: [slow], bootstrapTimeout: 60, fetch: noNetwork() });
  await t.tor.start();
  assert.equal(t.tor.status().state, 'ready');
});

test('one start at a time; stop ends tor; tor ending by itself is reported', async () => {
  const pathDir = tmp();
  touch(path.join(pathDir, 'tor'));
  const s = setup({ env: { PATH: pathDir }, fetch: noNetwork() });
  const [a, b] = await Promise.all([s.tor.start(), s.tor.start()]);
  assert.equal(a, b);
  assert.equal(s.spawn.calls.length, 1);
  assert.equal(await s.tor.start(), a, 'already connected');
  assert.equal(s.spawn.calls.length, 1);

  // tor stops on its own (it was killed, or its owner check fired).
  s.spawn.calls[0].child.stderr.write('[err] Reading config failed\n');
  s.spawn.calls[0].child.emit('exit', 1);
  assert.equal(s.tor.status().state, 'failed');
  assert.equal(s.tor.status().error, 'stopped');
  assert.equal(s.tor.status().port, null);

  await s.tor.start();
  assert.equal(s.spawn.calls.length, 2);
  const changes = [];
  const off = s.tor.onChange((st) => changes.push(st.state));
  s.tor.stop();
  off();
  assert.equal(s.spawn.calls[1].child.killed, true);
  assert.deepEqual(changes, ['off']);
  await new Promise((r) => setImmediate(r));
  assert.equal(s.tor.status().state, 'off', 'the exit after stop changes nothing');
  assert.equal(s.tor.status().port, null);
});

test('macOS: a program without a signature gets an ad hoc one before it starts', async () => {
  const home = tmp();
  const folder = path.join(home, 'Applications', 'Tor Browser.app', 'Contents', 'MacOS', 'Tor');
  const bin = touch(path.join(folder, 'tor'));
  touch(path.join(folder, 'libevent-2.1.7.dylib'), 0o644);
  touch(path.join(folder, 'geoip.txt'), 0o644);
  const run = async (signed) => {
    const calls = [];
    const execFile = (cmd, args, cb) => { calls.push([cmd, ...args]); setImmediate(() => cb(args[0] === '--verify' && !signed ? new Error('code object is not signed at all') : null)); };
    const s = setup({ home, platform: 'darwin', arch: 'arm64', execFile, fetch: noNetwork() });
    await s.tor.start();
    assert.equal(s.tor.status().source, 'tor-browser');
    assert.equal(s.spawn.calls[0].opts.env.LD_LIBRARY_PATH, undefined);
    return calls;
  };
  assert.deepEqual(await run(false), [
    ['/usr/bin/codesign', '--verify', bin],
    ['/usr/bin/codesign', '--force', '--sign', '-', path.join(folder, 'libevent-2.1.7.dylib')],
    ['/usr/bin/codesign', '--force', '--sign', '-', bin],
  ]);
  assert.deepEqual(await run(true), [['/usr/bin/codesign', '--verify', bin]], 'a signed program is left as it is');
});

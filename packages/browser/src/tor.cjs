// Tor for the browser's Tor windows (and for all browsing, when the user chooses it as the connection): a tor process
// of the browser's own, with its own data folder and a free port on 127.0.0.1. The program comes from, in this order:
// a copy the browser downloaded earlier, Tor Browser installed on this computer, tor installed by a package manager,
// a Tor already running (Tor Browser's 9150 or the tor service's 9050), or a download of the Tor Expert Bundle from
// the Tor Project. A download is used only after its OpenPGP signature checks out against the Tor Browser
// developers' key, whose fingerprint is written below, and its SHA-256 matches the Tor Project's list.
'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const childProcess = require('node:child_process');
const { verifyDetached } = require('./openpgp.cjs');

// https://support.torproject.org/tbb/how-to-verify-signature
const TOR_KEY = 'EF6E286DDA85EA2A4BA7DE684E2C6E8793298290';
const KEY_URLS = [
  'https://openpgpkey.torproject.org/.well-known/openpgpkey/torproject.org/hu/kounek7zrdx745qydx6p59t9mqjpuhdf?l=torbrowser',
  `https://keys.openpgp.org/vks/v1/by-fingerprint/${TOR_KEY}`,
];
const DIST = 'https://dist.torproject.org/torbrowser/';
const AUS = 'https://aus1.torproject.org/torbrowser/update_3/release/';
const RUNNING_PORTS = [9150, 9050];
const SYSTEM_PATHS = ['/opt/homebrew/bin/tor', '/usr/local/bin/tor', '/usr/bin/tor', '/usr/sbin/tor'];
const MAX_DOWNLOAD = 200 * 1024 * 1024;
const BOOTSTRAP_TIMEOUT = 120_000;   // without any progress

/** The Tor Project's names for this computer: macos/windows/linux and x86_64/aarch64/i686; null if there is no build. */
function platformOf(platform = process.platform, arch = process.arch) {
  const osName = { darwin: 'macos', win32: 'windows', linux: 'linux' }[platform];
  if (!osName) return null;
  let cpu = { x64: 'x86_64', arm64: 'aarch64', ia32: 'i686' }[arch];
  if (osName === 'windows' && cpu === 'aarch64') cpu = 'x86_64';   // Windows on Arm runs the x86_64 build
  if (osName === 'linux' && cpu === 'aarch64') return null;       // no Linux build for Arm
  return cpu ? { os: osName, arch: cpu } : null;
}

const VERSION_RE = /^\d+(\.\d+){1,3}$/;
const compareVersions = (a, b) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  }
  return 0;
};

/** The file name and SHA-256 of the Tor Expert Bundle for this computer in a sha256sums file of the Tor Project. */
function findBundle(sums, version, plat) {
  const rows = String(sums).split(/\r?\n/).map((line) => /^([0-9a-f]{64})\s+\*?(\S+)$/i.exec(line.trim())).filter(Boolean);
  const exact = `tor-expert-bundle-${plat.os}-${plat.arch}-${version}.tar.gz`;
  const row = rows.find((r) => r[2] === exact)
    ?? rows.find((r) => /^tor-expert-bundle-/.test(r[2]) && r[2].endsWith('.tar.gz') && r[2].includes(plat.os) && r[2].includes(plat.arch));
  return row ? { file: row[2], sha256: row[1].toLowerCase() } : null;
}

/** Bootstrap progress from a line of tor's log, or null. */
function bootstrapOf(line) {
  const m = /Bootstrapped (\d{1,3})%/.exec(line);
  return m ? Math.min(100, Number(m[1])) : null;
}

const quote = (p) => `"${String(p).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
function torrc({ port, dataDir, pid, geoip, geoip6 }) {
  return [
    `SocksPort 127.0.0.1:${port}`,
    `DataDirectory ${quote(dataDir)}`,
    'ClientOnly 1',
    'AvoidDiskWrites 1',
    'Log notice stdout',
    `__OwningControllerProcess ${pid}`,   // tor exits when the browser is gone
    ...(geoip ? [`GeoIPFile ${quote(geoip)}`] : []),
    ...(geoip6 ? [`GeoIPv6File ${quote(geoip6)}`] : []),
    '',
  ].join('\n');
}

// ---- a tar.gz reader: files, folders and symbolic links that stay inside the target folder ----------------------
function octal(buf, start, len) {
  const s = buf.toString('latin1', start, start + len).replace(/\0.*$/, '').trim();
  return s ? parseInt(s, 8) : 0;
}

function untar(gz) {
  const tar = zlib.gunzipSync(gz, { maxOutputLength: MAX_DOWNLOAD * 3 });
  const entries = [];
  let p = 0;
  let longName = null;
  let pax = {};
  while (p + 512 <= tar.length) {
    const h = tar.subarray(p, p + 512);
    if (h.every((b) => b === 0)) break;
    let sum = 0;
    for (let i = 0; i < 512; i += 1) sum += i >= 148 && i < 156 ? 32 : h[i];
    if (sum !== octal(h, 148, 8)) throw new Error('Damaged tar header');
    const size = octal(h, 124, 12);
    const type = String.fromCharCode(h[156] || 48);
    const data = tar.subarray(p + 512, p + 512 + size);
    if (data.length !== size) throw new Error('Truncated tar archive');
    p += 512 + Math.ceil(size / 512) * 512;
    if (type === 'L') { longName = data.toString('utf8').replace(/\0.*$/s, ''); continue; }
    if (type === 'x') {
      pax = {};
      let q = 0;
      const text = data.toString('utf8');
      while (q < text.length) {
        const sp = text.indexOf(' ', q);
        const len = Number(text.slice(q, sp));
        if (!len) break;
        const record = text.slice(sp + 1, q + len - 1);
        const eq = record.indexOf('=');
        pax[record.slice(0, eq)] = record.slice(eq + 1);
        q += len;
      }
      continue;
    }
    if (type === 'g') continue;
    const prefix = h.toString('utf8', 345, 500).replace(/\0.*$/s, '');
    const base = h.toString('utf8', 0, 100).replace(/\0.*$/s, '');
    const name = pax.path ?? longName ?? (prefix ? `${prefix}/${base}` : base);
    const link = pax.linkpath ?? h.toString('utf8', 157, 257).replace(/\0.*$/s, '');
    entries.push({ name, type, mode: octal(h, 100, 8), data, link });
    longName = null;
    pax = {};
  }
  return entries;
}

/** Writes the archive's files into `root`. Names that would leave it (absolute, ..) stop the whole extraction. */
async function extract(gz, root) {
  const inside = (rel) => {
    const norm = path.posix.normalize(rel.replace(/^\.\//, ''));
    if (!norm || norm === '.' || norm.startsWith('../') || norm === '..' || path.posix.isAbsolute(norm) || /^[a-z]:/i.test(norm) || norm.includes('\\')) {
      throw new Error(`Unsafe path in the archive: ${rel}`);
    }
    return path.join(root, ...norm.split('/'));
  };
  for (const e of untar(gz)) {
    if (e.name === './' || e.name === '.') continue;
    const target = inside(e.name);
    if (e.type === '5') {
      await fsp.mkdir(target, { recursive: true });
    } else if (e.type === '0' || e.type === '7') {
      await fsp.mkdir(path.dirname(target), { recursive: true });
      await fsp.writeFile(target, e.data, { mode: e.mode & 0o111 ? 0o755 : 0o644 });
    } else if (e.type === '2') {
      // A symbolic link only to a place inside the archive, written as a relative link.
      const to = path.resolve(path.dirname(target), e.link);
      if (!to.startsWith(path.resolve(root) + path.sep)) throw new Error(`Unsafe link in the archive: ${e.name}`);
      await fsp.mkdir(path.dirname(target), { recursive: true });
      await fsp.symlink(path.relative(path.dirname(target), to), target);
    }
    // Hard links, devices and FIFOs are not needed for tor and are left out.
  }
}

async function findFile(root, names, depth = 4) {
  let found = null;
  async function walk(dir, d) {
    if (found || d < 0) return;
    let items;
    try { items = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
    items.sort((a, b) => (a.name === 'tor' ? -1 : b.name === 'tor' ? 1 : 0));
    for (const it of items) {
      const full = path.join(dir, it.name);
      if (it.isFile() && names.includes(it.name)) { found = full; return; }
    }
    for (const it of items) if (it.isDirectory()) await walk(path.join(dir, it.name), d - 1);
  }
  await walk(root, depth);
  return found;
}

/** Is a SOCKS5 server listening on 127.0.0.1:port? It must answer the greeting with "no authentication". */
function probeSocks(port, timeout = 1500) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port });
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(timeout, () => done(false));
    s.on('error', () => done(false));
    s.on('close', () => done(false));   // closed without an answer (the timeout stops with the socket)
    s.on('connect', () => s.write(Buffer.from([5, 1, 0])));
    s.once('data', (d) => done(d.length >= 2 && d[0] === 5 && d[1] === 0));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

/**
 * @param {{dir: string, fetch: Function, platform?: string, arch?: string, home?: string, env?: object,
 *   spawn?: Function, execFile?: Function, pid?: number, probe?: Function, log?: Function,
 *   key?: {fingerprint: string, urls: string[]}, bootstrapTimeout?: number, systemPaths?: string[]}} options
 *   dir is the browser's folder for Tor (the download and tor's data); fetch makes the downloads; key is the signing
 *   key a download must be signed with (the Tor Browser developers' key; tests use their own); systemPaths are where
 *   package managers put tor (besides the folders in PATH)
 */
function createTor({
  dir, fetch, platform = process.platform, arch = process.arch, home = os.homedir(), env = process.env,
  spawn = childProcess.spawn, execFile = childProcess.execFile, pid = process.pid, probe = probeSocks, log = () => {},
  key = { fingerprint: TOR_KEY, urls: KEY_URLS }, bootstrapTimeout = BOOTSTRAP_TIMEOUT, systemPaths = SYSTEM_PATHS,
}) {
  let status = { state: 'off', progress: 0, source: null, port: null, error: null, detail: null, version: null };
  const listeners = new Set();
  let child = null;
  let starting = null;
  const plat = platformOf(platform, arch);
  const exe = platform === 'win32' ? 'tor.exe' : 'tor';

  function set(change) {
    status = { ...status, ...change };
    for (const fn of listeners) { try { fn(status); } catch { /* a listener's problem */ } }
  }

  async function exists(file) {
    try { return (await fsp.stat(file)).isFile(); } catch { return false; }
  }

  /** tor programs on this computer, best first: {bin, source, version?} */
  async function candidates() {
    const out = [];
    try {
      const saved = JSON.parse(await fsp.readFile(path.join(dir, 'bundle.json'), 'utf8'));
      const bin = path.join(dir, String(saved.folder), ...String(saved.bin).split('/'));
      if (path.resolve(bin).startsWith(path.resolve(dir) + path.sep) && await exists(bin)) out.push({ bin, source: 'download', version: saved.version });
    } catch { /* not downloaded yet */ }
    const browser = {
      darwin: ['/Applications/Tor Browser.app/Contents/MacOS/Tor/tor', path.join(home, 'Applications/Tor Browser.app/Contents/MacOS/Tor/tor')],
      win32: [
        path.join(home, 'Desktop', 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
        path.join(home, 'OneDrive', 'Desktop', 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
        path.join(env.LOCALAPPDATA ?? path.join(home, 'AppData', 'Local'), 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe'),
      ],
      linux: [
        path.join(home, 'tor-browser', 'Browser', 'TorBrowser', 'Tor', 'tor'),
        path.join(home, '.local/share/torbrowser/tbb/x86_64/tor-browser/Browser/TorBrowser/Tor/tor'),
      ],
    }[platform] ?? [];
    for (const bin of browser) if (await exists(bin)) out.push({ bin, source: 'tor-browser' });
    const system = platform === 'win32' ? [] : [
      ...systemPaths,
      ...String(env.PATH ?? '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, 'tor')),
    ];
    for (const bin of [...new Set(system)]) if (await exists(bin)) { out.push({ bin, source: 'system' }); break; }
    return out;
  }

  async function get(url, { binary = false, progress = null } = {}) {
    const res = await fetch(url, { cache: 'no-store', redirect: 'follow' });
    if (!res.ok) throw Object.assign(new Error(`${url} answered HTTP ${res.status}`), { status: res.status });
    if (!binary) return res.text();
    const total = Number(res.headers.get('content-length')) || 0;
    if (total > MAX_DOWNLOAD) throw new Error('The download is too large');
    const parts = [];
    let got = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (got > MAX_DOWNLOAD) throw new Error('The download is too large');
      parts.push(Buffer.from(value));
      if (progress && total) progress(Math.round((got / total) * 100));
    }
    return Buffer.concat(parts);
  }

  /** The current stable version of Tor Browser, whose folder has the Expert Bundle. */
  async function latestVersion() {
    const tries = [`download-${plat.os}-${plat.arch}.json`, `download-${plat.os}.json`, 'downloads.json'];
    for (const name of tries) {
      try {
        const v = JSON.parse(await get(`${AUS}${name}`))?.version;
        if (typeof v === 'string' && VERSION_RE.test(v)) return v;
      } catch { /* the next way */ }
    }
    const listing = await get(DIST);
    const versions = [...listing.matchAll(/href="(\d+(?:\.\d+){1,3})\/"/g)].map((m) => m[1]).sort(compareVersions);
    if (!versions.length) throw new Error('No Tor version found');
    return versions[versions.length - 1];
  }

  async function signingKey() {
    let last;
    for (const url of key.urls) {
      try { return await get(url, { binary: true }); } catch (e) { last = e; }
    }
    throw last;
  }

  async function download() {
    if (!plat) throw Object.assign(new Error('No Tor build for this computer'), { code: 'unsupported' });
    set({ state: 'downloading', progress: 0, source: 'download', error: null, detail: null });
    const version = await latestVersion();
    const folderUrl = `${DIST}${version}/`;
    const bundle = findBundle(await get(`${folderUrl}sha256sums-signed-build.txt`), version, plat);
    if (!bundle) throw new Error(`No Tor Expert Bundle for ${plat.os}-${plat.arch} in ${version}`);
    const gz = await get(`${folderUrl}${bundle.file}`, { binary: true, progress: (n) => set({ progress: n }) });
    set({ state: 'verifying', progress: 100, version });
    const signature = await get(`${folderUrl}${bundle.file}.asc`, { binary: true });
    const keyData = await signingKey();
    try {
      verifyDetached({ data: gz, signature, key: keyData, fingerprint: key.fingerprint });
    } catch (e) {
      throw Object.assign(new Error(`The Tor download is not signed by the Tor Project: ${e.message}`), { code: 'signature' });
    }
    if (crypto.createHash('sha256').update(gz).digest('hex') !== bundle.sha256) {
      throw Object.assign(new Error('The Tor download does not match the Tor Project\'s checksum'), { code: 'signature' });
    }
    const folder = `tor-${version}`;
    const tmp = path.join(dir, `${folder}.part`);
    await fsp.rm(tmp, { recursive: true, force: true });
    await fsp.mkdir(tmp, { recursive: true });
    await extract(gz, tmp);
    const found = await findFile(tmp, [exe]);
    if (!found) throw new Error('The Tor Expert Bundle has no tor program');
    const bin = path.relative(tmp, found).split(path.sep).join('/');
    await fsp.rm(path.join(dir, folder), { recursive: true, force: true });
    await fsp.rename(tmp, path.join(dir, folder));
    await fsp.writeFile(path.join(dir, 'bundle.json'), JSON.stringify({ version, folder, bin }));
    log(`Tor ${version} downloaded and verified`);
    return { bin: path.join(dir, folder, ...bin.split('/')), source: 'download', version };
  }

  /** macOS on Apple silicon runs only signed programs; a program without a signature gets an ad hoc one. */
  async function signForMac(bin) {
    if (platform !== 'darwin') return;
    const run = (args) => new Promise((resolve) => execFile('/usr/bin/codesign', args, (err) => resolve(!err)));
    if (await run(['--verify', bin])) return;
    const folder = path.dirname(bin);
    for (const f of await fsp.readdir(folder)) if (f.endsWith('.dylib')) await run(['--force', '--sign', '-', path.join(folder, f)]);
    await run(['--force', '--sign', '-', bin]);
  }

  function launch({ bin, source, version }) {
    return new Promise((resolve, reject) => {
      (async () => {
        set({ state: 'starting', progress: 0, source, version: version ?? null, error: null, detail: null });
        await signForMac(bin);
        const port = await freePort();
        const dataDir = path.join(dir, 'data');
        await fsp.mkdir(dataDir, { recursive: true, mode: 0o700 });
        const base = path.dirname(path.dirname(bin));
        const geoip = await findFile(base, ['geoip'], 3);
        const geoip6 = await findFile(base, ['geoip6'], 3);
        const rc = path.join(dir, 'torrc');
        const defaults = path.join(dir, 'torrc-defaults');
        await fsp.writeFile(rc, torrc({ port, dataDir, pid, geoip, geoip6 }));
        await fsp.writeFile(defaults, '');
        const libDir = path.dirname(bin);
        const proc = spawn(bin, ['-f', rc, '--defaults-torrc', defaults], {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
          env: { ...env, ...(platform === 'linux' ? { LD_LIBRARY_PATH: [libDir, env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : {}) },
        });
        child = proc;
        const recent = [];
        let settled = false;
        let timer = null;
        const arm = () => {
          clearTimeout(timer);
          timer = setTimeout(() => finish(Object.assign(new Error('Tor did not connect'), { code: 'timeout' })), bootstrapTimeout);
        };
        const finish = (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (err) {
            proc.kill();
            if (child === proc) child = null;
            reject(Object.assign(err, { detail: recent.slice(-4).join('\n') }));
          } else {
            resolve(port);
          }
        };
        let buffer = '';
        const onData = (chunk) => {
          buffer += chunk.toString('utf8');
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop();
          for (const line of lines) {
            recent.push(line.replace(/^\w{3} \d+ [\d:.]+ /, '').slice(0, 300));
            if (recent.length > 30) recent.shift();
            const n = bootstrapOf(line);
            if (n == null) continue;
            arm();
            set({ progress: n });
            if (n === 100) {
              set({ state: 'ready', port, progress: 100 });
              finish(null);
            }
          }
        };
        proc.stdout.on('data', onData);
        proc.stderr.on('data', onData);
        proc.on('error', (e) => finish(Object.assign(e, { code: 'start' })));
        proc.on('exit', (code) => {
          if (child === proc) child = null;
          if (!settled) finish(Object.assign(new Error(`tor stopped (exit ${code})`), { code: 'start' }));
          else if (status.port === port) set({ state: 'failed', port: null, error: 'stopped', detail: recent.slice(-4).join('\n') });
        });
        arm();
      })().catch(reject);
    });
  }

  async function run() {
    const found = await candidates();
    for (const c of found) {
      try { return await launch(c); } catch (e) { log(`tor from ${c.source} did not start: ${e.message}`); }
    }
    for (const port of RUNNING_PORTS) {
      if (await probe(port)) {
        set({ state: 'ready', progress: 100, source: 'running', port, error: null, detail: null });
        return port;
      }
    }
    const fresh = await download();
    return launch(fresh);
  }

  return {
    status: () => status,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Starts Tor if it is not running yet; resolves with the SOCKS port. */
    start() {
      if (status.state === 'ready' && status.port) return Promise.resolve(status.port);
      if (!starting) {
        set({ state: 'starting', progress: 0, error: null, detail: null });
        starting = run().catch((e) => {
          set({ state: 'failed', port: null, error: e.code ?? 'download', detail: String(e.detail || e.message || e).slice(0, 600) });
          throw e;
        }).finally(() => { starting = null; });
      }
      return starting;
    },
    stop() {
      if (child) child.kill();
      child = null;
      set({ state: 'off', port: null, progress: 0 });
    },
  };
}

module.exports = { createTor, platformOf, findBundle, bootstrapOf, torrc, untar, extract, probeSocks, compareVersions, TOR_KEY, KEY_URLS, DIST, AUS };

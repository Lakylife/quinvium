// node:fs for the Cloudflare Worker (src/worker.js, aliased in wrangler.toml). The announcer, the gatekeeper and the
// assistant keep their state in small JSON files and write them with writeFileSync + renameSync. In the Worker those files
// live in a Durable Object's storage: they are loaded into memory before any code runs, read synchronously from there,
// and every finished write (a rename, or a direct write of a file without ".tmp") is handed to persist().
// Files that ship with the code (assistant/FAQ.md) are registered with preload().

const files = new Map();
let persist = () => {};

const key = (path) => String(path).split('/').filter(Boolean).slice(-2).join('/');

/** Contents loaded from storage, and where finished writes go. */
export function mount(entries, onWrite) {
  files.clear();
  for (const [name, value] of entries) files.set(name, value);
  persist = onWrite;
}

/** A file that comes with the code; it is never persisted. */
export function preload(path, text) { files.set(key(path), text); }

/** For tests: what the shim holds. */
export function snapshotFiles() { return new Map(files); }

function enoent(path) {
  const e = new Error(`ENOENT: no such file, open '${path}'`);
  e.code = 'ENOENT';
  return e;
}

export function readFileSync(path) {
  const k = key(path);
  if (!files.has(k)) throw enoent(path);
  return files.get(k);
}

export function writeFileSync(path, data) {
  const k = key(path);
  files.set(k, String(data));
  if (!k.endsWith('.tmp')) persist(k, String(data));
}

export function renameSync(from, to) {
  const a = key(from);
  const b = key(to);
  if (!files.has(a)) throw enoent(from);
  const data = files.get(a);
  files.delete(a);
  files.set(b, data);
  persist(b, data);
}

export function existsSync(path) { return files.has(key(path)); }

export default { readFileSync, writeFileSync, renameSync, existsSync };

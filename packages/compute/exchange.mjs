// Fixed local handoffs between cooperating job directories. All rendering and approvals stay in compute.mjs.
import {
  closeSync, constants, fstatSync, linkSync, lstatSync, mkdirSync, mkdtempSync, openSync, readSync,
  readdirSync, realpathSync, rmdirSync, rmSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStatus, run } from './compute.mjs';

const names = ['job.json', 'quote.json', 'approval.json', 'image.png', 'result.json'];
const steps = {
  request: [0, 1, 'job'], quote: [1, 2, 'quote'], approval: [2, 3, 'approval'], result: [3, 5, 'result'],
};
const fields = {
  job: ['scene', 'profile', 'source'], quote: ['wholeQU'], approval: ['wholeQU', 'action'], result: ['sha256', 'size'],
  dispute: ['reason'], receipt: ['outcome', 'sha256', 'wholeQU', 'paidQU'],
};
const nextStep = {
  'job/empty': 'exchange request', 'job/job': 'worker quote', 'job/quote': 'exchange quote',
  'quote/quote': 'buyer approve', 'approval/quote': 'exchange approval', 'approval/approval': 'worker render',
  'approval/result': 'exchange result', 'result/result': 'buyer verify',
  'dispute/result': 'buyer resolve', 'receipt/result': null,
};
function ensure(ok, message) { if (!ok) throw Error(message); }

function bytes(dir, name) {
  const path = join(dir, name);
  const limit = name === 'image.png' ? 16 * 1024 * 1024 : 4096;
  ensure(lstatSync(path).isFile(), 'Expected a regular file');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    ensure(stat.isFile() && stat.nlink === 1 && stat.size > 0 && stat.size <= limit, 'Expected one bounded regular file');
    const data = Buffer.alloc(stat.size);
    for (let n = 0; n < data.length;) {
      const got = readSync(fd, data, n, data.length - n, n);
      ensure(got, 'Truncated file');
      n += got;
    }
    ensure(fstatSync(fd).size === stat.size, 'Size changed during copy');
    return data;
  } finally { closeSync(fd); }
}

function checkRecord(name, data) {
  const item = JSON.parse(data);
  const kind = name.slice(0, -5);
  const keys = ['mode', 'kind', 'id', 'prev', 'at', ...fields[kind]];
  ensure(item && item.kind === kind && keys.every(k => Object.hasOwn(item, k)) &&
    data.equals(Buffer.from(JSON.stringify(item, keys, 2) + '\n')), 'Unexpected record format');
  ensure(typeof item.id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(item.id)
    && typeof item.at === 'string' && new Date(item.at).toISOString() === item.at, 'Invalid job ID or timestamp');
}

function checkFiles(dir, count) {
  const entries = readdirSync(dir).filter(name => name !== '.busy');
  ensure(entries.length === count && names.slice(0, count).every(name => entries.includes(name)), 'Wrong handoff stage or unexpected files');
}

function localDir(path) {
  ensure(typeof path === 'string' && path && lstatSync(resolve(path)).isDirectory(), 'Expected a local directory');
  return realpathSync(path);
}

// Compare the records while both directories are locked. The buyer still verifies the actual PNG separately.
function pairStatus(buyer, worker) {
  function snapshot(dir) {
    const entries = readdirSync(dir).filter(name => name !== '.busy');
    if (!entries.length && dir === worker) return { stage: 'empty', records: new Map() };
    const records = new Map();
    for (const name of entries) {
      if (name === 'image.png') continue;
      ensure(name.endsWith('.json') && Object.hasOwn(fields, name.slice(0, -5)), 'Unexpected job file');
      const data = bytes(dir, name);
      checkRecord(name, data);
      records.set(name, data);
    }
    ensure(!entries.includes('image.png') || records.has('result.json'), 'Incomplete delivery');
    return { ...readStatus(dir), records };
  }
  const b = snapshot(buyer), w = snapshot(worker);
  for (const [name, data] of b.records) {
    if (w.records.has(name)) ensure(data.equals(w.records.get(name)), 'History does not match local records');
  }
  const state = b.stage + '/' + w.stage;
  ensure(Object.hasOwn(nextStep, state), 'Inconsistent buyer and worker stages');
  if (state === 'approval/result') {
    ensure(lstatSync(join(worker, 'image.png'), { throwIfNoEntry: false })?.isFile(), 'Incomplete delivery');
  }
  return { mode: b.mode, id: b.id, profile: b.profile, buyerStage: b.stage, workerStage: w.stage,
    wholeQU: w.wholeQU, reason: b.reason, outcome: b.outcome, paidQU: b.paidQU, next: nextStep[state] };
}

export function exchange(args) {
  const [action, buyer, worker] = args;
  ensure(args.length === 3 && (action === 'status' || Object.hasOwn(steps, action)),
    'Usage: exchange.mjs request|quote|approval|result|status BUYER WORKER');
  const fromBuyer = action === 'status' || action === 'request' || action === 'approval';
  const [from, to] = (fromBuyer ? [buyer, worker] : [worker, buyer]).map(localDir);
  const outside = path => isAbsolute(path) || path === '..' || path.startsWith('..' + sep);
  ensure(outside(relative(from, to)) && outside(relative(to, from)), 'Use separate job directories');
  const sourceLock = join(from, '.busy'), targetLock = join(to, '.busy');
  mkdirSync(sourceLock, { mode: 0o700 });
  try {
    mkdirSync(targetLock, { mode: 0o700 });
    try {
      if (action === 'status') return pairStatus(from, to);
      const [before, after, stage] = steps[action];
      checkFiles(from, after);
      checkFiles(to, before);
      const tmp = mkdtempSync(join(targetLock, 'snapshot-'));
      try {
        for (const [i, name] of names.slice(0, after).entries()) {
          const data = bytes(from, name);
          if (i < before) ensure(data.equals(bytes(to, name)), 'History does not match local records');
          if (name !== 'image.png') checkRecord(name, data);
          writeFileSync(join(tmp, name), data, { mode: 0o600, flag: 'wx' });
        }
        // Validate the entire record chain and local scene using the same rules as the original CLI.
        const status = run(['status', tmp]);
        ensure(status.stage === stage, 'Unexpected transfer stage');
        const expected = run(['request', join(tmp, 'expected'), status.profile]);
        const actual = JSON.parse(bytes(tmp, 'job.json'));
        ensure(actual.source === expected.source, 'Scene differs from this checkout');
        if (stage === 'result') run(['verify', tmp]);

        // No overwrites. Publish the image before its record and undo only files created by this call.
        const created = [];
        try {
          for (const name of names.slice(before, after)) {
            const dest = join(to, name);
            linkSync(join(tmp, name), dest);
            created.push(dest);
          }
        } catch (error) {
          for (const file of created.reverse()) unlinkSync(file);
          throw error;
        }
        return status;
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    } finally { rmdirSync(targetLock); }
  } finally { rmdirSync(sourceLock); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(exchange(process.argv.slice(2)), null, 2)); }
  catch (error) { console.error('Local handoff failed:', error.message); process.exitCode = 1; }
}

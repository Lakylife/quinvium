// Quinvium Compute local pilot. No wallet, RPC, transfers, network listener or user-supplied scene.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';
import profiles from './profiles.json' with { type: 'json' };

const here = import.meta.dirname;
const scene = join(here, 'coin.py');
const mode = 'LOCAL_SIMULATION';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sceneHash = () => sha(JSON.stringify(['coin.py', 'profiles.json', '../website/src/logo.svg']
  .map(name => sha(readFileSync(join(here, name))))));
const fail = message => { throw new Error(message); };
const reasons = ['quality', 'integrity', 'missing'];
const files = ['job', 'quote', 'approval', 'result', 'dispute', 'receipt'];
const hex = /^[0-9a-f]{64}$/;
function amount(units) {
  if (typeof units !== 'string' || !/^[1-9][0-9]{0,5}$/.test(units)) fail('Quote 1 to 999999 whole simulated QU, using digits only');
  return units;
}

function read(path, limit) {
  const stat = lstatSync(path);
  if (!stat.isFile() || !stat.size || stat.size > limit) fail('Expected a bounded, regular file');
  return readFileSync(path);
}

// Check Blender's RGB8 PNG container and chunk CRCs, then bind the exact bytes in the delivery record.
export function inspect(path, profile) {
  const bytes = read(path, 16 * 1024 * 1024);
  const { width, height } = profiles[profile];
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') fail('Expected a PNG');
  let pixels = false;
  for (let i = 8; i + 12 <= bytes.length;) {
    const n = bytes.readUInt32BE(i);
    const type = bytes.toString('latin1', i + 4, i + 8);
    const end = i + 8 + n;
    if (end + 4 > bytes.length || crc32(bytes.subarray(i + 4, end)) !== bytes.readUInt32BE(end)) fail('Damaged PNG');
    if (i === 8) {
      if (type !== 'IHDR' || n !== 13 || bytes.readUInt32BE(i + 8) !== width || bytes.readUInt32BE(i + 12) !== height ||
          bytes[i + 16] !== 8 || bytes[i + 17] !== 2) fail('Unexpected PNG dimensions or format');
    } else if (type === 'IHDR') fail('Duplicate PNG header');
    if (type === 'IDAT' && n) pixels = true;
    if (type === 'IEND') {
      if (n || end + 4 !== bytes.length || !pixels) fail('Incomplete PNG');
      return { sha256: sha(bytes), size: bytes.length };
    }
    i = end + 4;
  }
  fail('Incomplete PNG');
}

function blender(profile, folder) {
  const binary = { darwin: '/Applications/Blender.app/Contents/MacOS/Blender', linux: '/usr/bin/blender' }[process.platform];
  if (!binary) fail('Rendering requires Blender 4.x on macOS or Linux');
  execFileSync(binary, ['-b', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1',
    '--python', scene, '--', profile, folder], {
    cwd: here, stdio: ['ignore', 'inherit', 'inherit'], timeout: 30 * 60 * 1000,
  });
}

// Records are local evidence, without identity authentication. A new stage includes the previous record's digest.
function history(folder) {
  const state = {};
  let prev = null;
  let stage;
  for (const kind of files) {
    const path = join(folder, kind + '.json');
    if (!lstatSync(path, { throwIfNoEntry: false })) continue;
    const bytes = read(path, 4096);
    const item = JSON.parse(bytes);
    if (item.kind !== kind || item.mode !== mode || item.prev !== prev ||
        (kind !== 'job' && item.id !== state.job?.id)) fail('Record linkage mismatch');
    if (kind === 'job') {
      if (item.scene !== 'quinvium-coin-v1' || typeof item.profile !== 'string' || !Object.hasOwn(profiles, item.profile) ||
          !hex.test(item.source) || typeof item.id !== 'string') fail('Invalid job');
    } else if (kind === 'quote') {
      if (stage !== 'job') fail('Missing job');
      amount(item.wholeQU);
    } else if (kind === 'approval') {
      if (stage !== 'quote' || item.wholeQU !== state.quote.wholeQU || item.action !== 'SIMULATE') fail('Missing explicit approval');
    } else if (kind === 'result') {
      if (stage !== 'approval' || !hex.test(item.sha256) || !Number.isSafeInteger(item.size)) fail('Invalid delivery');
    } else if (kind === 'dispute') {
      if (stage !== 'result' || !reasons.includes(item.reason)) fail('Invalid dispute');
    } else {
      if (!['result', 'dispute'].includes(stage) || item.sha256 !== state.result.sha256 ||
          item.wholeQU !== state.quote.wholeQU || !['accepted', 'cancelled'].includes(item.outcome) ||
          (item.outcome === 'cancelled' && !state.dispute) || item.paidQU !== '0') fail('Invalid simulation receipt');
    }
    state[kind] = item;
    stage = kind;
    prev = sha(bytes);
  }
  if (!state.job) fail('No local job found');
  return { ...state, stage, prev };
}

function record(folder, kind, id, prev, data) {
  const event = { mode, kind, id, prev, at: new Date().toISOString(), ...data };
  writeFileSync(join(folder, kind + '.json'), JSON.stringify(event, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return event;
}

// Both CLIs hold the job lock while reading this snapshot.
export function readStatus(folder) {
  const s = history(folder);
  return { mode, id: s.job.id, stage: s.stage, profile: s.job.profile, wholeQU: s.quote?.wholeQU,
    reason: s.dispute?.reason, outcome: s.receipt?.outcome, paidQU: '0' };
}

export function run(args, render = blender) {
  const [action, path, a, b] = args;
  const count = { request: 3, quote: 3, approve: 4, render: 2, verify: 2, accept: 3, dispute: 3,
    resolve: a === 'cancel' ? 3 : 4, status: 2 };
  if (!path || !Object.hasOwn(count, action) || args.length !== count[action]) fail('Usage: see packages/compute/README.md');
  const folder = resolve(path);
  if (action === 'request') {
    if (!Object.hasOwn(profiles, a)) fail('Choose draft, studio or full');
    mkdirSync(folder, { mode: 0o700 });
    return record(folder, 'job', randomUUID(), null, { scene: 'quinvium-coin-v1', profile: a, source: sceneHash() });
  }
  if (!lstatSync(folder).isDirectory()) fail('Expected a local job directory');
  const lock = join(folder, '.busy');
  mkdirSync(lock);
  try {
    if (action === 'status') return readStatus(folder);
    const s = history(folder);
    const next = (kind, data) => record(folder, kind, s.job.id, s.prev, data);
    const requireStage = expected => { if (s.stage !== expected) fail(`Expected ${expected}, found ${s.stage}`); };
    const output = join(folder, 'image.png');
    const verify = () => {
      if (!s.result) fail('No result');
      const info = inspect(output, s.job.profile);
      if (info.sha256 !== s.result.sha256 || info.size !== s.result.size) fail('Image differs from the delivery record');
      return info;
    };
    switch (action) {
      case 'quote':
        requireStage('job');
        return next('quote', { wholeQU: amount(a) });
      case 'approve':
        requireStage('quote');
        if (amount(a) !== s.quote.wholeQU || b !== 'SIMULATE') fail('Repeat the exact quote and SIMULATE');
        return next('approval', { wholeQU: a, action: b });
      case 'render': {
        requireStage('approval');
        if (sceneHash() !== s.job.source) fail('The built-in scene changed. Request a fresh quote.');
        if (lstatSync(output, { throwIfNoEntry: false })) fail('An output already exists. Review the job folder.');
        const tmp = mkdtempSync(join(folder, '.render-'));
        try {
          render(s.job.profile, tmp);
          const file = join(tmp, 'image.png');
          const info = inspect(file, s.job.profile);
          copyFileSync(file, output, constants.COPYFILE_EXCL);
          try { return next('result', info); }
          catch (error) { rmSync(output); throw error; }
        } finally { rmSync(tmp, { recursive: true, force: true }); }
      }
      case 'verify':
        return { mode, ...verify(), ...profiles[s.job.profile] };
      case 'dispute':
        requireStage('result');
        if (!reasons.includes(a)) fail('Choose quality, integrity or missing');
        return next('dispute', { reason: a });
      case 'accept':
      case 'resolve': {
        requireStage(action === 'accept' ? 'result' : 'dispute');
        if (action === 'resolve' && !['accept', 'cancel'].includes(a)) fail('Resolve by accept or cancel');
        const cancel = action === 'resolve' && a === 'cancel';
        if (!cancel && verify().sha256 !== (action === 'accept' ? a : b)) fail('Supply the reviewed SHA-256');
        return next('receipt', { outcome: cancel ? 'cancelled' : 'accepted', sha256: s.result.sha256,
          wholeQU: s.quote.wholeQU, paidQU: '0' });
      }
    }
  } finally { rmSync(lock, { recursive: true, force: true }); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(run(process.argv.slice(2)), null, 2)); }
  catch (error) { console.error('Local simulation:', error.message); process.exitCode = 1; }
}

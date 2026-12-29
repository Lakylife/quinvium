import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { run } from './compute.mjs';
import { exchange } from './exchange.mjs';

const be = n => { const data = Buffer.alloc(4); data.writeUInt32BE(n); return data; };
function chunk(name, data) {
  const part = Buffer.concat([Buffer.from(name), data]);
  return Buffer.concat([be(data.length), part, be(crc32(part))]);
}

// In-memory test fixture for deterministic workflow coverage. The integration test below uses real Blender.
function png(intensity = 0, width = 512) {
  const row = Buffer.alloc(width * 3 + 1, intensity);
  row[0] = 0;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([be(width), be(288), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(Buffer.concat(Array(288).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function sample(profile, folder) {
  assert.equal(profile, 'draft');
  writeFileSync(join(folder, 'image.png'), png());
}
function request(t, render = sample) {
  const base = mkdtempSync(join(tmpdir(), 'qu-compute-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const dir = join(base, 'job');
  const cmd = (name, ...args) => run([name, dir, ...args], render ?? undefined);
  assert.throws(() => cmd('request', '../unknown.blend'), /Choose/);
  assert.throws(() => cmd('request', 'constructor'), /Choose/);
  const job = cmd('request', 'draft');
  assert.equal(job.mode, 'LOCAL_SIMULATION');
  assert.throws(() => cmd('request', 'draft'), /EEXIST/);
  const approve = () => { cmd('quote', '4'); cmd('approve', '4', 'SIMULATE'); };
  return { dir, cmd, approve };
}

test('buyer must approve exact positive whole QU and explicitly simulate before rendering', t => {
  const { cmd } = request(t);
  for (const bad of ['0', '04', '-1', '0.1', '2e3', '1000000', '4 QU', '']) assert.throws(() => cmd('quote', bad), /whole/);
  cmd('quote', '4');
  assert.throws(() => cmd('render'), /Expected approval/);
  assert.throws(() => cmd('approve', '5', 'SIMULATE'), /Repeat/);
  assert.throws(() => cmd('approve', '4', 'PAY'), /Repeat/);
  cmd('approve', '4', 'SIMULATE');
  assert.throws(() => cmd('render', 'custom.blend'), /Usage/);
  assert.throws(() => cmd('quote', '4'), /Expected job/);
});

test('acceptance needs the reviewed digest and creates a single zero-payment receipt', t => {
  const { cmd, approve, dir } = request(t);
  approve();
  const result = cmd('render');
  assert.equal(cmd('verify').sha256, result.sha256);
  assert.throws(() => cmd('render'), /Expected approval/);
  assert.throws(() => cmd('accept', 'invalid'), /reviewed/);
  const receipt = cmd('accept', result.sha256);
  assert.equal(receipt.outcome, 'accepted');
  assert.equal(receipt.paidQU, '0');
  assert.equal(cmd('status').stage, 'receipt');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'receipt.json'))), receipt);
  assert.throws(() => cmd('accept', result.sha256), /Expected result/);
  assert.throws(() => cmd('dispute', 'quality'), /Expected result/);
});

test('changed bytes cannot be accepted, even via dispute resolution', t => {
  const { cmd, approve, dir } = request(t);
  approve();
  const result = cmd('render');
  writeFileSync(join(dir, 'image.png'), png(13));
  assert.throws(() => cmd('verify'), /differs/);
  assert.throws(() => cmd('accept', result.sha256), /differs/);
  cmd('dispute', 'integrity');
  assert.throws(() => cmd('resolve', 'accept', result.sha256), /differs/);
  assert.equal(cmd('resolve', 'cancel').outcome, 'cancelled');
  assert.equal(cmd('status').paidQU, '0');
});

test('a missing delivery can be disputed and cancelled without an image', t => {
  const { cmd, approve, dir } = request(t);
  approve();
  cmd('render');
  rmSync(join(dir, 'image.png'));
  assert.throws(() => cmd('verify'), /ENOENT/);
  cmd('dispute', 'missing');
  assert.equal(cmd('resolve', 'cancel').outcome, 'cancelled');
});

test('quality disputes freeze normal acceptance until an explicit resolution', t => {
  const { cmd, approve } = request(t);
  approve();
  const result = cmd('render');
  assert.throws(() => cmd('dispute', 'free text'), /Choose/);
  cmd('dispute', 'quality');
  assert.throws(() => cmd('accept', result.sha256), /Expected result/);
  assert.equal(cmd('resolve', 'accept', result.sha256).outcome, 'accepted');
});

test('mismatched quote and approval linkage is detected', t => {
  const { cmd, approve, dir } = request(t);
  approve();
  const path = join(dir, 'quote.json');
  const quote = JSON.parse(readFileSync(path));
  writeFileSync(path, JSON.stringify({ ...quote, wholeQU: '19' }));
  assert.throws(() => cmd('render'), /linkage/);
});

test('invalid images and renderer failure leave approval intact for retry', t => {
  const corrupt = png();
  corrupt[45] ^= 0x80;
  const data = [Buffer.from('not PNG'), png(0, 500), corrupt, png().subarray(0, -12)];
  const { cmd, approve } = request(t, (_, out) => {
    if (!data.length) throw new Error('render failed');
    writeFileSync(join(out, 'image.png'), data.shift());
  });
  approve();
  for (let i = 0; i < 4; i++) assert.throws(() => cmd('render'), /PNG/);
  assert.throws(() => cmd('render'), /render failed/);
  assert.equal(cmd('status').stage, 'approval');
});

test('the renderer cannot publish a file via a symlink', { skip: process.platform === 'win32' }, t => {
  const { cmd, approve } = request(t, (_, out) => symlinkSync(join(out, '..', 'job.json'), join(out, 'image.png')));
  approve();
  assert.throws(() => cmd('render'), /regular/);
});

test('Blender Cycles draft reaches verified receipt', { skip: process.env.QU_COMPUTE_RENDER !== '1' }, t => {
  const { cmd, approve } = request(t, null);
  approve();
  cmd('render');
  const result = cmd('verify');
  console.log(`Rendered ${result.width}x${result.height} RGB PNG, ${result.size} bytes, SHA-256 ${result.sha256}`);
  assert.equal(result.width, 512);
  assert.equal(result.height, 288);
  assert.equal(cmd('accept', result.sha256).paidQU, '0');
});

function pair(t) {
  const { dir: buyer, cmd } = request(t);
  const worker = join(buyer, '..', 'worker');
  mkdirSync(worker, { mode: 0o700 });
  const send = action => exchange([action, buyer, worker]);
  function approve() {
    send('request');
    run(['quote', worker, '4']);
    send('quote');
    cmd('approve', '4', 'SIMULATE');
    send('approval');
  }
  return { buyer, worker, send, approve, cmd };
}

test('paired status reports each next manual step and leaves both directories unchanged', t => {
  const { buyer, worker, send, cmd } = pair(t);
  const files = dir => readdirSync(dir).sort().map(name => [name, readFileSync(join(dir, name))]);
  function check(buyerStage, workerStage, next) {
    const before = [files(buyer), files(worker)];
    const state = send('status');
    assert.deepEqual([state.buyerStage, state.workerStage, state.next], [buyerStage, workerStage, next]);
    assert.equal(state.mode, 'LOCAL_SIMULATION');
    assert.equal(state.paidQU, '0');
    assert.equal(state.id, cmd('status').id);
    assert.ok(!JSON.stringify(state).includes(buyer));
    assert.ok(!JSON.stringify(state).includes(worker));
    assert.deepEqual([files(buyer), files(worker)], before);
    return state;
  }
  check('job', 'empty', 'exchange request');
  send('request');
  check('job', 'job', 'worker quote');
  run(['quote', worker, '4']);
  assert.equal(check('job', 'quote', 'exchange quote').wholeQU, '4');
  send('quote');
  check('quote', 'quote', 'buyer approve');
  cmd('approve', '4', 'SIMULATE');
  check('approval', 'quote', 'exchange approval');
  send('approval');
  check('approval', 'approval', 'worker render');
  run(['render', worker], sample);
  check('approval', 'result', 'exchange result');
  send('result');
  check('result', 'result', 'buyer verify');
  rmSync(join(buyer, 'image.png'));
  cmd('dispute', 'missing');
  assert.equal(check('dispute', 'result', 'buyer resolve').reason, 'missing');
  cmd('resolve', 'cancel');
  assert.equal(check('receipt', 'result', null).outcome, 'cancelled');
});

test('paired status refuses unrelated records, locks, partial deliveries and impossible stages', t => {
  const a = pair(t), b = pair(t);
  a.approve();
  b.send('request');
  assert.throws(() => exchange(['status', a.buyer, b.worker]), /History/);
  run(['quote', b.worker, '4']);
  run(['approve', b.worker, '4', 'SIMULATE']);
  assert.throws(() => b.send('status'), /Inconsistent/);
  mkdirSync(join(a.worker, '.busy'));
  assert.throws(() => a.send('status'), /EEXIST/);
  assert.ok(!readdirSync(a.buyer).includes('.busy'));
  rmSync(join(a.worker, '.busy'), { recursive: true });
  run(['render', a.worker], sample);
  writeFileSync(join(a.buyer, 'image.png'), png());
  assert.throws(() => a.send('status'), /Incomplete/);
  rmSync(join(a.buyer, 'image.png'));
  rmSync(join(a.worker, 'image.png'));
  assert.throws(() => a.send('status'), /Incomplete/);
});

test('buyer and worker exchange records in order and the buyer independently accepts delivery', t => {
  const { buyer, worker, send, cmd } = pair(t);
  assert.throws(() => send('approval'), /stage/);
  assert.equal(send('request').id, cmd('status').id);
  assert.throws(() => send('request'), /stage/);
  run(['quote', worker, '4']);
  assert.equal(send('quote').wholeQU, '4');
  assert.throws(() => run(['render', worker], sample), /approval/);
  assert.throws(() => cmd('approve', '5', 'SIMULATE'), /Repeat/);
  cmd('approve', '4', 'SIMULATE');
  send('approval');
  run(['render', worker], sample);
  const delivered = send('result');
  assert.equal(delivered.stage, 'result');
  assert.throws(() => send('result'), /stage/);
  assert.equal(cmd('accept', cmd('verify').sha256).paidQU, '0');
  assert.equal(send('status').outcome, 'accepted');
  assert.equal(send('status').next, null);
  assert.equal(run(['status', worker]).stage, 'result');
  assert.deepEqual(readFileSync(join(buyer, 'image.png')), png());
});

test('refuse wrong jobs, altered approvals, unknown input, stale scene and damaged image before publication', t => {
  const a = pair(t), b = pair(t);
  a.approve();
  b.approve();
  run(['render', a.worker], sample);
  assert.throws(() => exchange(['result', b.buyer, a.worker]), /History/);
  const approval = join(a.worker, 'approval.json'), original = readFileSync(approval);
  writeFileSync(approval, original.toString().replace('SIMULATE', 'OTHER'));
  assert.throws(() => a.send('result'), /History/);
  writeFileSync(approval, original);
  writeFileSync(join(a.worker, 'image.png'), png(7));
  assert.throws(() => a.send('result'), /differs/);
  assert.deepEqual(readdirSync(a.buyer).sort(), ['approval.json', 'job.json', 'quote.json']);
  const c = pair(t), job = join(c.buyer, 'job.json');
  const data = JSON.parse(readFileSync(job));
  writeFileSync(job, JSON.stringify({ ...data, sceneFile: 'unknown.blend' }, null, 2) + '\n');
  assert.throws(() => c.send('request'), /record format/);
  writeFileSync(job, JSON.stringify({ ...data, source: '0'.repeat(64) }, null, 2) + '\n');
  assert.throws(() => c.send('request'), /Scene differs/);
  assert.deepEqual(readdirSync(c.worker), []);
});

test('refuse aliases, unresolved work, extra files and oversized records', t => {
  const { buyer, worker, send } = pair(t);
  assert.throws(() => exchange(['request', buyer, buyer]), /separate/);
  assert.throws(() => exchange(['request', buyer, worker, 'more']), /Usage/);
  mkdirSync(join(worker, '.busy'));
  assert.throws(() => send('request'), /EEXIST/);
  assert.deepEqual(readdirSync(worker), ['.busy']);
  rmSync(join(worker, '.busy'), { recursive: true });
  const extra = join(buyer, 'extra');
  writeFileSync(extra, 'extra');
  assert.throws(() => send('request'), /unexpected files/);
  rmSync(extra);
  const job = join(buyer, 'job.json');
  writeFileSync(job, Buffer.alloc(4097));
  assert.throws(() => send('request'), /bounded/);
  linkSync(job, join(worker, '..', 'alias'));
  writeFileSync(job, '{}');
  assert.throws(() => send('request'), /bounded/);
  assert.deepEqual(readdirSync(worker), []);
});

test('only regular files can enter a local handoff', { skip: process.platform === 'win32' }, t => {
  const { buyer, worker, send } = pair(t);
  const job = join(buyer, 'job.json');
  rmSync(job);
  symlinkSync(join(worker, 'other'), job);
  assert.throws(() => send('request'), /regular/);
});

test('real Blender delivery from a distinct worker verifies in the buyer directory', { skip: process.env.QU_COMPUTE_RENDER !== '1' }, t => {
  const { worker, send, approve, cmd } = pair(t);
  approve();
  const result = run(['render', worker]);
  send('result');
  const image = cmd('verify');
  assert.equal(image.sha256, result.sha256);
  assert.deepEqual([image.width, image.height], [512, 288]);
  assert.equal(cmd('accept', image.sha256).paidQU, '0');
});

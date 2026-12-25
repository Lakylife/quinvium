import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { run } from './compute.mjs';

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

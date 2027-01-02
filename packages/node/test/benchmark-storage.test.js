import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { benchmarkStorage } from '../../../scripts/benchmark-storage.mjs';

const script = fileURLToPath(new URL('../../../scripts/benchmark-storage.mjs', import.meta.url));
const run = (...args) => promisify(execFile)(process.execPath, ['--no-warnings', script, ...args]);
async function scratch(t) {
  const root = await mkdtemp(join(tmpdir(), 'storage-private-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('storage replay reverses the order, validates both workloads and preserves existing files', async t => {
  const root = await scratch(t);
  const temp = [join(root, 'private first'), join(root, 'private second')];
  for (const dir of temp) {
    await mkdir(dir);
    await writeFile(join(dir, 'keep'), 'untouched');
  }
  const report = await benchmarkStorage({ temp, rounds: 2, workers: 0, blocks: 3 });
  assert.deepEqual(report.trials.map(t => [t.label, t.round]), [['A', 1], ['B', 1], ['B', 2], ['A', 2]]);
  assert.deepEqual(report.summary.map(s => s.label), ['A', 'B']);
  assert.doesNotMatch(JSON.stringify(report), /storage-private-|private first|private second|0x[0-9a-f]{40}/i);
  for (const row of report.trials) {
    assert.equal(row.verifiedAfterReopen, true);
    assert.equal(row.imported, 3);
    assert.equal(row.rpcCycles.calls, 3);
    assert.ok(row.eventLoopSamples ? row.eventLoopDelayP95Ms > 0 : row.eventLoopDelayP95Ms === null);
    assert.ok(row.blocksPerSecond > 0 && row.rpcCycles.p95Ms > 0 && row.dbBytes > 0);
  }
  for (const s of report.summary) {
    const [a, b] = report.trials.filter(t => t.label === s.label);
    assert.equal(s.medianBlocksPerSecond, (a.blocksPerSecond + b.blocksPerSecond) / 2);
    assert.equal(s.medianRpcCycleP95Ms, (a.rpcCycles.p95Ms + b.rpcCycles.p95Ms) / 2);
  }
  for (const dir of temp) {
    assert.deepEqual(await readdir(dir), ['keep']);
    assert.equal(await readFile(join(dir, 'keep'), 'utf8'), 'untouched');
  }
});

test('one-folder CLI prints shareable JSON to stdout and medians to stderr', async t => {
  const root = await scratch(t);
  const { stdout, stderr } = await run('--temp', root, '--workers', '1', '--blocks', '3', '--rounds', '1');
  const report = JSON.parse(stdout);
  assert.equal(report.trials.length, 1);
  assert.equal(report.summary[0].label, 'A');
  assert.equal(report.workers, 1);
  assert.match(stderr, /A verified, medians/);
  assert.doesNotMatch(stdout + stderr, /storage-private-/);
  assert.deepEqual(await readdir(root), []);
});

test('storage inputs are bounded and CLI failures omit folder names', async t => {
  const root = await scratch(t);
  for (const options of [
    { blocks: 0 }, { blocks: 129 }, { rounds: 0 }, { rounds: 5 }, { rounds: 1.1 },
    { workers: -1 }, { workers: 17 }, { workers: NaN }, { temp: [] }, { temp: [root, root, root] },
    { temp: [root, join(root, '.')] }, { temp: [''] }, { temp: ['//server/share'] },
    { temp: ['\\\\server\\share'] }, { temp: ['https://invalid.example'] },
  ]) await assert.rejects(benchmarkStorage({ temp: [root], ...options }), /Expected|Specify/);
  await assert.rejects(run('--temp', join(root, 'missing')), error => {
    assert.equal(error.code, 1);
    assert.equal(error.stdout, '');
    assert.doesNotMatch(error.stderr, /storage-private-/);
    return true;
  });
  assert.deepEqual(await readdir(root), []);
});

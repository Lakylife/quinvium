// The Worker's node:fs keeps the state files in memory and hands every finished write to the Durable Object's storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, preload, readFileSync, renameSync, writeFileSync } from '../src/fs-shim.js';

test('state files: loaded, read, written atomically and persisted; temporary files are not persisted', () => {
  const saved = [];
  mount([['state/state.json', '{"a":1}']], (name, data) => saved.push([name, data]));
  assert.equal(readFileSync('/state/state.json', 'utf8'), '{"a":1}');
  assert.throws(() => readFileSync('/state/gatekeeper.json'), { code: 'ENOENT' });
  writeFileSync('/state/state.json.tmp', '{"a":2}');
  assert.deepEqual(saved, []);
  renameSync('/state/state.json.tmp', '/state/state.json');
  assert.equal(readFileSync('/state/state.json'), '{"a":2}');
  assert.deepEqual(saved, [['state/state.json', '{"a":2}']]);
  assert.throws(() => readFileSync('/state/state.json.tmp'), { code: 'ENOENT' });
});

test('the FAQ comes from the bundle', () => {
  mount([], () => {});
  preload('assistant/FAQ.md', '# FAQ');
  assert.equal(readFileSync('/anything/src/../assistant/FAQ.md'.replace('/src/..', ''), 'utf8'), '# FAQ');
});

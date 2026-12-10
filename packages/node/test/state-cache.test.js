// State nodes kept in memory (core/store.js NodeCache) and state reads that let the event loop run (core/executor.js Overlay).
import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeCache, nodeCacheBytes, Store } from '../src/core/store.js';
import { Overlay } from '../src/core/executor.js';

const MB = 2 ** 20;

test('the node cache keeps the most recently used nodes within its size', () => {
  const cache = new NodeCache(3 * (100 + 200));
  const node = (n) => new Uint8Array(100).fill(n);
  cache.set('a', node(1));
  cache.set('b', node(2));
  cache.set('c', node(3));
  cache.get('a');                       // a is used again: b is now the oldest
  cache.set('d', node(4));
  assert.equal(cache.get('b'), undefined);
  assert.deepEqual([...cache.map.keys()], ['c', 'a', 'd']);
  assert.equal(cache.bytes, 3 * 300);
  cache.set('a', node(9));              // a hash names one content: the node stays as it was
  assert.equal(cache.get('a')[0], 1);
  cache.set('huge', new Uint8Array(1000));
  cache.set('none', undefined);
  assert.equal(cache.map.size, 3, 'a node larger than the whole cache or a missing one is not kept');
  cache.clear();
  assert.equal(cache.map.size, 0);
  assert.equal(cache.bytes, 0);
});

test('the node cache takes a sixteenth of the memory, from 16 to 128 MB', () => {
  assert.equal(nodeCacheBytes(953 * MB), 59 * MB);
  assert.equal(nodeCacheBytes(1024 * MB), 64 * MB);
  assert.equal(nodeCacheBytes(128 * MB), 16 * MB);
  assert.equal(nodeCacheBytes(64 * 1024 * MB), 128 * MB);
});

test('a state node is read from the database once; nodes of a new block are ready for the next one', async () => {
  const store = new Store(':memory:');
  let reads = 0;
  const kvGet = store.kvGet.bind(store);
  store.kvGet = (k) => { reads += 1; return kvGet(k); };
  const key = 'ab'.repeat(32);
  const block = new Overlay(store);
  await block.put(key, new Uint8Array([1, 2, 3]));
  block.flush();
  assert.deepEqual(await new Overlay(store).get(key), new Uint8Array([1, 2, 3]));
  assert.equal(reads, 0, 'written by the previous block: from memory');
  store.nodes.clear();
  assert.deepEqual(await new Overlay(store).get(key), new Uint8Array([1, 2, 3]));
  assert.deepEqual(await new Overlay(store).get(key), new Uint8Array([1, 2, 3]));
  assert.equal(reads, 1, 'from the database once, then from memory');
  const missing = 'cd'.repeat(32);
  assert.equal(await new Overlay(store).get(missing), undefined);
  assert.equal(await new Overlay(store).get(missing), undefined);
  assert.equal(reads, 3, 'a node that is not there is not remembered as missing');
  store.close();
});

test('long state reads let the event loop run in between', async () => {
  // A slow disk: every read holds the thread for 2 ms, 150 reads for 300 ms.
  const slow = { kvGet: () => { const end = performance.now() + 2; while (performance.now() < end) { /* the disk */ } return new Uint8Array([1]); } };
  const overlay = new Overlay(slow);
  let ticks = 0;
  const timer = setInterval(() => { ticks += 1; }, 1);
  const start = performance.now();
  for (let i = 0; i < 150; i++) await overlay.get(i.toString(16).padStart(64, '0'));
  clearInterval(timer);
  const took = performance.now() - start;
  assert.ok(ticks >= 5, `timers ran ${ticks} times during ${Math.round(took)} ms of reads`);
  assert.ok(took < 1000, `the breaks cost little: ${Math.round(took)} ms`);
});

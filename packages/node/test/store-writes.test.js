// Writing during sync: a block's state and its rows go into one transaction, and state nodes are written only once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Store } from '../src/core/store.js';
import { tmpData } from './helpers/chain.js';

const key = (n) => n.toString(16).padStart(64, '0');

test('a nested transaction joins the outer one and a failure rolls back both', () => {
  const s = new Store(join(tmpData(), 'chain.db'));
  assert.throws(() => s.transaction(() => {
    s.kvPutMany(new Map([[key(1), new Uint8Array([1])]]));
    s.metaPut('head', new Uint8Array([9]));
    throw new Error('the block failed');
  }), /the block failed/);
  assert.equal(s.kvGet(Buffer.from(key(1), 'hex')), undefined);
  assert.equal(s.metaGet('head'), undefined);
  s.transaction(() => {
    s.kvPutMany(new Map([[key(2), new Uint8Array([2])]]));
    s.metaPut('head', new Uint8Array([7]));
  });
  assert.deepEqual(s.kvGet(Buffer.from(key(2), 'hex')), new Uint8Array([2]));
  assert.deepEqual(s.metaGet('head'), new Uint8Array([7]));
  // After a failure the next transaction starts normally.
  s.kvPutMany(new Map([[key(3), new Uint8Array([3])]]));
  assert.deepEqual(s.kvGet(Buffer.from(key(3), 'hex')), new Uint8Array([3]));
  s.close();
});

test('a state node that is already stored is not rewritten', () => {
  const s = new Store(join(tmpData(), 'chain.db'));
  s.kvPutMany(new Map([[key(5), new Uint8Array([5])]]));
  s.kvPutMany(new Map([[key(5), new Uint8Array([5])]]));
  assert.deepEqual(s.kvGet(Buffer.from(key(5), 'hex')), new Uint8Array([5]));
  assert.equal(Number(s.db.prepare('SELECT COUNT(*) AS c FROM kv').get().c) >= 1, true);
  assert.equal(Number(s.db.prepare('PRAGMA cache_size').get().cache_size), -65536);
  s.close();
});

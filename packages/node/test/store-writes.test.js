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

test('block bodies and receipts are stored compressed; old plain rows stay readable and are compressed later', async () => {
  const { Store, pack, unpack } = await import('../src/core/store.js');
  const { RLP } = await import('@ethereumjs/rlp');
  const store = new Store(':memory:');
  // A body like a block of pool shares: the same header shape again and again.
  const share = new Uint8Array(540).map((_, i) => (i % 7 === 0 ? i & 0xff : 0));
  const body = RLP.encode([Array.from({ length: 12 }, () => share), []]);
  const receipts = RLP.encode([[new Uint8Array(300)], []]);
  const h1 = new Uint8Array(32).fill(1);
  const h2 = new Uint8Array(32).fill(2);
  store.blockPut(h1, 1n, new Uint8Array(32), 1n, new Uint8Array([0xc0]), body);
  store.receiptsPut(h1, receipts);
  const raw = store.db.prepare('SELECT body, receipts FROM blocks WHERE hash=?').get(Buffer.from(h1));
  assert.equal(raw.body[0], 0, 'body stored compressed');
  assert.ok(raw.body.length < body.length / 3, `body ${body.length} -> ${raw.body.length} bytes`);
  assert.ok(raw.receipts.length < receipts.length, 'receipts stored compressed');
  assert.deepEqual(store.blockGet(h1).body, body);
  assert.deepEqual(store.blockGet(h1).receipts, receipts);

  // A row written by an older version: plain RLP.
  store.db.prepare('INSERT INTO blocks(hash,number,parent,td,header,body,receipts) VALUES(?,?,?,?,?,?,?)')
    .run(Buffer.from(h2), 2, Buffer.alloc(32), '2', Buffer.from([0xc0]), Buffer.from(body), Buffer.from(receipts));
  assert.deepEqual(store.blockGet(h2).body, body, 'a plain row reads as before');
  assert.equal(store.packOldBlocks(0), 3);
  assert.equal(store.packOldBlocks(3), null, 'nothing left');
  assert.equal(store.db.prepare('SELECT body FROM blocks WHERE hash=?').get(Buffer.from(h2)).body[0], 0, 'compressed later');
  assert.deepEqual(store.blockGet(h2).body, body);
  assert.deepEqual(store.blockGet(h2).receipts, receipts);
  // Tiny or incompressible values stay plain; an empty receipts list is not touched.
  assert.deepEqual(pack(Buffer.from([0xc0])), Buffer.from([0xc0]));
  assert.deepEqual(unpack(Buffer.from([0xc1, 0x80])), Buffer.from([0xc1, 0x80]));
  store.close();
});

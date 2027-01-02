import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { Block } from '../src/core/types.js';
import { Network } from '../src/p2p/network.js';
import { MSG } from '../src/p2p/wire.js';
import { mineMany, newChain } from './helpers/chain.js';

// The producer and consumer use the real dev chain in memory without any sockets.
// Advance only the monotonic clock to model a slow row independently of CI speed.
async function fixture(t) {
  const source = await newChain();
  t.after(() => source.close());
  await mineMany(source, 4);
  const target = await newChain();
  t.after(() => target.close());
  target.setClock(source.now());
  const network = chain => new Network({ chain, mempool: chain.mempool, port: 0 });
  const serving = network(source);
  const syncing = network(target);
  const penalties = [];
  const peer = {
    ready: true, channel: { queued: 0 }, headNumber: source.head.number,
    respond: (_type, _id, rows) => rows,
    misbehave(score, reason) { penalties.push({ score, reason }); },
    request(type, args) {
      if (type === MSG.GET_HEADERS) return serving._onGetHeaders(this, [1, ...args]);
      assert.equal(type, MSG.GET_BLOCKS);
      return serving._onGetBlocks(this, [1, ...args]);
    },
  };
  let elapsed = 0;
  t.mock.method(performance, 'now', () => elapsed);
  function delayFirst(object, key, pending) {
    const original = object[key];
    let calls = 0;
    t.mock.method(object, key, function (...args) {
      if (++calls === 1) {
        elapsed += 20;
        setImmediate(() => pending(calls));
      }
      return original.apply(this, args);
    });
  }
  return { source, target, syncing, peer, penalties, delayFirst };
}

test('slow header checks, SQLite lookups and body decoding each allow pending work before the next row', async t => {
  const { source, target, syncing, peer, penalties, delayFirst } = await fixture(t);
  const marks = [];
  const observe = name => calls => marks.push([name, calls, syncing.imported]);
  delayFirst(target.pow, 'quickCheck', observe('proof check'));
  delayFirst(target.store, 'blockHas', observe('lookup'));
  delayFirst(Block, 'decodeBody', observe('body'));
  const added = [];
  target.on('head', ({ block }) => added.push(block.header.number));
  await syncing._download(peer);
  assert.deepEqual(marks, [['proof check', 1, 0], ['lookup', 1, 0], ['body', 1, 0]]);
  assert.deepEqual(added, [1n, 2n, 3n, 4n]);
  assert.deepEqual(penalties, []);
  assert.equal(syncing.imported, 4);
  assert.deepEqual(target.head.hash(), source.head.hash());
  assert.deepEqual(target.head.stateRoot, source.head.stateRoot);
});

test('a fast batch reaches the first insert without an extra event-loop turn', async t => {
  const { target, syncing, peer } = await fixture(t);
  const check = target.pow.quickCheck.bind(target.pow);
  let observed;
  t.mock.method(target.pow, 'quickCheck', h => {
    if (h.number === 1n && observed === undefined) {
      observed = null;
      setImmediate(() => { observed = syncing.imported; });
    }
    return check(h);
  });
  await syncing._download(peer);
  assert.equal(observed, 1);
  assert.equal(syncing.imported, 4);
});

test('disconnecting during a slow decode abandons the whole unverified batch', async t => {
  const { syncing, target, peer, penalties, delayFirst } = await fixture(t);
  delayFirst(Block, 'decodeBody', () => { peer.channel.closed = true; });
  await syncing._download(peer);
  assert.equal(Block.decodeBody.mock.calls.length, 1);
  assert.equal(syncing.imported, 0);
  assert.equal(target.head.number, 0n);
  assert.deepEqual(penalties, []);
});

test('a malformed last body still prevents insertion of the entire batch after a yield', async t => {
  const { syncing, target, peer, penalties, delayFirst } = await fixture(t);
  let yielded = false;
  delayFirst(Block, 'decodeBody', () => { yielded = true; });
  peer.respond = (type, _id, rows) => {
    if (type === MSG.BLOCKS) rows.at(-1)[1] = new Uint8Array();
    return rows;
  };
  await syncing._download(peer);
  assert.ok(yielded);
  assert.equal(target.head.number, 0n);
  assert.equal(syncing.imported, 0);
  assert.equal(penalties.length, 1);
  assert.equal(penalties[0].score, 50);
  assert.match(penalties[0].reason, /malformed block/);
});

test('stop during the normal turn after insertion prevents the next insert', async t => {
  const { syncing, target, peer, penalties } = await fixture(t);
  target.once('head', () => { setImmediate(() => { syncing.stopped = true; }); });
  await syncing._download(peer);
  await nextTurn();
  assert.equal(syncing.imported, 1);
  assert.equal(target.head.number, 1n);
  assert.deepEqual(penalties, []);
});

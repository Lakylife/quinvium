import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setImmediate as turn } from 'node:timers/promises';
import { AetherNode } from '../src/node.js';
import { Store } from '../src/core/store.js';
import { mine, newChain } from './helpers/chain.js';

// Drive the same events as Network._sync without binding listeners or contacting peers.
function fixture(t, { dataDir = 'test', pruneState = true, chain } = {}) {
  const node = new AetherNode({ pruneState, log: () => {} });
  node.dataDir = dataDir;
  node.network = Object.assign(new EventEmitter(), { syncing: false, behind: false, stop() {} });
  node.chain = chain ?? Object.assign(new EventEmitter(), { store: new Store(':memory:'), close() { this.store.close(); } });
  node._watchMaintenance();
  t.after(() => { if (!node.stopping) return node.stop(); });
  return node;
}

function finish(node) {
  node.network.syncing = false;
  node.network.behind = false;
  node.network.emit('sync-end');
}

test('all imported heads defer maintenance until the final peer finishes, even if it adds no blocks', async t => {
  const opts = { keep: 4096 };
  const node = fixture(t, { pruneState: opts });
  const pack = t.mock.method(node, 'packHistoryInBackground', () => {});
  const prune = t.mock.method(node, 'pruneInBackground', () => {});
  node.network.syncing = true;
  node.chain.emit('head'); // before the network reports being behind
  node.network.behind = true;
  node.chain.emit('head');
  finish(node);
  setImmediate(() => { node.network.syncing = true; }); // Network._maybeSync follows sync-end
  await turn();
  await turn();
  assert.equal(pack.mock.callCount(), 0);
  assert.equal(prune.mock.callCount(), 0);
  finish(node);
  await turn();
  await turn();
  assert.equal(pack.mock.callCount(), 1);
  assert.deepEqual(prune.mock.calls.map(c => c.arguments), [[opts]]);
  finish(node);
  await turn();
  await turn();
  assert.equal(pack.mock.callCount(), 1, 'a sync without changes does no extra work');
  node.chain.emit('head');
  assert.equal(pack.mock.callCount(), 2, 'at the tip, maintenance runs immediately');
  assert.equal(prune.mock.callCount(), 2);
});

test('history packing saves its next block and resumes without needing another head', async t => {
  const node = fixture(t, { pruneState: false });
  const { store } = node.chain;
  const starts = [];
  t.mock.method(store, 'packOldBlocks', from => {
    starts.push(from);
    return from === 0 ? 123 : null;
  });
  const prune = t.mock.method(node, 'pruneInBackground', () => {});
  node.chain.emit('head');
  assert.equal(node.packing, true);
  node.network.syncing = true;
  await turn();
  assert.equal(node.packing, false);
  assert.deepEqual(starts, [0]);
  assert.equal(new TextDecoder().decode(store.metaGet('historyPackedFrom')), '123');
  assert.equal(store.metaGet('historyPacked'), undefined);
  finish(node);
  await turn();
  await turn();
  assert.deepEqual(starts, [0, 123]);
  assert.equal(new TextDecoder().decode(store.metaGet('historyPacked')), '1');
  assert.equal(prune.mock.callCount(), 0);
});

test('a sync starting during online pruning leaves its guard and completion intact', async t => {
  const chain = await newChain();
  const entered = Promise.withResolvers();
  const resume = Promise.withResolvers();
  const node = fixture(t, { chain, pruneState: {
    keep: 1, every: 1, slice: () => { entered.resolve(); return resume.promise; },
  } });
  chain.store.metaPut('historyPacked', Buffer.from('1'));
  try {
    await mine(chain);
    await entered.promise;
    node.network.syncing = true;
    assert.ok(chain.store.pruneGuard);
  } finally { resume.resolve(); }
  const result = await node.pruning;
  assert.equal(result.head, 1);
  assert.equal(chain.store.pruneGuard, null);
  assert.equal(new TextDecoder().decode(chain.store.metaGet('statePrunedAt')), '1');
});

test('shutdown cancels the queued idle check before closing the database', async t => {
  const node = fixture(t);
  const pack = t.mock.method(node, 'packHistoryInBackground', () => {});
  const prune = t.mock.method(node, 'pruneInBackground', () => {});
  node.network.syncing = true;
  node.chain.emit('head');
  finish(node);
  await turn();
  await node.stop();
  await turn();
  assert.equal(pack.mock.callCount(), 0);
  assert.equal(prune.mock.callCount(), 0);
});

test('memory-only nodes never schedule storage maintenance', async t => {
  const node = fixture(t, { dataDir: ':memory:' });
  assert.equal(node.chain.listenerCount('head'), 0);
  assert.equal(node.network.listenerCount('sync-end'), 0);
});

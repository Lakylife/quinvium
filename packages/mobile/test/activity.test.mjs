import test from 'node:test';
import assert from 'node:assert/strict';
import { RpcError } from '../src/core/jsonrpc.js';
import { activityFeed, recentRecipients, rowKind, withStatus } from '../src/core/activity.js';

const ME = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
const OTHER = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const POOL = '0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8';
const QU = 10n ** 18n;
const net = { chainId: 52401, symbol: 'QU' };

function chain(table) {
  const asked = [];
  const call = async (m, p) => {
    asked.push([m, p]);
    const v = table[m];
    if (v === undefined) throw new RpcError(`the method ${m} does not exist`);
    return typeof v === 'function' ? v(p) : v;
  };
  return { call, asked };
}

test('received, sent and pending payments, pool payouts and mining rewards in one list', async () => {
  const pending = { hash: '0xp1', from: ME, to: OTHER, value: (25n * QU).toString(), nonce: 9, chainId: 52401, at: 3_000_000, raw: '0xraw' };
  const { call } = chain({
    aether_txs: { items: [
      { hash: '0xa1', from: OTHER.toLowerCase(), to: ME.toLowerCase(), value: (20n * QU).toString(), status: '0x1', timestamp: 2000, blockNumber: 10, nonce: 1, input: '0x' },
      { hash: '0xa2', from: ME.toLowerCase(), to: OTHER.toLowerCase(), value: (250n * QU).toString(), status: '0x1', timestamp: 1000, blockNumber: 5, nonce: 8, input: '0x', gasUsed: '0x5208', effectiveGasPrice: '0x3b9aca00' },
    ] },
    aether_addressTransfers: { items: [] },
    aether_poolPayouts: { items: [{ hash: '0xb1', pool: POOL.toLowerCase(), amount: (4n * QU).toString(), timestamp: 2500, number: 12 }] },
    aether_pools: { items: [{ name: 'Quinvium Pool' }] },
    aether_minedByDay: { items: [{ start: 0, time: 500, blocks: 3, first: 1, last: 3, income: (12n * QU).toString() }] },
    eth_getTransactionReceipt: null,
    eth_blockNumber: '0x14',
    eth_getTransactionCount: '0x9',
    eth_getTransactionByHash: { hash: '0xp1' },
  });
  const feed = await activityFeed({ call, net, address: ME, sent: [pending] });
  assert.equal(feed.indexed, true);
  assert.deepEqual(feed.items.map((r) => r.id), ['0xp1', `payout:0xb1:${POOL.toLowerCase()}`, '0xa1', '0xa2', 'mined:0']);
  const [p, payout, inn, out, mined] = feed.items;
  assert.equal(p.status, 'pending');
  assert.equal(rowKind(p), 'pending');
  assert.equal(payout.poolName, 'Quinvium Pool');
  assert.equal(rowKind(payout), 'in');
  assert.equal(inn.from, OTHER);
  assert.equal(rowKind(inn), 'in');
  assert.equal(out.fee, (21000n * 10n ** 9n).toString());
  assert.equal(rowKind(out), 'out');
  assert.equal(mined.blocks, 3);
  assert.deepEqual(recentRecipients(feed.items, [pending], ME), [OTHER]);
});

test('a transaction whose nonce was used by another one never happens', async () => {
  const lost = { hash: '0xlost', from: ME, to: OTHER, value: '1', nonce: 3, chainId: 52401, at: 1 };
  const { call } = chain({ eth_getTransactionReceipt: null, eth_blockNumber: '0x64', eth_getTransactionCount: '0x5' });
  const [r] = await withStatus(call, [lost]);
  assert.equal(r.dropped, true);
  assert.equal(r.done, true);
});

test('a transaction the node forgot is sent again, the same one; a replaced one is not', async () => {
  const forgot = { hash: '0xf', from: ME, to: OTHER, value: '1', nonce: 3, chainId: 52401, at: 1, raw: '0xsigned' };
  const replaced = { ...forgot, hash: '0xr', raw: '0xold', replacedBy: '0xf' };
  const { call, asked } = chain({ eth_getTransactionReceipt: null, eth_blockNumber: '0x64', eth_getTransactionCount: '0x3', eth_getTransactionByHash: null, eth_sendRawTransaction: '0xf' });
  const out = await withStatus(call, [forgot, replaced]);
  assert.deepEqual(asked.filter(([m]) => m === 'eth_sendRawTransaction'), [['eth_sendRawTransaction', ['0xsigned']]]);
  assert.ok(out.every((r) => r.pending));
});

test('a mined transaction is not checked again, and a failed one shows as failed', async () => {
  const sent = [{ hash: '0xok', from: ME, nonce: 1, chainId: 52401, at: 2, value: '5' }, { hash: '0xbad', from: ME, nonce: 2, chainId: 52401, at: 1, value: '5' }];
  const { call, asked } = chain({ eth_getTransactionReceipt: ([h]) => ({ status: h === '0xok' ? '0x1' : '0x0' }) });
  const feed = await activityFeed({ call, net, address: ME, sent });
  assert.equal(feed.indexed, false);
  assert.deepEqual(feed.items.map((r) => r.status), ['ok', 'failed']);
  assert.ok(feed.sent.every((a) => a.done));
  const before = asked.length;
  await withStatus(call, feed.sent);
  assert.equal(asked.length, before);
});

test('other networks and other accounts stay out of the list', async () => {
  const sent = [{ hash: '0x1', from: OTHER, chainId: 52401, at: 1, value: '1', nonce: 0 }, { hash: '0x2', from: ME, chainId: 52402, at: 1, value: '1', nonce: 0 }];
  const { call } = chain({});
  const feed = await activityFeed({ call, net, address: ME, sent });
  assert.deepEqual(feed.items, []);
  assert.equal(feed.sent.length, 2);
});

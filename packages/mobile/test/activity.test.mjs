import test from 'node:test';
import assert from 'node:assert/strict';
import { RpcError } from '../src/core/jsonrpc.js';
import { activityFeed, emptyPages, moreActivity, refreshPages, recentRecipients, rowKind, withStatus } from '../src/core/activity.js';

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

function pagedChain({ txs = [], transfers = [], payouts = [], mined = [] }) {
  const page = (list, limit, offset) => ({ total: list.length, items: list.slice(offset, offset + limit) });
  return chain({
    aether_txs: ([f]) => page(txs, f.limit, f.offset ?? 0),
    aether_addressTransfers: ([, limit, offset]) => page(transfers, limit, offset),
    aether_poolPayouts: ([, limit, offset]) => page(payouts, limit, offset),
    aether_minedByDay: ([, f]) => ({ items: mined.filter((d) => d.age < f.days) }),
    aether_pools: { items: [] },
    eth_call: () => { throw new RpcError('no token'); },
  });
}
const tx = (n, time) => ({ hash: `0x${n.toString(16).padStart(4, '0')}`, from: OTHER.toLowerCase(), to: ME.toLowerCase(), value: '1', status: '0x1', timestamp: time, blockNumber: time, nonce: n, input: '0x' });

test('the list goes down to where every source is complete, and Show more reads the next pages', async () => {
  const txs = Array.from({ length: 75 }, (_, i) => tx(i, 1000 - i));
  const transfers = [990, 950, 900].map((time, i) => ({ hash: `0xt${i}`, token: '0x00000000000000000000000000000000000000aa', from: OTHER, to: ME, value: '5', timestamp: time, number: time }));
  const { call, asked } = pagedChain({ txs, transfers });
  let feed = await activityFeed({ call, net, address: ME, sent: [] });
  assert.equal(feed.items.length, 31);   // 30 payments down to 971 and the token transfer at 990
  assert.equal(feed.more, true);
  assert.equal(feed.items.at(-1).time, 971_000);
  feed = await moreActivity({ call, net, address: ME, sent: [], pages: feed.pages });
  assert.equal(feed.items.length, 62);
  assert.ok(asked.some(([m, p]) => m === 'aether_txs' && p[0].offset === 30));
  assert.ok(!asked.some(([m, p]) => m === 'aether_addressTransfers' && p[2] > 0), 'a source read to its end is not read again');
  feed = await moreActivity({ call, net, address: ME, sent: [], pages: feed.pages });
  assert.equal(feed.items.length, 78);
  assert.equal(feed.more, false);
  const times = feed.items.map((r) => r.time);
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
  // A refresh keeps the older pages and adds what is new on top.
  txs.unshift(tx(999, 2000));
  feed = await activityFeed({ call, net, address: ME, sent: [], pages: feed.pages });
  assert.equal(feed.items.length, 79);
  assert.equal(feed.more, false);
});

test('when a refresh does not reach the pages read before, the list starts again from the new page', async () => {
  const old = Array.from({ length: 10 }, (_, i) => tx(i, 100 - i));
  let { call } = pagedChain({ txs: old });
  let pages = await refreshPages(call, ME, emptyPages());
  assert.equal(pages.txs.length, 10);
  assert.equal(pages.done.txs, true);
  const many = [...Array.from({ length: 40 }, (_, i) => tx(500 + i, 3000 - i)), ...old];
  ({ call } = pagedChain({ txs: many }));
  pages = await refreshPages(call, ME, pages);
  assert.equal(pages.txs.length, 30);
  assert.equal(pages.done.txs, false);
  assert.equal(pages.txs.at(-1).timestamp, 2971);
});

test('a miner gets more days of mining rewards with Show more, up to 31', async () => {
  const mined = [{ start: 0, time: 10, blocks: 1, income: '1', first: 1, last: 1, age: 3 }, { start: 86400, time: 86410, blocks: 2, income: '2', first: 2, last: 3, age: 10 }];
  const { call, asked } = pagedChain({ mined });
  let feed = await activityFeed({ call, net, address: ME, sent: [] });
  assert.equal(feed.items.filter((r) => r.kind === 'mining').length, 1);
  assert.equal(feed.more, true);
  for (let i = 0; i < 4; i++) feed = await moreActivity({ call, net, address: ME, sent: [], pages: feed.pages });
  assert.equal(feed.items.filter((r) => r.kind === 'mining').length, 2);
  assert.deepEqual(asked.filter(([m]) => m === 'aether_minedByDay').map(([, p]) => p[1].days), [7, 14, 21, 28, 31]);
  assert.equal(feed.more, false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { AbiCoder } from 'ethers';
import { RpcError } from '../src/core/jsonrpc.js';
import { addressSummary, blockDetail, blockTxs, recentBlocks, tokenBalances, tokenInfo, usedAccounts } from '../src/core/chain.js';

test('the latest blocks from the node\'s summary, or block by block', async () => {
  const quick = await recentBlocks(async () => [{ number: 113412, txCount: 2, timestamp: 10, hash: '0x1' }, { number: 113411, txCount: 0, timestamp: 5, hash: '0x2' }]);
  assert.deepEqual(quick.map((b) => [b.number, b.txs]), [[113412, 2], [113411, 0]]);
  const slow = await recentBlocks(async (m, p) => {
    if (m === 'aether_recentBlocks') throw new RpcError('the method does not exist');
    if (m === 'eth_blockNumber') return '0x2';
    return { number: p[0], timestamp: '0x10', transactions: p[0] === '0x2' ? ['0xa'] : [], hash: `h${p[0]}` };
  }, 5);
  assert.deepEqual(slow.map((b) => [b.number, b.txs]), [[2, 1], [1, 0], [0, 0]]);
});

test('tokens with a balance, read from their contracts', async () => {
  const c = AbiCoder.defaultAbiCoder();
  const call = async (m, p) => {
    if (m === 'aether_addressInfo') return { tokens: ['0xt1', '0xt2'] };
    const [{ to, data }] = p;
    if (data === '0x95d89b41') return c.encode(['string'], [to === '0xt1' ? 'USDT' : 'ZERO']);
    if (data === '0x313ce567') return c.encode(['uint8'], [6]);
    return c.encode(['uint256'], [to === '0xt1' ? 1_500_000n : 0n]);
  };
  assert.deepEqual(await tokenBalances(call, '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'), [{ token: '0xt1', symbol: 'USDT', decimals: 6, balance: '1500000' }]);
});

test('used accounts of a restored phrase are found again', async () => {
  const used = new Set([1, 2, 5]);
  const call = async (m, [a]) => (used.has(Number(a.slice(1))) ? (m === 'eth_getBalance' ? '0x1' : '0x0') : '0x0');
  assert.equal(await usedAccounts(call, (i) => `a${i}`), 5);
  assert.equal(await usedAccounts(async () => '0x0', (i) => `a${i}`), 0);
});

test('one block with the miner\'s income, or without it on a node that has no aether_blockIncome', async () => {
  const header = { number: '0x10', hash: '0xh', parentHash: '0xp', miner: '0xM', timestamp: '0x64', transactions: ['0xa', '0xb'], gasUsed: '0x5208', gasLimit: '0x1c9c380', baseFeePerGas: '0x7', difficulty: '0x100' };
  const full = await blockDetail(async (m) => (m === 'eth_getBlockByNumber' ? header : { reward: '4000000000000000000', baseFees: '147000', tips: '3' }), 16);
  assert.equal(full.number, 16);
  assert.equal(full.time, 100_000);
  assert.equal(full.txCount, 2);
  assert.equal(full.reward, 4n * 10n ** 18n);
  assert.equal(full.fees, 147003n);
  assert.equal(full.gasUsed, 21000n);
  const plain = await blockDetail(async (m) => {
    if (m === 'aether_blockIncome') throw new RpcError('the method does not exist');
    return header;
  }, 16);
  assert.equal(plain.reward, null);
  assert.equal(plain.fees, null);
  assert.equal(await blockDetail(async (m) => (m === 'eth_getBlockByNumber' ? null : {}), 99), null);
  // A node that does not answer is not mistaken for one without the method.
  await assert.rejects(blockDetail(async () => { throw new Error('down'); }, 16));
});

test('the transactions of a block, a page at a time, from the index or from the block itself', async () => {
  const indexed = await blockTxs(async (m, [f]) => {
    assert.deepEqual(f, { fromBlock: 16, toBlock: 16, order: 'asc', limit: 2, offset: 2 });
    return { total: 5, items: [{ hash: '0x3', from: '0xa', to: '0xb', value: '0x10', status: 1 }, { hash: '0x4', from: '0xa', to: null, value: '0', status: 0 }] };
  }, 16, { limit: 2, offset: 2 });
  assert.deepEqual(indexed, { total: 5, items: [{ hash: '0x3', from: '0xa', to: '0xb', value: '16', ok: true }, { hash: '0x4', from: '0xa', to: null, value: '0', ok: false }] });
  const plain = await blockTxs(async (m) => {
    if (m === 'aether_txs') throw new RpcError('the method does not exist');
    return { transactions: [1, 2, 3].map((i) => ({ hash: `0x${i}`, from: '0xa', to: '0xb', value: `0x${i}` })) };
  }, 16, { limit: 2, offset: 2 });
  assert.deepEqual(plain, { total: 3, items: [{ hash: '0x3', from: '0xa', to: '0xb', value: '3', ok: null }] });
});

test('a token: symbol, name, decimals and balance; what the contract does not answer stays empty', async () => {
  const c = AbiCoder.defaultAbiCoder();
  const call = async (m, [{ data }]) => {
    if (data === '0x95d89b41') return c.encode(['string'], ['USDT']);
    if (data === '0x06fdde03') throw new RpcError('execution reverted');
    if (data === '0x313ce567') return c.encode(['uint8'], [6]);
    return c.encode(['uint256'], [1_500_000n]);
  };
  assert.deepEqual(await tokenInfo(call, '0xt1', '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'), { token: '0xt1', symbol: 'USDT', name: null, decimals: 6, balance: '1500000' });
});

test('what the index knows about an address, or nothing on a node without the index', async () => {
  const s = await addressSummary(async (m) => (m === 'aether_addressInfo'
    ? { sent: { count: 3, value: 2.5e18, fees: 63000000000000, failed: 0 }, received: { count: 4, value: 1.2e19 }, mined: { blocks: 2, income: 8e18 }, poolPayouts: 1 }
    : { total: 1, sum: '700000000000000000', items: [] }), '0xa');
  assert.deepEqual(s, {
    received: { count: 4, value: 12n * 10n ** 18n },
    sent: { count: 3, value: 25n * 10n ** 17n, fees: 63000000000000n },
    mined: { blocks: 2, income: 8n * 10n ** 18n },
    payouts: { count: 1, sum: 7n * 10n ** 17n },
  });
  assert.equal(await addressSummary(async () => { throw new RpcError('the method does not exist'); }, '0xa'), null);
  // Floating-point sums come back as the amounts they stand for.
  const f = await addressSummary(async (m) => (m === 'aether_addressInfo'
    ? { sent: { count: 1, value: 342.75e18, fees: 336000e9 }, received: { count: 2, value: 1561.25e18 }, mined: { blocks: 0, income: 0 } }
    : { total: 0, items: [] }), '0xa');
  assert.equal(f.received.value, 156125n * 10n ** 16n);
  assert.equal(f.sent.value, 34275n * 10n ** 16n);
  assert.equal(f.sent.fees, 336000n * 10n ** 9n);
  assert.equal(f.payouts.sum, null);
});

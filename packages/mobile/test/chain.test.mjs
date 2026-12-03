import test from 'node:test';
import assert from 'node:assert/strict';
import { AbiCoder } from 'ethers';
import { RpcError } from '../src/core/jsonrpc.js';
import { recentBlocks, tokenBalances, usedAccounts } from '../src/core/chain.js';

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

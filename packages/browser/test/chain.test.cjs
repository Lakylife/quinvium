'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ethers } = require('../../extension/ethers.umd.min.js');
const { createChain, imageFromTokenUri, pricePerYear } = require('../src/chain.cjs');
const { createFakeNode } = require('./fake-node.cjs');

const ALICE = ethers.getAddress('0x51eb7bf2465b0198c7eaa7e6b9efd21cc95c2730');
const BOB = ethers.getAddress('0x9b6424f43effce985f90dc996b7f3714dec57e5e');
const NFT = ethers.getAddress('0x0adccf762a0a57c0dd16a661bf624a478e7677c3');
const DAY = 86400;
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#FFCD02"/></svg>';

function setup(options) {
  const node = createFakeNode(options);
  let clock = 1_000_000;
  const chain = createChain({ rpc: node.rpc, ethers, now: () => clock });
  return { node, chain, tick: (ms) => { clock += ms; } };
}
const blockCalls = (node) => node.state.log.filter((m) => m === 'eth_getBlockByNumber').length;

test('home: the latest 16 blocks, block time, hashrate and miners\' names', async () => {
  const { node, chain } = setup({ head: 1000 });
  node.register('alice', { owner: ALICE, primary: true });
  const d = await chain.home();
  assert.equal(d.chainId, 52401);
  assert.equal(d.head, 1000);
  assert.equal(d.node, 'local');
  assert.equal(d.blocks.length, 16);
  assert.deepEqual(d.blocks.map((b) => b.number), Array.from({ length: 16 }, (_, i) => 1000 - i));
  assert.equal(d.blockTime, 30);
  assert.equal(d.hashrate, Number(node.DIFFICULTY) / 30);
  const first = d.blocks[0];
  assert.equal(first.hash, node.hashOf(1000));
  assert.equal(first.time, node.timeOf(1000));
  assert.equal(first.txs, 1000 % 4);
  // Block 1000 is mined by the second miner; alice (the first miner) has a primary name.
  assert.equal(first.miner, node.state.miners[1000 % 3]);
  const byAlice = d.blocks.find((b) => b.miner === ALICE);
  assert.equal(byAlice.minerName, 'alice');
  assert.ok(d.blocks.filter((b) => b.miner !== ALICE).every((b) => b.minerName === null));
});

test('home: kept for 5 seconds, then only the new block is fetched', async () => {
  const { node, chain, tick } = setup({ head: 500 });
  await chain.home();
  const before = node.state.log.length;
  await chain.home();
  assert.equal(node.state.log.length, before, 'no request within 5 seconds');
  tick(5000);
  node.state.head = 501;
  const calls = blockCalls(node);
  const d = await chain.home();
  assert.equal(blockCalls(node) - calls, 1, 'only block 501 is fetched');
  assert.equal(d.head, 501);
  assert.equal(d.blocks.length, 16);
  assert.equal(d.blocks[15].number, 486);
});

test('home: after a reorganisation the replaced blocks are fetched again', async () => {
  const { node, chain, tick } = setup({ head: 700 });
  await chain.home();
  // Blocks 698 to 700 are replaced and block 701 follows the new ones.
  for (const n of [698, 699, 700]) node.state.forks.set(n, 1);
  node.state.head = 701;
  tick(5000);
  const first = await chain.home();
  assert.deepEqual(first.blocks.map((b) => b.number), [701], 'blocks that do not link up are not shown');
  tick(5000);
  const again = await chain.home();
  assert.equal(again.blocks.length, 16);
  for (const b of again.blocks) assert.equal(b.hash, node.hashOf(b.number), `block ${b.number}`);
});

test('home: a young chain has fewer blocks', async () => {
  const { chain } = setup({ head: 2 });
  const d = await chain.home();
  assert.deepEqual(d.blocks.map((b) => b.number), [2, 1, 0]);
  const one = await setup({ head: 0 }).chain.home();
  assert.equal(one.blockTime, null);
  assert.equal(one.hashrate, null);
});

test('name: a registered name with its address, balance, owner, primary name and on-chain avatar', async () => {
  const { node, chain } = setup();
  node.register('alice', { owner: BOB, target: ALICE, years: 2, primary: true });
  node.state.balances.set(ALICE.toLowerCase(), 12_345_000_000_000_000_000n);
  node.state.avatars.set(ALICE.toLowerCase(), { nft: NFT, tokenId: 7n });
  node.state.tokenUris.set(`${NFT.toLowerCase()}:7`, `data:application/json;base64,${b64(JSON.stringify({ name: 'Avatar #7', image: `data:image/svg+xml;base64,${b64(SVG)}` }))}`);
  const r = await chain.name('Alice');
  assert.equal(r.name, 'alice');
  assert.equal(r.valid, true);
  assert.equal(r.registered, true);
  assert.equal(r.address, ALICE);
  assert.equal(r.owner, BOB);
  assert.equal(r.balance, '12.345');
  assert.equal(r.primary, true);
  assert.equal(r.avatar, `data:image/svg+xml;base64,${b64(SVG)}`);
  assert.equal(r.expires, node.now() + 2 * 365 * DAY);
  assert.equal(r.block, node.state.head);
  assert.equal(r.node, 'local');
  assert.equal(r.price, 1);
});

test('name: not the primary name, and no avatar when the picture is not stored on chain', async () => {
  const { node, chain } = setup();
  node.register('alice', { owner: ALICE });
  node.register('alice2', { owner: ALICE, primary: true });
  node.state.avatars.set(ALICE.toLowerCase(), { nft: NFT, tokenId: 1n });
  node.state.tokenUris.set(`${NFT.toLowerCase()}:1`, `data:application/json;base64,${b64(JSON.stringify({ image: 'https://example.com/a.png' }))}`);
  const r = await chain.name('alice');
  assert.equal(r.registered, true);
  assert.equal(r.primary, false);
  assert.equal(r.avatar, null);
});

test('name: an avatar whose NFT fails is left out, the name still shows', async () => {
  const { node, chain } = setup();
  node.register('alice', { owner: ALICE });
  node.state.avatars.set(ALICE.toLowerCase(), { nft: NFT, tokenId: 99n });   // tokenURI reverts
  const r = await chain.name('alice');
  assert.equal(r.registered, true);
  assert.equal(r.avatar, null);
});

test('name: free, expired (renewable by the owner) and expired past the grace period', async () => {
  const { node, chain } = setup();
  const free = await chain.name('nobody');
  assert.deepEqual(
    { registered: free.registered, expired: free.expired, free: free.free, renewUntil: free.renewUntil, price: free.price },
    { registered: false, expired: false, free: true, renewUntil: null, price: 1 },
  );
  node.state.names.set('old', { owner: ALICE, target: ALICE, expires: node.now() - 10 * DAY });
  const expired = await chain.name('old');
  assert.equal(expired.registered, false);
  assert.equal(expired.expired, true);
  assert.equal(expired.free, false);
  assert.equal(expired.renewUntil, node.now() - 10 * DAY + 30 * DAY);
  assert.equal(expired.price, 50);
  node.state.names.set('gone', { owner: ALICE, target: ALICE, expires: node.now() - 31 * DAY });
  const gone = await chain.name('gone');
  assert.equal(gone.expired, true);
  assert.equal(gone.free, true);
  // The last second of a registration still counts, as in AetherNames.resolve.
  node.state.names.set('edge', { owner: ALICE, target: ALICE, expires: node.now() });
  assert.equal((await chain.name('edge')).registered, true);
});

test('name: invalid names are not looked up', async () => {
  const { node, chain } = setup();
  for (const bad of ['ab', '-ab', 'ab-', 'a_b', 'a'.repeat(33), '', 'ján', 'a.b']) {
    const r = await chain.name(bad);
    assert.equal(r.valid, false, bad);
  }
  assert.equal(node.state.log.length, 0);
  assert.equal((await chain.name('ABC')).name, 'abc');
});

test('prices follow AetherNames.pricePerYear', () => {
  assert.equal(pricePerYear('abc'), 50);
  assert.equal(pricePerYear('abcd'), 10);
  assert.equal(pricePerYear('abcde'), 1);
});

test('avatar pictures: only images stored on chain, never from a server', () => {
  const json = (meta) => `data:application/json;base64,${b64(JSON.stringify(meta))}`;
  const svg64 = `data:image/svg+xml;base64,${b64(SVG)}`;
  assert.equal(imageFromTokenUri(json({ image: svg64 })), svg64);
  assert.equal(imageFromTokenUri(json({ image: SVG })), svg64, 'raw SVG');
  assert.equal(imageFromTokenUri(json({ image: `data:image/svg+xml;utf8,${encodeURIComponent(SVG)}` })), svg64, 'URL-encoded SVG');
  assert.equal(imageFromTokenUri(json({ image_data: SVG })), svg64, 'image_data');
  assert.equal(imageFromTokenUri(`data:application/json,${encodeURIComponent(JSON.stringify({ image: svg64 }))}`), svg64, 'plain JSON');
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(imageFromTokenUri(json({ image: png })), png);
  for (const bad of [
    json({ image: 'https://example.com/a.png' }),
    json({ image: 'ipfs://bafy/1.png' }),
    json({ image: 'data:text/html;base64,PHNjcmlwdD4=' }),
    json({ image: 'javascript:alert(1)' }),
    json({ image: `data:image/svg+xml;base64,${'A'.repeat(200_001)}` }),
    json({ name: 'no image' }),
    'https://example.com/meta.json',
    'data:application/json;base64,not json',
    '',
    null,
  ]) assert.equal(imageFromTokenUri(bad), null, String(bad).slice(0, 60));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { HDNodeWallet } from 'ethers';
import { accountAt, addressOfKey, checkPhrase, cleanKey, newPhrase, normalizePhrase, quizChoices, quizPositions, rootFromPhrase, suggestWords } from '../src/core/wallet.js';
import { seededBytes } from './fake-chain.mjs';

const HARDHAT = 'test test test test test test test test test test test junk';

test('accounts are m/44\'/60\'/0\'/0/n, the same as other wallets of the same phrase', () => {
  const root = rootFromPhrase(HARDHAT);
  assert.equal(accountAt(root, 0).address, '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
  assert.equal(accountAt(root, 1).address, '0x70997970C51812dc3A010C7d01b50e0d17dc79C8');
  assert.equal(accountAt(root, 0).privateKey, '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
});

test('a 24-word phrase from the desktop app gives the same accounts', () => {
  const phrase = newPhrase(seededBytes(7));
  assert.equal(phrase.split(' ').length, 24);
  const root = rootFromPhrase(phrase);
  for (const i of [0, 1, 5]) assert.equal(accountAt(root, i).address, HDNodeWallet.fromPhrase(phrase, undefined, `m/44'/60'/0'/0/${i}`).address);
});

test('a new phrase needs 32 secure random bytes', () => {
  assert.equal(newPhrase(() => new Uint8Array(32)), `${'abandon '.repeat(23)}art`);
  assert.throws(() => newPhrase(() => new Uint8Array(16)), /secure random/);
  assert.throws(() => newPhrase(() => [1, 2, 3]), /secure random/);
});

test('typed phrases are cleaned up and checked word by word', () => {
  assert.equal(normalizePhrase('  Test\tTEST\n test  '), 'test test test');
  assert.deepEqual(checkPhrase(HARDHAT).valid, true);
  assert.deepEqual(checkPhrase(`${HARDHAT.replace('junk', 'jink')}`).unknown, [11]);
  assert.equal(checkPhrase(HARDHAT.replace('junk', 'test')).valid, false);   // checksum
  assert.equal(checkPhrase('test test').count, 2);
  assert.equal(checkPhrase('').count, 0);
  assert.throws(() => rootFromPhrase('test test'), /Invalid recovery phrase/);
});

test('word suggestions while typing', () => {
  assert.deepEqual(suggestWords('sau'), ['sauce', 'sausage']);
  assert.deepEqual(suggestWords('zo'), ['zone', 'zoo']);
  assert.deepEqual(suggestWords(''), []);
  assert.equal(suggestWords('a', 4).length, 4);
});

test('private keys with or without 0x', () => {
  const key = 'ac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
  assert.equal(cleanKey(key), `0x${key}`);
  assert.equal(cleanKey(` 0x${key} `), `0x${key}`);
  assert.equal(addressOfKey(cleanKey(key)), '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
  assert.throws(() => cleanKey('0x1234'), /Invalid private key/);
  assert.throws(() => cleanKey(`0x${'0'.repeat(64)}`), /Invalid private key/);
});

test('the backup check asks for three different words with plausible decoys', () => {
  const rnd = seededBytes(3);
  for (let k = 0; k < 50; k++) {
    const pos = quizPositions(rnd);
    assert.equal(pos.length, 3);
    assert.equal(new Set(pos).size, 3);
    assert.ok(pos.every((p) => p >= 0 && p < 24));
    assert.deepEqual(pos, [...pos].sort((a, b) => a - b));
  }
  const words = HARDHAT.split(' ');
  const unique = 'abandon ability able about above absent absorb abstract absurd abuse access accident'.split(' ');
  const choices = quizChoices(unique, 4, rnd);
  assert.equal(choices.length, 3);
  assert.ok(choices.includes('above'));
  assert.equal(new Set(choices).size, 3);
  assert.ok(quizChoices(words, 11, rnd).includes('junk'));
});

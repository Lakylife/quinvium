import test from 'node:test';
import assert from 'node:assert/strict';
import { pinMatches, pinRecord, waitAfter, weakPin } from '../src/core/pin.js';
import { seededBytes } from './fake-chain.mjs';

test('only a salted hash of the PIN is kept', () => {
  const r = pinRecord('482915', seededBytes(9));
  assert.equal(JSON.stringify(r).includes('482915'), false);
  assert.ok(pinMatches('482915', r));
  assert.equal(pinMatches('482916', r), false);
  assert.equal(pinMatches('', r), false);
  assert.equal(pinMatches('482915', null), false);
  const again = pinRecord('482915', seededBytes(10));
  assert.notEqual(again.hash, r.hash);   // a different salt
});

test('PINs anyone would try first are refused', () => {
  for (const p of ['000000', '111111', '123456', '654321', '234567', '121212', '12345', 'abcdef']) assert.ok(weakPin(p), p);
  for (const p of ['482915', '109283', '135790']) assert.equal(weakPin(p), false, p);
});

test('wrong PINs make the next try wait longer', () => {
  assert.equal(waitAfter(4), 0);
  assert.equal(waitAfter(5), 30_000);
  assert.equal(waitAfter(6), 60_000);
  assert.equal(waitAfter(9), 3_600_000);
  assert.equal(waitAfter(40), 3_600_000);
});

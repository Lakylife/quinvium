import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePayment } from '../src/core/payment.js';

const A = '0x7ec85f6DFD7bAa9f4D0Ff93713a7297150a23E5a';

test('payment links and plain addresses, as in the extension', () => {
  assert.deepEqual(parsePayment(` ${A} `), { to: A });
  assert.deepEqual(parsePayment(`ethereum:${A}@52401?value=1.5e18`), { to: A, chainId: 52401, wei: '1500000000000000000' });
  assert.deepEqual(parsePayment(`quinvium:${A}?amount=2.25`), { to: A, amount: '2.25' });
  assert.deepEqual(parsePayment(`ethereum:pay-${A}@52402`), { to: A, chainId: 52402 });
  assert.deepEqual(parsePayment(`ethereum:${A}?value=100`), { to: A, wei: '100' });
  assert.equal(parsePayment('hello'), null);
  assert.equal(parsePayment('0x123'), null);
  assert.equal(parsePayment(`bitcoin:${A}`), null);
});

test('odd values in a link are ignored, not guessed', () => {
  assert.deepEqual(parsePayment(`ethereum:${A}?value=1.5`), { to: A });          // not a whole number of wei
  assert.deepEqual(parsePayment(`ethereum:${A}?value=abc`), { to: A });
  assert.deepEqual(parsePayment(`ethereum:${A}?amount=-3`), { to: A });
  assert.deepEqual(parsePayment(`ethereum:${A}?value=%E0%A4%A`), { to: A });     // broken escape
});

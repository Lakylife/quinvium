import test from 'node:test';
import assert from 'node:assert/strict';
import { amountInput, amountParts, formatAmount, formatExact, formatFee, formatPrice, localDecimal, parseAmount, separators } from '../src/core/amounts.js';

const QU = 10n ** 18n;

test('amounts typed on any keyboard', () => {
  assert.equal(parseAmount('1.5'), 15n * 10n ** 17n);
  assert.equal(parseAmount('1,5'), 15n * 10n ** 17n);
  assert.equal(parseAmount(' 25 '), 25n * QU);
  assert.equal(parseAmount('.5'), 5n * 10n ** 17n);
  assert.equal(parseAmount('5.'), 5n * QU);
  assert.equal(parseAmount('1 000,5'), 10005n * 10n ** 17n);
  assert.equal(parseAmount('0.000000000000000001'), 1n);
  assert.equal(parseAmount('0'), 0n);
});

test('anything else is not an amount, and "1,000" never means a thousand', () => {
  for (const t of ['', '.', 'abc', '1.2.3', '1,000.5', '-1', '1e18', '0.0000000000000000001', '0x10']) assert.equal(parseAmount(t), null, t);
  assert.equal(parseAmount('1,000'), QU);
});

test('amounts in lists: cut, never rounded up, with the language\'s separators', () => {
  assert.equal(formatAmount(1284537199n * 10n ** 12n), '1,284.5371');
  assert.equal(formatAmount(1284537199n * 10n ** 12n, { lang: 'cs' }), '1 284,5371');
  assert.equal(formatAmount(25n * QU), '25.0000');
  assert.equal(formatAmount(-25n * QU), '−25.0000');
  assert.equal(formatAmount(99999n * 10n ** 13n), '0.9999');
  assert.equal(formatAmount(1n), '<0.0001');
  assert.equal(formatAmount(0n), '0.0000');
  assert.deepEqual(amountParts(12345n * 10n ** 16n), { negative: false, whole: '123', fraction: '.4500', tiny: false });
});

test('exact amounts and fees as an upper bound', () => {
  assert.equal(formatExact(25n * QU), '25');
  assert.equal(formatExact(25000021n * 10n ** 12n), '25.000021');
  assert.equal(formatExact(1n, { lang: 'cs' }), '0,000000000000000001');
  assert.equal(formatFee(21000n * 10n ** 9n), '0.000021');
  assert.equal(formatFee(21000n * 1234567891n), '0.000026');   // 0.0000259... rounded up
  assert.equal(formatFee(0n), '0');
});

test('a value for the amount field keeps every digit', () => {
  assert.equal(amountInput(15n * 10n ** 17n), '1.5');
  assert.equal(amountInput(1234n * QU + 5n, { lang: 'cs' }), '1234,000000000000000005');
  assert.equal(parseAmount(amountInput(1234n * QU + 5n, { lang: 'cs' })), 1234n * QU + 5n);
});

test('every language of the app writes numbers its own way, with digits 0–9', () => {
  const v = 1284537199n * 10n ** 12n;
  const shown = Object.fromEntries(['en', 'cs', 'de', 'es', 'fr', 'ja', 'zh', 'ar'].map((lang) => [lang, formatAmount(v, { lang })]));
  assert.deepEqual(shown, {
    en: '1,284.5371', cs: '1 284,5371', de: '1.284,5371', es: '1.284,5371', fr: '1 284,5371', ja: '1,284.5371', zh: '1,284.5371', ar: '1,284.5371',
  });
  // What a field shows can be typed back.
  for (const lang of Object.keys(shown)) assert.equal(parseAmount(amountInput(v, { lang })), v, lang);
  assert.deepEqual(separators('de'), { group: '.', decimal: ',' });
  assert.equal(localDecimal('12.5', 'fr'), '12,5');
  assert.equal(localDecimal('12.5', 'ja'), '12.5');
});

test('prices keep four digits after the first one that is not zero', () => {
  assert.equal(formatPrice(5n * 10n ** 16n), '0.05');
  assert.equal(formatPrice(1234n * 10n ** 12n), '0.001234');
  assert.equal(formatPrice(15n * 10n ** 17n, { lang: 'cs' }), '1,50');
  assert.equal(formatPrice(1234n * 10n ** 14n, { lang: 'de' }), '0,1234');
  assert.equal(formatPrice(12345678n * 10n ** 14n), '1,234.5678');
  assert.equal(formatPrice(3n, { decimals: 6 }), '0.000003');
  assert.equal(formatPrice(0n), '0.00');
});

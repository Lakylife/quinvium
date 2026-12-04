// Dates, numbers and percentages as each language of the app writes them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatDateTime, formatPercent, groupNumber } from '../src/core/format.js';

const at = new Date(2026, 11, 4, 14, 5).getTime();

test('dates and times in every language, with a 24-hour clock', () => {
  const shown = Object.fromEntries(['en', 'cs', 'de', 'es', 'fr', 'ja', 'zh', 'ar'].map((lang) => [lang, formatDateTime(at, lang)]));
  assert.deepEqual(shown, {
    en: '4 Dec 2026, 14:05',
    cs: '4. 12. 2026 14:05',
    de: '04.12.2026, 14:05',
    es: '4 dic 2026, 14:05',
    fr: '4 déc. 2026, 14:05',
    ja: '2026年12月4日 14:05',
    zh: '2026年12月4日 14:05',
    ar: '4 ديسمبر 2026، 14:05',
  });
  assert.equal(formatDate(at, 'xx'), '4 Dec 2026');
});

test('block numbers and counts with the language\'s thousands separator', () => {
  assert.equal(groupNumber(113074), '113,074');
  assert.equal(groupNumber(113074, 'cs'), '113 074');
  assert.equal(groupNumber(113074, 'de'), '113.074');
  assert.equal(groupNumber('123456789012345678901', 'fr'), '123 456 789 012 345 678 901');
  assert.equal(groupNumber(999, 'de'), '999');
});

test('percentages with one decimal, never 0 for a little', () => {
  assert.equal(formatPercent(0.1234), '12.3%');
  assert.equal(formatPercent(0.1234, 'cs'), '12,3 %');
  assert.equal(formatPercent(0.1234, 'fr'), '12,3 %');
  assert.equal(formatPercent(0.5, 'de'), '50 %');
  assert.equal(formatPercent(0.0002), '<0.1%');
  assert.equal(formatPercent(0), '0%');
  assert.equal(formatPercent(1), '100%');
});

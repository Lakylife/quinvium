// Amounts as people type and read them. Values are always integers in base units (wei); text is only for people.

// How each language of the app writes numbers. Digits are always 0–9, Arabic too (as in the extension: ar-u-nu-latn).
const NBSP = '\u00a0';
const NNBSP = '\u202f';
const SEPARATORS = {
  en: { group: ',', decimal: '.' },
  cs: { group: NBSP, decimal: ',' },
  de: { group: '.', decimal: ',' },
  es: { group: '.', decimal: ',' },
  fr: { group: NNBSP, decimal: ',' },
  ja: { group: ',', decimal: '.' },
  zh: { group: ',', decimal: '.' },
  ar: { group: ',', decimal: '.' },
};
const sep = (lang) => SEPARATORS[lang] ?? SEPARATORS.en;

/** The thousands and decimal separators of a language: { group, decimal }. */
export const separators = sep;

/** An amount from a payment request or a QR code ("1.5") as the language writes it in a field ("1,5"). */
export const localDecimal = (text, lang) => String(text).replace('.', sep(lang).decimal);

/**
 * Text typed by the user to base units, or null when it is not an amount.
 * One "." or "," is the decimal separator (a phone keyboard shows the one of its region, whatever the app's language);
 * spaces are ignored. Thousands separators are not accepted, so "1,000" can never silently mean a thousand.
 */
export function parseAmount(text, decimals = 18) {
  const t = String(text ?? '').replace(/[\s  ]/g, '');
  if (!/^\d*([.,]\d*)?$/.test(t) || !/\d/.test(t)) return null;
  const [whole, frac = ''] = t.split(/[.,]/);
  if (frac.length > decimals) return null;
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt((frac || '0').padEnd(decimals, '0').slice(0, decimals) || '0');
}

const group = (digits, g) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, g);

/**
 * Splits a value for display: whole part with thousands separators and the fraction cut (never rounded up) to `fraction`
 * digits. `fixed` keeps trailing zeros, as in lists of amounts.
 */
export function amountParts(value, { decimals = 18, fraction = 4, fixed = true, lang = 'en' } = {}) {
  const v = BigInt(value ?? 0);
  const negative = v < 0n;
  const abs = negative ? -v : v;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  let frac = (abs % base).toString().padStart(decimals, '0').slice(0, fraction);
  if (!fixed) frac = frac.replace(/0+$/, '');
  const tiny = abs > 0n && whole === 0n && /^0*$/.test(frac);
  const s = sep(lang);
  return {
    negative,
    whole: group(whole.toString(), s.group),
    fraction: frac ? `${s.decimal}${frac}` : '',
    tiny,
  };
}

export function formatAmount(value, opts = {}) {
  const p = amountParts(value, opts);
  if (p.tiny) {
    const s = sep(opts.lang);
    return `${p.negative ? '−' : ''}<0${s.decimal}${'0'.repeat(Math.max(0, (opts.fraction ?? 4) - 1))}1`;
  }
  return `${p.negative ? '−' : ''}${p.whole}${p.fraction}`;
}

/** Every digit that matters, as in a summary before sending. */
export function formatExact(value, { decimals = 18, lang = 'en' } = {}) {
  return formatAmount(value, { decimals, fraction: decimals, fixed: false, lang });
}

/**
 * A fee as an upper bound: rounded up to `digits` significant digits, so "≤ 0.000022" is never less than what can be paid.
 */
export function formatFee(value, { decimals = 18, digits = 2, lang = 'en' } = {}) {
  let v = BigInt(value ?? 0);
  if (v <= 0n) return formatAmount(0n, { decimals, fraction: 0, fixed: false, lang });
  const len = v.toString().length;
  if (len > digits) {
    const unit = 10n ** BigInt(len - digits);
    v = ((v + unit - 1n) / unit) * unit;
  }
  return formatAmount(v, { decimals, fraction: decimals, fixed: false, lang });
}

/** A value for an input field: plain digits with the language's decimal separator, nothing cut. */
export function amountInput(value, { decimals = 18, lang = 'en' } = {}) {
  const p = amountParts(value, { decimals, fraction: decimals, fixed: false, lang });
  return `${p.whole.replace(/[^\d]/g, '')}${p.fraction}`;
}

/**
 * A price per 1 QU for people: four decimals from 1 up, below 1 four significant digits (0.05, 0.001234), always at
 * least two decimals. Cut, never rounded up, like other amounts.
 */
export function formatPrice(price, { decimals = 18, lang = 'en' } = {}) {
  const p = BigInt(price ?? 0);
  const zeros = Math.max(0, decimals - p.toString().length);   // zeros right after the decimal point
  const fraction = p >= 10n ** BigInt(decimals) ? 4 : Math.min(decimals, zeros + 4);
  const parts = amountParts(p, { decimals, fraction, fixed: false, lang });
  return `${parts.whole}${sep(lang).decimal}${parts.fraction.slice(1).padEnd(2, '0')}`;
}

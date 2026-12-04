// Small helpers for showing addresses, people, times and numbers in the language of the app.
import { separators } from './amounts.js';

export const shortAddress = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '');
export const shortHash = (h) => (h ? `${h.slice(0, 6)}…${h.slice(-4)}` : '');

/** 0x3C8f 2A61 b0e9 …: groups of four that are easy to compare with another screen. */
export function addressGroups(a) {
  if (!a) return [];
  const out = [a.slice(0, 6)];
  for (let i = 6; i < a.length; i += 4) out.push(a.slice(i, i + 4));
  return out;
}

/** The two colours of an account's hexagon, the same as in the extension and the desktop app. */
export function avatarColors(address) {
  const a = String(address ?? '0x000000000000');
  const h1 = parseInt(a.slice(2, 8), 16) % 360;
  const h2 = parseInt(a.slice(-6), 16) % 360;
  return [`hsl(${h1}, 55%, 52%)`, `hsl(${h2}, 55%, 40%)`];
}

// Dates as each language of the app writes them, with digits 0–9 and a 24-hour clock.
const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
};
const two = (n) => String(n).padStart(2, '0');
const DATES = {
  en: (d, m, y) => `${d} ${MONTHS.en[m]} ${y}`,
  cs: (d, m, y) => `${d}. ${m + 1}. ${y}`,
  de: (d, m, y) => `${two(d)}.${two(m + 1)}.${y}`,
  es: (d, m, y) => `${d} ${MONTHS.es[m]} ${y}`,
  fr: (d, m, y) => `${d} ${MONTHS.fr[m]} ${y}`,
  ja: (d, m, y) => `${y}年${m + 1}月${d}日`,
  zh: (d, m, y) => `${y}年${m + 1}月${d}日`,
  ar: (d, m, y) => `${d} ${MONTHS.ar[m]} ${y}`,
};
// Between the date and the time.
const JOIN = { en: ', ', cs: ' ', de: ', ', es: ', ', fr: ', ', ja: ' ', zh: ' ', ar: '، ' };

export function formatDate(ms, lang = 'en') {
  const d = new Date(ms);
  return (DATES[lang] ?? DATES.en)(d.getDate(), d.getMonth(), d.getFullYear());
}

export function formatTime(ms) {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

export const formatDateTime = (ms, lang = 'en') => `${formatDate(ms, lang)}${JOIN[lang] ?? JOIN.en}${formatTime(ms)}`;

/** today, yesterday or a date: the heading of a group in the activity list. */
export function dayKey(ms, now = Date.now()) {
  const start = (t) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((start(now) - start(ms)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `d:${start(ms)}`;
}

export const groupNumber = (n, lang = 'en') => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, separators(lang).group);

// Languages that put a space before the percent sign (a non-breaking one, so the sign never starts a line).
const PERCENT_SPACE = { cs: '\u00a0', de: '\u00a0', es: '\u00a0', fr: '\u202f' };

/** A share between 0 and 1 as a percentage with one decimal: 12.3% or 12,3 %. Above 0, it is never shown as 0. */
export function formatPercent(share, lang = 'en') {
  const tenths = Math.round(Math.max(0, share) * 1000);
  const { decimal } = separators(lang);
  const text = share > 0 && tenths === 0 ? `<0${decimal}1` : `${Math.floor(tenths / 10)}${tenths % 10 ? `${decimal}${tenths % 10}` : ''}`;
  return `${text}${PERCENT_SPACE[lang] ?? ''}%`;
}

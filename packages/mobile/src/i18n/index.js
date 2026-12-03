// Texts are written in English in the code; English is the default language. A translation is looked up by the English
// text. A value may have plural forms: { one, few, other } (few is used by Czech for 2–4).
import cs from './cs.js';
import en from './en.js';

const DICTS = { en, cs };

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'cs', name: 'Čeština' },
];

function pluralForm(lang, n) {
  const abs = Math.abs(Number(n));
  if (lang === 'cs') return abs === 1 ? 'one' : abs >= 2 && abs <= 4 && Number.isInteger(abs) ? 'few' : 'other';
  return abs === 1 ? 'one' : 'other';
}

export function translate(lang, text, params) {
  let s = DICTS[lang]?.[text] ?? DICTS.en[text] ?? text;
  if (s && typeof s === 'object') {
    const form = pluralForm(lang, params?.n ?? 0);
    s = s[form] ?? s.other ?? text;
  }
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
  return s;
}

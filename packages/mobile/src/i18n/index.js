// Texts are written in English in the code; English is the default language. A translation is looked up by the English
// text. A value may have plural forms, by the rules of its language: one / few / other (Czech, few is 2–4), one / other
// (German, Spanish, French: in French 0 is one too). Japanese and Chinese have no plural forms; Arabic texts are written
// so that one form fits every number ("Accounts: 3"). The same languages as the desktop app and the browser extension.
import ar from './ar.js';
import cs from './cs.js';
import de from './de.js';
import en from './en.js';
import es from './es.js';
import fr from './fr.js';
import ja from './ja.js';
import zh from './zh.js';

const DICTS = { en, cs, de, es, fr, ja, zh, ar };

/** Each language by its own name. */
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'cs', name: 'Čeština' },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'ja', name: '日本語' },
  { code: 'zh', name: '中文' },
  { code: 'ar', name: 'العربية' },
];

/** The plural form for a number, also when it comes already formatted ("1 234"). */
export function pluralForm(lang, n) {
  const abs = Math.abs(typeof n === 'number' ? n : Number(String(n ?? 0).replace(/[^\d]/g, '') || 0));
  const whole = Number.isInteger(abs);
  if (lang === 'cs') return abs === 1 ? 'one' : whole && abs >= 2 && abs <= 4 ? 'few' : 'other';
  if (lang === 'fr') return abs < 2 ? 'one' : 'other';
  if (lang === 'ja' || lang === 'zh' || lang === 'ar') return 'other';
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

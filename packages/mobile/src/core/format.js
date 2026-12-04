// Small helpers for showing addresses, people and times.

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

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const two = (n) => String(n).padStart(2, '0');

export function formatDate(ms, lang = 'en') {
  const d = new Date(ms);
  if (lang === 'cs') return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS.en[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTime(ms) {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

export const formatDateTime = (ms, lang = 'en') => `${formatDate(ms, lang)}${lang === 'cs' ? ' ' : ', '}${formatTime(ms)}`;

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

export const groupNumber = (n, lang = 'en') => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'cs' ? ' ' : ',');

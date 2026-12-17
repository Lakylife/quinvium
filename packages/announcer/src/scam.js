// Scam detection shared by the Telegram group and the Discord server: one list, so a new trick blocked in one place is
// blocked in the other too. Pure functions only; src/gatekeeper.js (Telegram) and src/discord-guard.js (Discord) act on it.
//
// scamCheck() answers with a verdict for a member's message:
//   'ban'    a clear scam: a phishing link (a free host or a link shortener), a hidden link behind text together with
//            a scam phrase, a request for a seed phrase or a private key, an offer to buy or sell wallets or accounts
//            with a history, or a scam phrase with a link to another site.
//            The message is deleted and the author is banned.
//   'delete' a scam phrase without a link ("DM me for support", "free mint"), or a name that pretends to be staff
//            ("Quinvium Support", "Admin") sending a link. The message is deleted and counts as a strike.
// Admins and moderators are never checked; the callers skip them.

/** Phrases that scammers use and members asking honest questions do not. Lower case, matched on word boundaries. */
export const SCAM_PHRASES = [
  // fake mints and airdrops
  'free mint', 'mint here', 'mint now', 'mint is live', 'minting page', 'mint opportunity', 'in partnership with opensea',
  'claim your airdrop', 'claim airdrop', 'claim here', 'claim now', 'claim your reward', 'claim your tokens', 'claim your nft',
  'free airdrop', 'airdrop is live', 'free nft', 'free tokens', 'free usdt', 'mystery box', 'whitelist spot', 'wl spot',
  // wallet drainers and fake support
  'connect your wallet', 'validate your wallet', 'sync your wallet', 'rectify your wallet', 'restore your wallet',
  'wallet validation', 'wallet synchronization', 'dapp synchronization', 'fix your wallet', 'unlock your wallet',
  'open a ticket', 'support ticket', 'create a ticket', 'contact support', 'contact the admin', 'live support',
  'dm me', 'dm for', 'dm with', 'dm your', 'dm the wallet', 'inbox me', 'message me privately', 'text me on', 'write me on whatsapp', 'whatsapp me',
  // investment fraud
  'guaranteed profit', 'guaranteed return', 'double your', 'investment plan', 'daily profit', 'account manager',
  'recover your funds', 'recover lost funds', 'funds recovery', 'free nitro', 'nitro for free',
  // pump-and-dump "calls" groups (15 and 17 December 2026: "I'm in a Telegram GC that drops legit 100x calls")
  '100x calls', '1000x calls', 'telegram gc', 'calls group', 'call group', 'pump group', 'wanna get in', 'want to get in',
];

/** Asking for a secret is always a scam: nobody legitimate ever asks for these. */
const SECRET_ASK = /\b(send|share|enter|give|type|paste|provide|submit|input|import|verify)\b[^.!?\n]{0,40}\b(seed|recovery|secret|mnemonic)\s*(phrase|words?|key)?\b|\b(send|share|enter|give|paste|provide|submit)\b[^.!?\n]{0,40}\bprivate\s*key\b/i;

/**
 * Buying or selling wallets or accounts with a history ("Looking to purchase a phantom wallet with 3+ months of activity
 * and transaction history ... DM with the wallet address", 17 December 2026). Such wallets are used to launder money and
 * to fake a history for airdrops; the "verification" step is how the buyer drains the seller. A trade word at most two words before
 * "wallet" or "account" and a word about its age or history in the same message.
 */
const WALLET_TRADE = /\b(buy|buying|purchase|purchasing|pay for|paying for|sell|selling|rent|renting)( [\w+-]+){0,2} (wallets?|accounts?)\b/;
const WALLET_AGE = /\b(activity|history|aged|old|months?|years?|dead tokens?|previous tokens?|transactions? history|budget)\b|\d\s*\+\s*(months?|years?)/;

/** "Anyone with a wallet that have plenty transactions? i will pay him" (12 December 2026). */
const WALLET_USED = /\bwallets?\b[^.?!\n]{0,50}\b(transactions?|activity|history|tx)\b/;
const PAYS = /\b(i(['’]| wi)?ll pay|will pay|i pay|pay (you|him|her|them|well)|paying)\b|\b\d+([.,]\d+)?\s*(sol|usdt|usd|eth|bnb)\b/;

/** A message that wants to buy or sell a wallet or an account with a history. */
export function tradesWallets(text) {
  const t = fold(text);
  return (WALLET_TRADE.test(t) && WALLET_AGE.test(t)) || (WALLET_USED.test(t) && PAYS.test(t));
}

/** A display name with digits for letters ("AIRDR0P IS LIVE") read as letters. */
const deleet = (name) => fold(name).replace(/[0134578@$]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's' })[c]);

/** A sentence that asks for a secret, not one that warns about it ("never share your seed phrase"). */
export function asksForSecret(text) {
  return fold(text).split(/[.!?\n]+/).some((s) => SECRET_ASK.test(s) && !/\b(never|not|don'?t|do not|no one|nobody|careful|beware|warning)\b/.test(s));
}

/** Free hosting, tunnels and link shorteners: an official link never uses them, a phishing page usually does. */
export const BAD_HOSTS = [
  'unaux.com', 'rf.gd', 'epizy.com', 'wuaze.com', 'infinityfreeapp.com', '42web.io', 'great-site.net', 'lovestoblog.com',
  'free.nf', 'kesug.com', 'ct.ws', '000webhostapp.com', 'ngrok.io', 'ngrok-free.app', 'ngrok.app', 'trycloudflare.com',
  'weebly.com', 'wixsite.com', 'glitch.me', 'firebaseapp.com', 'web.app', 'netlify.app', 'vercel.app', 'pages.dev',
  'github.io', 'repl.co', 'replit.app', 'onrender.com', 'blogspot.com', 'sites.google.com', 'forms.gle', 'telegra.ph',
  'bit.ly', 'tinyurl.com', 't.ly', 'cutt.ly', 'is.gd', 'rb.gy', 'shorturl.at', 'tiny.cc', 'ow.ly', 'rebrand.ly',
  'goo.su', 'clck.ru', 'linktr.ee', 'discord.gift', 'dlscord.com', 'discorcl.com', 'steamcommunlty.com',
];

/** Display names that pretend to be staff or a service. */
const STAFF_NAME = /\b(admin|administrator|moderator|mod team|support|helpdesk|help desk|official|staff|team|announcement|community[\s._-]*info|customer care|opensea|metamask)\b/i;

/** Official sites that are fine even in a message that sounds like an announcement. */
export const OFFICIAL_HOSTS = ['quinvium.com', 'github.com', 'x.com', 'twitter.com', 't.me', 'discord.com', 'discord.gg', 'reddit.com'];

const hostOf = (raw) => {
  try {
    const s = String(raw ?? '').trim();
    return new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`).hostname.toLowerCase().replace(/^www\./, '');
  } catch { return ''; }
};
const under = (host, list) => list.some((d) => host === d || host.endsWith(`.${d}`));
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Text with look-alike letters and invisible characters folded, so "frее mіnt" (Cyrillic) still matches. */
export function fold(text) {
  const map = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', ո: 'n', ս: 'u', ᴍ: 'm', 'ı': 'i' };
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[​-‏⁠-⁤﻿­]/g, '')
    .toLowerCase()
    .replace(/[а-яіјѕԁɡոսᴍı]/g, (c) => map[c] ?? c)
    .replace(/[^\S\n]+/g, ' ');
}

/** The scam phrases found in a text (folded), in list order. */
export function phrasesIn(text) {
  const t = fold(text);
  return SCAM_PHRASES.filter((p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(t));
}

/** A link hidden behind other words: Markdown [text](url) in Discord, a text_link entity in Telegram. */
export function hasMaskedLink(text) {
  return /\[[^\]\n]+\]\(\s*<?https?:\/\//i.test(String(text ?? ''));
}

/**
 * The verdict for one message of a member, or null when it looks fine.
 * text: the message text (and caption); links: the URLs in it; masked: whether a link is hidden behind words;
 * name: the author's display name and user name together.
 * @returns {{ verdict: 'ban'|'delete', reason: string } | null}
 */
export function scamCheck({ text = '', links = [], masked = false, name = '' } = {}) {
  const hosts = links.map(hostOf).filter(Boolean);
  const bad = hosts.find((h) => under(h, BAD_HOSTS) || IPV4.test(h));
  if (bad) return { verdict: 'ban', reason: `phishing link (${bad})` };
  if (asksForSecret(text)) return { verdict: 'ban', reason: 'asks for a seed phrase or a private key' };
  if (tradesWallets(text)) return { verdict: 'ban', reason: 'buys or sells wallets or accounts' };
  const named = phrasesIn(deleet(name));
  if (named.length) return { verdict: 'ban', reason: `scam phrase "${named[0]}" in the name` };
  const found = phrasesIn(text);
  const foreign = hosts.some((h) => !under(h, OFFICIAL_HOSTS));
  const hidden = masked || hasMaskedLink(text);
  if (found.length && (hidden || foreign)) return { verdict: 'ban', reason: `scam phrase "${found[0]}" with a link` };
  if (hidden && foreign) return { verdict: 'delete', reason: 'hidden link to another site' };
  if (found.length) return { verdict: 'delete', reason: `scam phrase "${found[0]}"` };
  if (STAFF_NAME.test(fold(name)) && hosts.length) return { verdict: 'delete', reason: 'a name that pretends to be staff, with a link' };
  return null;
}

// Link moderation in the community group (rule 2: no spam, shilling of other projects, referral links or ads).
// A member's message with a link outside the official Quinvium sites, an invite to another chat, a forward from
// another channel or a bot button with a link is deleted. Admins, the group itself (anonymous admins) and the linked
// channel are never moderated. Pure functions only; the gatekeeper does the deleting, the notices and the mutes.

/** After this many removals within MUTE_WINDOW_MS a member is muted for MUTE_MS. */
export const MUTE_AFTER = 3;
export const MUTE_WINDOW_MS = 24 * 3600_000;
export const MUTE_MS = 24 * 3600_000;
/** A notice in the topic is deleted again after this long, and a member gets at most one notice per NOTICE_REPEAT_MS. */
export const NOTICE_TTL_MS = 60_000;
export const NOTICE_REPEAT_MS = 10 * 60_000;

/** The channel whose forwards and links are always fine. */
export const OFFICIAL_CHANNEL = 'quinvium';

/**
 * Official links: a host (and its subdomains) or a host with a path prefix. Case does not matter.
 * Telegram links to the channel, the bot and messages of the group itself are handled in allowedLink().
 */
export const OFFICIAL_LINKS = [
  'quinvium.com',
  'github.com/lakylife/quinvium',
  'x.com/quinvium',
  'twitter.com/quinvium',
];
const TELEGRAM_HOSTS = ['t.me', 'telegram.me', 'telegram.dog'];

/** Extra allowed links from COMMUNITY_ALLOWED_LINKS ("example.org,github.com/someone/repo"). */
export function parseAllowed(text = '') {
  return String(text).split(',').map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '')).filter(Boolean);
}

function parse(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return u;
  } catch { return null; }
}

/** True when a link matches an entry: the same host or a subdomain, and the path starts with the entry's path. */
function matches(u, entry) {
  const [host, ...rest] = entry.split('/');
  const path = rest.join('/');
  const h = u.hostname.toLowerCase().replace(/^www\./, '');
  if (h !== host && !h.endsWith(`.${host}`)) return false;
  if (!path) return true;
  const p = u.pathname.toLowerCase().replace(/^\/+/, '');
  return p === path || p.startsWith(`${path}/`);
}

/**
 * Is this link fine in the group? `community` is the group's Bot API id (-100…), `bot` the bot's username.
 * Telegram: the official channel, the bot, and links to messages of this group (t.me/c/<id>/…). Everything else
 * on Telegram, including invite links (t.me/+…, t.me/joinchat/…), is another chat and is removed.
 */
export function allowedLink(raw, { community = '', bot = '', extra = [] } = {}) {
  const u = parse(raw);
  if (!u) return true;   // not a link we can read: Telegram did not make it clickable either
  const scheme = u.protocol.toLowerCase();
  if (scheme === 'mailto:') return true;
  if (scheme === 'tg:') return u.hostname.toLowerCase() === 'user';   // a mention of a person, not a chat
  if (scheme !== 'http:' && scheme !== 'https:') return false;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (TELEGRAM_HOSTS.includes(host)) {
    const [first = '', second = ''] = u.pathname.replace(/^\/+/, '').split('/').map((x) => x.toLowerCase());
    if (first === OFFICIAL_CHANNEL || (bot && first === bot.toLowerCase())) return true;
    const internal = String(community).replace(/^-100/, '');
    return first === 'c' && internal !== '' && second === internal;
  }
  return [...OFFICIAL_LINKS, ...extra].some((entry) => matches(u, entry));
}

/** Every link in a message: clickable text, hidden links behind words, and URL buttons of an inline bot. */
export function linksIn(msg) {
  const out = [];
  for (const [text, entities] of [[msg.text, msg.entities], [msg.caption, msg.caption_entities]]) {
    if (!Array.isArray(entities)) continue;
    for (const e of entities) {
      if (e.type === 'url' && typeof text === 'string') out.push(text.slice(e.offset, e.offset + e.length));
      else if (e.type === 'text_link' && e.url) out.push(e.url);
    }
  }
  for (const row of msg.reply_markup?.inline_keyboard ?? []) for (const b of row ?? []) if (b?.url) out.push(b.url);
  return out;
}

/** A forward from a channel or group other than the official channel and this group. */
function foreignForward(msg, community) {
  const o = msg.forward_origin;
  if (!o) return false;
  if (o.type === 'channel' || o.type === 'chat') {
    const c = o.chat ?? o.sender_chat;
    if (!c) return true;
    if (String(c.id) === String(community)) return false;
    return (c.username ?? '').toLowerCase() !== OFFICIAL_CHANNEL;
  }
  return false;   // forwarded from a person: its links are checked like any other
}

/**
 * Why this message breaks the link rule, or null. Call it only for messages of members (not admins).
 * 'forward': a forward from another channel or group; 'link': a link outside the official ones.
 */
export function offence(msg, opts = {}) {
  if (foreignForward(msg, opts.community)) return 'forward';
  if (linksIn(msg).some((l) => !allowedLink(l, opts))) return 'link';
  return null;
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** A member named in a notice: @username, or the first name as a mention. HTML. */
export function nameOf(from) {
  if (from?.username) return `@${esc(from.username)}`;
  if (!from?.id) return esc(from?.first_name || 'friend');
  return `<a href="tg://user?id=${Number(from?.id)}">${esc(from?.first_name || 'friend')}</a>`;
}

/** The short notice in the topic (HTML); it is deleted again after NOTICE_TTL_MS. */
export function noticeText(from, kind, muted = false) {   // kind: 'link', 'forward' or 'scam'
  const what = kind === 'forward' ? 'forwards from other channels and groups' : 'links to other sites and chats';
  const base = kind === 'scam'
    ? `${nameOf(from)}, your message was removed: it looks like a scam. Admins never DM first, there is no free mint or airdrop, and nobody here ever asks for a seed phrase or keys. Official links are in 📌 RULES &amp; LINKS.`
    : `${nameOf(from)}, your message was removed: ${what} are not allowed here (rule 2: no spam, ads or referral links). Official links are in 📌 RULES &amp; LINKS.`;
  return muted ? `${base} You are muted for 24 hours after repeated removals.` : base;
}

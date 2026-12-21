// Community gatekeeper: people who open the invite link of the private "Quinvium Community" group send a join
// request; the bot sends them the rules in a private message with a button and approves the request once they press it.
// Enabled only when COMMUNITY_CHAT_ID is set. Private messages here never count against the channel limits in events.js.
// Logs carry the user ID and Telegram's error description, never message texts or the token.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { TOPIC_KEYS } from './events.js';
import { MUTE_AFTER, MUTE_MS, MUTE_WINDOW_MS, NOTICE_REPEAT_MS, NOTICE_TTL_MS, OFFICIAL_CHANNEL, linksIn, noticeText, offence, parseAllowed } from './moderation.js';
import { scamCheck } from './scam.js';
import { EMPTY_TEXT, HELP_HISTORY, RECENT_MAX, RECENT_MS, anonymousAdmin, autoTrigger, formatRecent, trigger as assistantTrigger } from './assistant.js';

/** Topic keys an admin can link: the posting topics, rules (the assistant stays quiet) and help (it answers every message). */
export const LINK_KEYS = [...TOPIC_KEYS, 'welcome', 'rules', 'help'];

/** The rules shown before joining. Plain text (no parse_mode), so no character needs escaping. */
export const COMMUNITY_RULES = `👋 Welcome to the Quinvium Community

Quinvium (QU) is a decentralized proof-of-work network. There is no company, no owner, no premine and no admin key.

📜 Rules
1. Be respectful. No harassment, hate or personal attacks.
2. No spam, shilling of other projects, referral links or ads.
3. No price predictions or financial advice.
4. Keep each topic on-topic.
5. Never share your seed phrase or private key. Admins never DM you first and never ask for funds.
6. Report security vulnerabilities privately: https://github.com/Lakylife/quinvium/security
7. Consensus changes happen only through public QIPs.
8. English in the main topics please.

Press the button below to confirm you agree and join.`;

export const AGREE_BUTTON = '✅ I have read and agree to the rules';
export const WELCOME = 'Welcome to the Quinvium Community! You are in. Start with 📌 RULES & LINKS, then say hi in 💬 GENERAL CHAT. Questions go to 🆘 HELP & SUPPORT.';
export const INTRO = `Hi, I am the Quinvium bot. I post network news to the channel @Quinvium and let people into the Quinvium Community group.

To join the group, open the invite link from the channel @Quinvium or from quinvium.com and send a join request. I will then send you the rules here.`;
export const EXPIRED = 'This join request is no longer pending. Open the invite link from @Quinvium or quinvium.com again.';
export const ALREADY = 'You are already a member of the Quinvium Community.';

/** An admin's own post: a private message to the bot that starts with /announce (as text, or as a photo's caption). */
export const ANNOUNCE = /^\/announce(?:@\w+)?(?:\s+|$)/i;
export const ANNOUNCE_HELP = `To post in 📢 ANNOUNCEMENTS (and Discord #announcements), send me a message that starts with /announce, for example:

/announce Quinvium 2.19.0 is out!

For a post with a picture or a video, send it with the caption starting with /announce. Plain text only; a caption can have at most 1024 characters.`;

/**
 * The picture or video of an admin's /announce: a photo, a video, a GIF, or a picture or video sent as a file.
 * `size` is in bytes when Telegram tells it.
 */
export function announceMedia(msg) {
  if (msg.photo?.length) { const p = msg.photo.at(-1); return { id: p.file_id, name: 'image.jpg', type: 'image/jpeg', kind: 'picture', size: p.file_size ?? null }; }
  const v = msg.video ?? msg.animation;
  if (v) return { id: v.file_id, name: v.file_name || 'video.mp4', type: v.mime_type || 'video/mp4', kind: 'video', size: v.file_size ?? null };
  const d = msg.document;
  if (d && /^(image|video)\//.test(d.mime_type ?? '')) return { id: d.file_id, name: d.file_name || (d.mime_type.startsWith('video/') ? 'video.mp4' : 'image'), type: d.mime_type, kind: d.mime_type.startsWith('video/') ? 'video' : 'picture', size: d.file_size ?? null };
  return null;
}
const CAPTION_MAX = 1024;
const TEXT_MAX = 4096;

/** New members approved within this window are welcomed together in one message in General chat. */
export const WELCOME_WINDOW_MS = 10 * 60 * 1000;
const WELCOME_NAMES = 10;   // at most this many names, then "and N others"
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The welcome text for a batch of new members: @username, or the first name as a mention when there is no username. */
export function welcomeText(users) {
  const name = (u) => (u.username ? `@${esc(u.username)}` : `<a href="tg://user?id=${Number(u.id)}">${esc(u.first_name || 'friend')}</a>`);
  const shown = users.slice(0, WELCOME_NAMES).map(name);
  const rest = users.length - shown.length;
  const list = rest > 0 ? `${shown.join(', ')} and ${rest} other${rest === 1 ? '' : 's'}`
    : shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0];
  return `👋 Welcome to the Quinvium Community, ${list}!\n\nStart with 📌 RULES &amp; LINKS. Questions go to 🆘 HELP &amp; SUPPORT, mining talk to ⛏️ MINING CHAT, and other languages have their own topics (🇨🇿 Czech &amp; Slovak, 🇷🇺 Russian, 🇨🇳 Chinese, 🇯🇵 Japanese, 🇰🇷 Korean, 🌍 Other languages).`;
}

/**
 * The topic links an admin made with /topic, from the gatekeeper's state file, with COMMUNITY_TOPICS
 * ("announcements=12,mining=34") on top. A key without a link (or linked to null) means General chat.
 */
export function readTopics(stateFile, override = '') {
  let topics = {};
  if (stateFile) { try { topics = JSON.parse(readFileSync(stateFile, 'utf8')).topics ?? {}; } catch { /* none yet */ } }
  for (const part of String(override).split(',')) {
    const m = /^\s*(\w+)\s*=\s*(\d+)\s*$/.exec(part);
    if (m && TOPIC_KEYS.includes(m[1])) topics[m[1]] = Number(m[2]);
  }
  return topics;
}

/** Repeated button presses or /start from the same user within this window are ignored. */
export const REPEAT_MS = 5000;
/** An edit that newly mentions the bot is answered only within this time after the message was first sent. */
export const EDIT_WINDOW_S = 3600;
/** The IDs of the last group messages the bot answered, kept in the state file, so no message is answered twice. */
export const ANSWERED_MAX = 300;
const CALLBACK_PREFIX = 'agree:';
export const ALLOWED_UPDATES = ['message', 'edited_message', 'callback_query', 'chat_join_request'];
/** A mute: nothing may be sent until it ends. */
const NO_PERMISSIONS = Object.fromEntries(['can_send_messages', 'can_send_audios', 'can_send_documents', 'can_send_photos', 'can_send_videos',
  'can_send_video_notes', 'can_send_voice_notes', 'can_send_polls', 'can_send_other_messages', 'can_add_web_page_previews'].map((k) => [k, false]));

/** Thrown for a Bot API error; carries the HTTP status and Telegram's description, never the URL with the token. */
export class TelegramError extends Error {
  constructor(method, status, description) {
    super(`${method} ${status}: ${description ?? 'error'}`);
    this.method = method; this.status = status; this.description = description ?? '';
  }
}

/** A minimal Bot API client. */
export function botApi({ token, fetch: f = fetch }) {
  return async function call(method, params = {}, { timeoutMs = 15000 } = {}) {
    const r = await f(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), signal: AbortSignal.timeout(timeoutMs),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new TelegramError(method, r.status, j.description);
    return j.result;
  };
}

/**
 * @param {{ call: (method: string, params?: object, opts?: object) => Promise<any>, chatId: string|number,
 *           stateFile?: string|null, log?: Function, now?: () => number }} opts
 */
export function gatekeeper({ call, chatId, stateFile = null, log = console.log, now = Date.now, assistant = null, me = null, moderation = true, allowedLinks = [], mirror = null }) {
  const members = new Map();   // user ID -> {ok, at}: group membership for private questions, cached 10 minutes
  const community = String(chatId);
  const lastSeen = new Map();   // user ID -> last handled callback or /start (ms)
  const pending = new Set();    // users we sent the rules to since this process started
  const recent = new Map();     // topic (thread ID or 'general') -> its last messages, in memory only, for a bare mention
  let offset = 0;
  let topics = {};                      // topic key -> message_thread_id (null: General chat)
  let welcome = { since: null, users: [] };
  let notices = [];                     // link-removal notices in the group, deleted again after NOTICE_TTL_MS: [{id, at}]
  let strikes = {};                     // user ID -> times of their removed messages within MUTE_WINDOW_MS
  let answered = [];                    // IDs of the last group messages the assistant answered (ANSWERED_MAX)
  const noticed = new Map();            // user ID -> last notice (ms), so a spammer does not get a notice for every message
  let adminCache = { at: -Infinity, ids: null };
  if (stateFile) {
    try {
      const saved = JSON.parse(readFileSync(stateFile, 'utf8'));
      offset = Number(saved.offset) || 0;
      topics = saved.topics ?? {};
      if (Array.isArray(saved.welcome?.users)) welcome = saved.welcome;
      if (Array.isArray(saved.notices)) notices = saved.notices;
      if (saved.strikes && typeof saved.strikes === 'object') strikes = saved.strikes;
      if (Array.isArray(saved.answered)) answered = saved.answered.filter(Number.isInteger).slice(-ANSWERED_MAX);
    } catch { /* first run */ }
  }

  /** Offset, topic links and the waiting welcome, written atomically; the announcer reads the topic links from here. */
  function saveOffset() {
    if (!stateFile) return;
    writeFileSync(`${stateFile}.tmp`, JSON.stringify({ offset, topics, welcome, notices, strikes, answered }));
    renameSync(`${stateFile}.tmp`, stateFile);
  }
  const thread = (key) => (topics[key] ? { message_thread_id: topics[key] } : {});

  function queueWelcome(from) {
    if (!from?.id || welcome.users.some((u) => u.id === from.id)) return;
    welcome.since ??= now();
    welcome.users.push({ id: from.id, username: from.username ?? null, first_name: from.first_name ?? null });
    saveOffset();
  }

  /** Sends the waiting welcome once the window is over. A failure is retried on the next poll, for at most an hour. */
  async function flushWelcome() {
    await cleanNotices();
    if (!welcome.users.length || now() - welcome.since < WELCOME_WINDOW_MS) return false;
    try {
      await call('sendMessage', { chat_id: chatId, ...thread('general'), text: welcomeText(welcome.users), parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
      log(`gatekeeper: welcomed ${welcome.users.length} new member(s)`);
    } catch (e) {
      log(`gatekeeper: welcome failed: ${e.description || e.message}`);
      if (now() - welcome.since < WELCOME_WINDOW_MS + 3600_000) return false;
    }
    welcome = { since: null, users: [] };
    saveOffset();
    return true;
  }

  async function isAdmin(msg) {
    if (msg.sender_chat && String(msg.sender_chat.id) === community) return true;   // an anonymous admin writes as the group
    if (!msg.from?.id) return false;
    try { return ['creator', 'administrator'].includes((await call('getChatMember', { chat_id: chatId, user_id: msg.from.id }))?.status); }
    catch { return false; }
  }

  /** Deletes the link-removal notices that have been up for NOTICE_TTL_MS (called with every update and every minute). */
  async function cleanNotices() {
    const t = now();
    const due = notices.filter((n) => t - n.at >= NOTICE_TTL_MS);
    if (!due.length) return;
    notices = notices.filter((n) => t - n.at < NOTICE_TTL_MS);
    saveOffset();
    for (const n of due) await call('deleteMessage', { chat_id: chatId, message_id: n.id }).catch(() => {});
  }

  /** The group's admins, from getChatAdministrators, cached 10 minutes; null when the list cannot be read. */
  async function adminIds() {
    if (now() - adminCache.at < 600_000) return adminCache.ids;
    try {
      const list = await call('getChatAdministrators', { chat_id: chatId });
      adminCache = { at: now(), ids: Array.isArray(list) ? new Set(list.map((a) => a.user?.id).filter(Boolean)) : null };
    } catch (e) {
      log(`moderation: getChatAdministrators failed, links are not checked for a minute: ${e.description || e.message}`);
      adminCache = { at: now() - 540_000, ids: null };
    }
    return adminCache.ids;
  }

  /** The scam verdict for a message (src/scam.js), from its text, caption, links and the author's name. */
  function scamOf(msg) {
    const links = linksIn(msg);
    const masked = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])].some((e) => e?.type === 'text_link');
    const who = msg.sender_chat ? [msg.sender_chat.title, msg.sender_chat.username] : [msg.from?.first_name, msg.from?.last_name, msg.from?.username];
    return scamCheck({ text: [msg.text, msg.caption].filter((x) => typeof x === 'string').join('\n'), links, masked, name: who.filter(Boolean).join(' ') });
  }

  /**
   * Rule 2: deletes a member's message with a link outside the official sites, an invite to another chat or a forward
   * from another channel, posts a short notice that is deleted again after a minute, and mutes a member for 24 hours
   * after MUTE_AFTER removals in 24 hours. Admins, anonymous admins, the official channel and the bot are never touched.
   * When the admin list cannot be read nothing is deleted. Returns true when the message was deleted.
   */
  async function moderate(msg) {
    if (!moderation || msg.is_automatic_forward) return false;
    const chat = msg.sender_chat;
    if (chat && (String(chat.id) === community || (chat.username ?? '').toLowerCase() === OFFICIAL_CHANNEL)) return false;
    if (me?.id && msg.from?.id === me.id) return false;
    const scam = scamOf(msg);
    const kind = scam ? 'scam' : offence(msg, { community, bot: me?.username || 'quinviumbot', extra: allowedLinks });
    if (!kind) return false;
    const admins = await adminIds();
    const user = chat ? null : msg.from?.id ?? null;   // a member writing as their own channel has no user to mute
    if (!admins || (user && admins.has(user))) return false;
    try { await call('deleteMessage', { chat_id: chatId, message_id: msg.message_id }); }
    catch (e) {
      log(`moderation: could not delete a message from user ${user ?? `chat ${chat?.id}`} (the bot needs the "Delete messages" right): ${e.description || e.message}`);
      return false;
    }
    const t = now();
    if (scam?.verdict === 'ban') {
      // A clear scam: the author is removed for good, with all their messages, and nobody needs to see a notice.
      try {
        if (user) await call('banChatMember', { chat_id: chatId, user_id: user, revoke_messages: true });
        else if (chat?.id) await call('banChatSenderChat', { chat_id: chatId, sender_chat_id: chat.id });
        log(`moderation: banned ${user ? `user ${user}` : `chat ${chat?.id}`} for a scam: ${scam.reason}`);
      } catch (e) { log(`moderation: could not ban ${user ?? `chat ${chat?.id}`} (the bot needs the "Ban users" right): ${e.description || e.message}`); }
      delete strikes[user];
      saveOffset();
      return true;
    }
    if (scam) log(`moderation: scam message from ${user ? `user ${user}` : `chat ${chat?.id}`}: ${scam.reason}`);
    let muted = false;
    if (user) {
      const times = (strikes[user] ?? []).filter((x) => t - x < MUTE_WINDOW_MS);
      times.push(t);
      strikes[user] = times;
      if (times.length >= MUTE_AFTER) {
        try {
          await call('restrictChatMember', { chat_id: chatId, user_id: user, permissions: NO_PERMISSIONS, use_independent_chat_permissions: true, until_date: Math.floor((t + MUTE_MS) / 1000) });
          muted = true;
          delete strikes[user];
          log(`moderation: muted user ${user} for 24 hours after ${times.length} removals`);
        } catch (e) { log(`moderation: could not mute user ${user} (the bot needs the "Ban users" right): ${e.description || e.message}`); }
      }
      for (const [u, list] of Object.entries(strikes)) if (!list.some((x) => t - x < MUTE_WINDOW_MS)) delete strikes[u];
    }
    log(`moderation: removed a ${kind} from ${user ? `user ${user}` : `chat ${chat?.id}`}${msg.is_topic_message ? ` in topic ${msg.message_thread_id}` : ''}`);
    const key = user ?? `chat:${chat?.id}`;
    if (muted || !(t - (noticed.get(key) ?? -Infinity) < NOTICE_REPEAT_MS)) {
      noticed.set(key, t);
      if (noticed.size > 5000) noticed.clear();
      const who = chat ? { username: chat.username, first_name: chat.title } : msg.from;
      try {
        const sent = await call('sendMessage', {
          chat_id: chatId, ...(msg.is_topic_message && msg.message_thread_id ? { message_thread_id: msg.message_thread_id } : {}),
          text: noticeText(who, kind, muted), parse_mode: 'HTML', link_preview_options: { is_disabled: true },
        });
        if (sent?.message_id) notices.push({ id: sent.message_id, at: t });
      } catch (e) { log(`moderation: could not post the notice: ${e.description || e.message}`); }
    }
    saveOffset();
    return true;
  }

  /** In the community group: delete "X joined" service messages, and let an admin link a topic with /topic <key>. */
  async function onGroupMessage(msg) {
    if (Array.isArray(msg.new_chat_members) && msg.new_chat_members.length) {
      await call('deleteMessage', { chat_id: chatId, message_id: msg.message_id })
        .catch((e) => log(`gatekeeper: could not delete a join message (the bot needs the "Delete messages" right): ${e.description || e.message}`));
      return;
    }
    if (await moderate(msg)) return;
    const m = typeof msg.text === 'string' ? /^\/topic(?:@\w+)?(?:\s+(\w+))?\s*$/i.exec(msg.text) : null;
    const said = typeof msg.text === 'string' ? msg.text : typeof msg.caption === 'string' ? msg.caption : '';
    const bare = me?.username && !said.replace(new RegExp(`@${me.username}\\b`, 'gi'), '').trim();   // "@quinviumbot" alone: a request, not a message
    if (!m && !bare && said.trim() && !said.trimStart().startsWith('/')) {
      const reply = msg.reply_to_message && !msg.reply_to_message.forum_topic_created ? msg.reply_to_message : null;
      remember(msg.is_topic_message ? msg.message_thread_id : 'general', {
        id: msg.message_id, name: nameOf(msg), from: msg.from?.id ?? null, text: said, replyTo: reply ? nameOf(reply) : null,
      });
    }
    if (!m) return askAssistant(msg);
    if (!(await isAdmin(msg))) return;
    const here = msg.is_topic_message ? msg.message_thread_id : null;
    const key = m[1]?.toLowerCase();
    let text;
    if (key && LINK_KEYS.includes(key)) {
      topics[key] = here;
      saveOffset();
      log(`gatekeeper: topic ${key} linked to ${here ?? 'General chat'} by user ${msg.from?.id ?? 'anonymous admin'}`);
      text = `✅ This topic now gets the bot's ${key} posts.`;
    } else {
      const links = LINK_KEYS.map((k) => `${k}: ${topics[k] ? `topic ${topics[k]}` : k === 'rules' || k === 'help' || k === 'p2p' ? 'not linked' : 'General chat'}`).join('\n');
      text = `Use /topic <key> inside a topic. Keys: ${LINK_KEYS.join(', ')}.\n\n${links}`;
    }
    await call('sendMessage', { chat_id: chatId, ...(here ? { message_thread_id: here } : {}), text, reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true } })
      .catch((e) => log(`gatekeeper: could not answer /topic: ${e.description || e.message}`));
  }

  const senderName = (from) => [from?.first_name, from?.last_name].filter(Boolean).join(' ') || (from?.username ? `@${from.username}` : 'member');
  /** The name of a group message's author: "you" for the bot, the title an anonymous admin signs with, or the member's name. */
  const nameOf = (msg) => (msg?.from?.id && msg.from.id === me?.id ? 'you'
    : anonymousAdmin(msg, community) ? msg.author_signature || 'admin' : senderName(msg?.from));

  /** Remembers a group message for a later bare mention (memory only, never logged or saved). */
  function remember(topic, entry) {
    const t = now();
    const list = (recent.get(topic) ?? []).filter((m) => t - m.at < RECENT_MS);
    list.push({ ...entry, at: t });
    recent.set(topic, list.slice(-RECENT_MAX - 1));
    if (recent.size > 100) recent.delete(recent.keys().next().value);
  }

  /** True when this user was handled a moment ago; the map is pruned so it cannot grow without bound. */
  function repeated(user) {
    const t = now();
    const last = lastSeen.get(user);
    if (last !== undefined && t - last < REPEAT_MS) return true;
    lastSeen.set(user, t);
    if (lastSeen.size > 5000) for (const [u, at] of lastSeen) if (t - at >= REPEAT_MS) lastSeen.delete(u);
    return false;
  }

  async function sendRules(dmChat, user) {
    await call('sendMessage', {
      chat_id: dmChat, text: COMMUNITY_RULES, link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: AGREE_BUTTON, callback_data: `${CALLBACK_PREFIX}${community}` }]] },
    });
    pending.add(user);
  }

  async function onJoinRequest(req) {
    if (String(req.chat?.id) !== community) return;   // only our group
    const user = req.from?.id;
    if (!user) return;
    // user_chat_id may be messaged for 5 minutes after the request even if the person never started the bot.
    try { await sendRules(req.user_chat_id ?? user, user); log(`gatekeeper: rules sent to user ${user}`); }
    catch (e) { log(`gatekeeper: could not send the rules to user ${user}: ${e.description || e.message}`); }
  }

  async function onCallback(cq) {
    const user = cq.from?.id;
    if (!user || typeof cq.data !== 'string' || !cq.data.startsWith(CALLBACK_PREFIX)) return;
    if (cq.data.slice(CALLBACK_PREFIX.length) !== community) {
      await call('answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {});
      return;
    }
    if (repeated(user)) { await call('answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {}); return; }
    try {
      await call('approveChatJoinRequest', { chat_id: chatId, user_id: user });
    } catch (e) {
      const already = /USER_ALREADY_PARTICIPANT/i.test(e.description ?? '');
      log(`gatekeeper: approve failed for user ${user}: ${e.description || e.message}`);
      pending.delete(user);
      await call('answerCallbackQuery', { callback_query_id: cq.id, text: already ? ALREADY : EXPIRED, show_alert: true }).catch(() => {});
      return;
    }
    pending.delete(user);
    log(`gatekeeper: approved user ${user}`);
    queueWelcome(cq.from);
    await call('answerCallbackQuery', { callback_query_id: cq.id, text: 'Welcome!' }).catch(() => {});
    if (cq.message) {
      await call('editMessageText', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, text: WELCOME })
        .catch((e) => log(`gatekeeper: could not edit the message for user ${user}: ${e.description || e.message}`));
    }
  }

  async function isMember(user) {
    const hit = members.get(user);
    if (hit && now() - hit.at < 600_000) return hit.ok;
    let ok = false;
    try {
      const m = await call('getChatMember', { chat_id: chatId, user_id: user });
      ok = ['creator', 'administrator', 'member'].includes(m?.status) || (m?.status === 'restricted' && m.is_member === true);
    } catch { ok = false; }
    members.set(user, { ok, at: now() });
    if (members.size > 5000) members.clear();
    return ok;
  }

  /** Remembers that the bot answered this group message, so a repeated update or a later edit never gets a second answer. */
  function markAnswered(id) {
    if (!Number.isInteger(id) || answered.includes(id)) return;
    answered.push(id);
    if (answered.length > ANSWERED_MAX) answered = answered.slice(-ANSWERED_MAX);
    saveOffset();
  }

  /**
   * A question for the assistant: a mention or a reply to the bot in the group, or a private message from a member.
   * An edited group message is answered only when it now addresses the bot (a mention added by editing), within
   * EDIT_WINDOW_S of sending it, and never when the bot already answered that message.
   */
  async function askAssistant(msg, { edited = false } = {}) {
    if (!assistant || !me) return;
    const inGroup = String(msg.chat?.id) === community;
    if (inGroup && answered.includes(msg.message_id)) return;
    let q = assistantTrigger(msg, { me, community, topics });
    if (edited && (!q || q.where === 'private' || !(msg.edit_date && msg.date && msg.edit_date - msg.date <= EDIT_WINDOW_S))) return;
    if (!q) {
      // Not addressed to the bot, but a message in 🆘 HELP & SUPPORT or maybe a question about QU: answered unless an admin wrote it.
      q = autoTrigger(msg, { me, community, topics });
      if (q?.where === 'auto' && !assistant.auto) q = null;
      if (q && (await isAdmin(msg))) {
        if (q.where === 'help') log(`assistant: message from admin ${msg.from?.id ?? 'anonymous'} in the help topic, not answered`);
        return;
      }
    }
    if (!q) return;
    const user = msg.from?.id;
    if (!user) return;
    const topic = msg.is_topic_message ? msg.message_thread_id : 'general';
    // Under a member's message: a bare mention hands that message to the bot, and so does an admin's short note
    // ("Kobold Pool @quinviumbot"). The answer then replies to the member, so they see it. A member's own words with the
    // mention stay their own question.
    if (q.memberMsg && q.repliedTo && (q.admin || (await isAdmin(msg)))) q = { ...q, admin: true, handover: true };
    const forMember = q.memberMsg && (q.handover || !q.repliedTo) ? msg.reply_to_message : null;
    const reply = (text, to = forMember?.message_id ?? msg.message_id) => call('sendMessage', {
      chat_id: msg.chat.id, ...(msg.is_topic_message && msg.message_thread_id ? { message_thread_id: msg.message_thread_id } : {}),
      text, link_preview_options: { is_disabled: true }, reply_parameters: { message_id: to, allow_sending_without_reply: true },
    });
    if (q.where === 'recent') {
      const t = now();
      const list = (recent.get(topic) ?? []).filter((x) => x.id !== msg.message_id && t - x.at < RECENT_MS).slice(-RECENT_MAX);
      if (!list.some((x) => x.name !== 'you')) {
        await reply(EMPTY_TEXT).catch((e) => log(`assistant: could not answer user ${user}: ${e.description || e.message}`));
        return;
      }
      q = { ...q, question: formatRecent(list) };
    }
    if (q.where === 'help') {
      // The member's conversation in the topic so far, so "answer in Russian" or "where do I type it?" has its context.
      const t = now();
      const list = (recent.get(topic) ?? []).filter((x) => x.id !== msg.message_id && t - x.at < RECENT_MS && (x.from === user || x.to === user)).slice(-HELP_HISTORY);
      if (list.length) q = { ...q, earlier: formatRecent(list) };
    }
    if (q.where === 'private' && !(await isMember(user))) {
      if (!repeated(user)) await call('sendMessage', { chat_id: msg.chat.id, text: INTRO, link_preview_options: { is_disabled: true } }).catch(() => {});
      return;
    }
    const text = await assistant.answer(user, q);
    if (!text) return;
    try {
      const sent = await reply(text);
      if (q.where !== 'private') {
        remember(topic, { id: sent?.message_id ?? null, name: 'you', to: forMember?.from?.id ?? user, text, replyTo: nameOf(forMember ?? msg) });
        markAnswered(msg.message_id);
      }
    } catch (e) { log(`assistant: could not send the answer to user ${user}: ${e.description || e.message}`); }
  }

  /**
   * /announce from an admin in a private message: the text (or the picture with its caption) goes to the announcements
   * topic, and through `mirror` to Discord. Anyone else gets no answer, so the command stays unknown to members.
   */
  async function onAnnounce(msg, source) {
    const user = msg.from?.id;
    if (!user || !(await isAdmin(msg))) { log(`announce: /announce from user ${user ?? 'unknown'} ignored, not an admin`); return; }
    const dm = (text) => call('sendMessage', { chat_id: msg.chat.id, text, reply_parameters: { message_id: msg.message_id }, link_preview_options: { is_disabled: true } })
      .catch((e) => log(`announce: could not answer user ${user}: ${e.description || e.message}`));
    const body = source.replace(ANNOUNCE, '').trim();
    const image = announceMedia(msg);
    if (!body && !image) return dm(ANNOUNCE_HELP);
    if (body.length > (image ? CAPTION_MAX : TEXT_MAX)) return dm(`❌ Not posted: the ${image ? 'caption' : 'text'} has ${body.length} characters, at most ${image ? CAPTION_MAX : TEXT_MAX} fit.`);
    const where = topics.announcements ? { message_thread_id: topics.announcements } : {};
    try {
      if (image) await call('copyMessage', { chat_id: chatId, from_chat_id: msg.chat.id, message_id: msg.message_id, caption: body, ...where });
      else await call('sendMessage', { chat_id: chatId, text: body, link_preview_options: { is_disabled: true }, ...where });
    } catch (e) {
      log(`announce: Telegram refused the post of user ${user}: ${e.description || e.message}`);
      return dm(`❌ Not posted: Telegram said "${e.description || e.message}".`);
    }
    log(`announce: posted for user ${user}${image ? ` with a ${image.kind}` : ''}`);
    let discord = '';
    if (mirror) {
      try {
        const done = await mirror({ text: body, image });
        discord = typeof done === 'string' ? ` and to Discord #announcements (${done})` : done ? ' and to Discord #announcements' : '';
      }
      catch (e) { log(`announce: Discord failed: ${e.message}`); discord = `, but Discord failed (${e.message})`; }
    }
    return dm(`✅ Posted to 📢 ANNOUNCEMENTS${discord}.`);
  }

  async function onMessage(msg) {
    if (String(msg.chat?.id) === community) return onGroupMessage(msg);
    if (msg.chat?.type !== 'private') return;
    const source = typeof msg.text === 'string' ? msg.text : typeof msg.caption === 'string' ? msg.caption : '';
    if (ANNOUNCE.test(source)) return onAnnounce(msg, source);
    if (typeof msg.text !== 'string') return;
    if (!/^\/start(@\w+)?(\s|$)/.test(msg.text)) return askAssistant(msg);
    const user = msg.from?.id;
    if (!user || repeated(user)) return;
    try {
      if (pending.has(user)) await sendRules(msg.chat.id, user);   // lost the message: send the button again
      else await call('sendMessage', { chat_id: msg.chat.id, text: INTRO, link_preview_options: { is_disabled: true } });
    } catch (e) { log(`gatekeeper: could not answer /start from user ${user}: ${e.description || e.message}`); }
  }

  async function handle(update) {
    if (update.chat_join_request) return onJoinRequest(update.chat_join_request);
    if (update.callback_query) return onCallback(update.callback_query);
    if (update.message) return onMessage(update.message);
    // A link added later by editing is removed too. An edit that now mentions the bot is answered once (askAssistant).
    if (update.edited_message && String(update.edited_message.chat?.id) === community) {
      if (await moderate(update.edited_message)) return true;
      return askAssistant(update.edited_message, { edited: true });
    }
  }

  /** One long poll. The offset is saved after every update, so a restart never handles one twice. */
  async function pollOnce(timeout = 50) {
    const updates = await call('getUpdates', { offset, timeout, allowed_updates: ALLOWED_UPDATES }, { timeoutMs: (timeout + 15) * 1000 });
    for (const u of updates) {
      try { await handle(u); } catch (e) { log(`gatekeeper: update ${u.update_id} failed: ${e.message}`); }
      offset = u.update_id + 1;
      saveOffset();
    }
    await flushWelcome();
    return updates.length;
  }

  /** Runs until stop() is called. Never touches a webhook: if one is set, it says so and does not poll. */
  let stopped = false;
  async function run({ sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
    try {
      const info = await call('getWebhookInfo');
      if (info?.url) { log('gatekeeper: the bot has a webhook set, so join requests cannot be polled; gatekeeper is off (the webhook was left as it is)'); return 'webhook'; }
    } catch (e) { log(`gatekeeper: getWebhookInfo failed: ${e.description || e.message}`); }
    if (assistant && !me) {
      try { me = await call('getMe'); } catch (e) { log(`gatekeeper: getMe failed, the assistant stays off: ${e.description || e.message}`); }
    }
    log(`gatekeeper: on for chat ${community}${assistant && me ? `, assistant on as @${me.username}` : ''}`);
    while (!stopped) {
      try { await pollOnce(); } catch (e) {
        // 409: another getUpdates is running (a second copy of the announcer) or a webhook was set meanwhile.
        log(`gatekeeper: getUpdates failed, retrying: ${e.description || e.message}`);
        await sleep(e.status === 409 ? 30000 : 5000);
      }
    }
    return 'stopped';
  }

  return { handle, pollOnce, flushWelcome, run, stop: () => { stopped = true; }, get offset() { return offset; }, get topics() { return { ...topics }; }, get welcome() { return welcome; } };
}

/**
 * Builds the gatekeeper from the environment, or returns null (and the announcer behaves as before) when
 * COMMUNITY_CHAT_ID is unset, or when there is no bot token / this is a dry run.
 */
export function fromEnv(env, { dry = false, stateFile = null, log = console.log, fetch: f = fetch, assistant = null } = {}) {
  const chatId = env.COMMUNITY_CHAT_ID?.trim();
  if (!chatId) return null;
  if (dry || !env.TELEGRAM_BOT_TOKEN) { log('gatekeeper: COMMUNITY_CHAT_ID is set but there is no TELEGRAM_BOT_TOKEN (or this is a dry run), so it stays off'); return null; }
  return gatekeeper({ call: botApi({ token: env.TELEGRAM_BOT_TOKEN, fetch: f }), chatId, stateFile, log, assistant, ...moderationFromEnv(env) });
}

/** COMMUNITY_MODERATION=off turns link moderation off; COMMUNITY_ALLOWED_LINKS adds allowed sites ("example.org,github.com/someone"). */
export function moderationFromEnv(env) {
  return { moderation: !/^(off|0|false|no)$/i.test(env.COMMUNITY_MODERATION?.trim() ?? ''), allowedLinks: parseAllowed(env.COMMUNITY_ALLOWED_LINKS ?? '') };
}

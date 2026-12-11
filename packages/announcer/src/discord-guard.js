// The Discord scam guard: every minute the Worker reads the new messages in the server and removes scams with the same
// list as the Telegram group (src/scam.js). No gateway connection and nothing paid: one request lists the channels with
// their last message, and only channels with something new are read. Discord's own AutoMod blocks the same phrases at
// once; this guard is the second line that also bans, and it catches what AutoMod lets through (look-alike letters,
// edited filters, new tricks added here once for both places).
//
// Needs DISCORD_BOT_TOKEN (the same as for the slash commands) and DISCORD_GUILD_ID (the server), and the bot in the
// server with View Channels, Read Message History, Manage Messages, Ban Members and Timeout Members, its role above the
// member roles, and "Message Content Intent" on in the Developer Portal (Bot), or Discord sends the messages empty.
import { API } from './discord-bot.js';
import { scamCheck } from './scam.js';

/** Most channels read in one round; the rest wait for the next minute (the free plan allows 50 requests per run). */
export const MAX_CHANNELS = 12;
/** Most actions (delete, ban, timeout) in one round. */
export const MAX_ACTIONS = 20;
/** A 'delete' verdict also times the author out for this long. */
export const TIMEOUT_MS = 3600_000;
const ADMINISTRATOR = 1n << 3n;
const MANAGE_MESSAGES = 1n << 13n;
const BAN_MEMBERS = 1n << 2n;
const READABLE = new Set([0, 5, 10, 11, 12]);   // text, announcement and thread channels
const URL_RE = /https?:\/\/[^\s<>()[\]]+/gi;

/** Every link in a message: in its text, behind masked [text](url) links and in embeds a user attached. */
export function linksOf(m) {
  const out = [...String(m?.content ?? '').matchAll(URL_RE)].map((x) => x[0]);
  for (const e of m?.embeds ?? []) if (e?.url) out.push(e.url);
  return out;
}

/** Discord snowflakes compare as numbers. */
const newer = (a, b) => (a && b ? BigInt(a) > BigInt(b) : Boolean(a));

/**
 * One guard round. `state` is { last: {channelId: messageId}, staff: {at, owner, roles} } and is changed in place;
 * the caller stores it. Returns what was done, for the log and the tests.
 */
export async function guardRound({ botToken, guildId, state, fetch: f = fetch, log = console.log, now = Date.now }) {
  const done = { read: 0, deleted: 0, banned: 0, timedOut: 0 };
  let calls = 0;
  let actions = 0;
  const api = async (method, path, body, reason) => {
    calls++;
    const r = await f(`${API}${path}`, {
      method,
      headers: { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json', ...(reason ? { 'X-Audit-Log-Reason': encodeURIComponent(reason.slice(0, 200)) } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!r.ok) throw new Error(`${method} ${path.replace(/\d{15,}/g, ':id')}: HTTP ${r.status}`);
    return r.status === 204 ? null : r.json();
  };
  state.last ??= {};

  // Who is staff: the owner and roles that may administer, manage messages or ban. Read again every hour.
  if (!state.staff || now() - state.staff.at > 3600_000) {
    const g = await api('GET', `/guilds/${guildId}`);
    const roles = (g.roles ?? []).filter((r) => { const p = BigInt(r.permissions ?? 0); return (p & (ADMINISTRATOR | MANAGE_MESSAGES | BAN_MEMBERS)) !== 0n; }).map((r) => r.id);
    state.staff = { at: now(), owner: g.owner_id, roles };
  }

  const channels = (await api('GET', `/guilds/${guildId}/channels`)).filter((c) => READABLE.has(c.type) && c.last_message_id);
  const first = Object.keys(state.last).length === 0;
  const changed = channels.filter((c) => newer(c.last_message_id, state.last[c.id]));
  if (first) {
    // The first round only remembers where every channel is; old messages were there before the guard.
    for (const c of channels) state.last[c.id] = c.last_message_id;
    return done;
  }

  const members = new Map();
  const isStaff = async (userId) => {
    if (userId === state.staff.owner) return true;
    if (!members.has(userId)) {
      const m = await api('GET', `/guilds/${guildId}/members/${userId}`).catch(() => null);
      members.set(userId, (m?.roles ?? []).some((r) => state.staff.roles.includes(r)));
    }
    return members.get(userId);
  };

  for (const c of changed.slice(0, MAX_CHANNELS)) {
    const since = state.last[c.id];
    let list;
    try {
      list = await api('GET', since ? `/channels/${c.id}/messages?after=${since}&limit=50` : `/channels/${c.id}/messages?limit=10`);
    } catch (e) { log(`discord guard: ${e.message}`); state.last[c.id] = c.last_message_id; continue; }
    state.last[c.id] = c.last_message_id;
    for (const m of list ?? []) {
      done.read++;
      const a = m.author ?? {};
      if (a.bot || a.system || m.webhook_id || (m.type !== 0 && m.type !== 19)) continue;
      const v = scamCheck({ text: m.content, links: linksOf(m), name: [a.global_name, a.username, m.member?.nick].filter(Boolean).join(' ') });
      if (!v || actions >= MAX_ACTIONS || calls > 40) continue;
      if (await isStaff(a.id)) continue;
      actions++;
      const reason = `Quinvium scam guard: ${v.reason}`;
      try {
        await api('DELETE', `/channels/${c.id}/messages/${m.id}`, null, reason);
        done.deleted++;
      } catch (e) { log(`discord guard: could not delete (the bot needs Manage Messages): ${e.message}`); }
      try {
        if (v.verdict === 'ban') {
          await api('PUT', `/guilds/${guildId}/bans/${a.id}`, { delete_message_seconds: 3600 }, reason);
          done.banned++;
        } else {
          await api('PATCH', `/guilds/${guildId}/members/${a.id}`, { communication_disabled_until: new Date(now() + TIMEOUT_MS).toISOString() }, reason);
          done.timedOut++;
        }
      } catch (e) { log(`discord guard: could not ${v.verdict === 'ban' ? 'ban' : 'time out'} (the bot needs Ban Members / Timeout Members and a role above the member's): ${e.message}`); }
      log(`discord guard: ${v.verdict} user ${a.id} in channel ${c.id}: ${v.reason}`);
    }
  }
  // Channels that are gone are forgotten, so the state does not grow.
  const alive = new Set(channels.map((c) => c.id));
  for (const id of Object.keys(state.last)) if (!alive.has(id)) delete state.last[id];
  return done;
}

// Discord slash commands (/ask, /stats, /links) served by the same Worker, with no gateway connection and nothing paid.
// Discord posts every use of a command to POST /discord (the application's Interactions Endpoint URL), signed with the
// application's Ed25519 key; the Worker checks the signature, answers at once that it is working on it (a deferred
// reply), and fills the reply in afterwards through the interaction's own webhook (it needs no bot token).
//
// DISCORD_PUBLIC_KEY       the application's public key (Developer Portal → General Information); without it /discord
//                          refuses everything
// DISCORD_APPLICATION_ID   the application's ID, for registering the commands and editing the replies
// DISCORD_BOT_TOKEN        only to register the commands: the Worker does it by itself after a deploy when they change
// The bot token is a secret (`npx wrangler secret put NAME`); the public key and the application ID are not, but they are
// kept as secrets too, so wrangler.toml stays the same for everybody.
import { hashrate } from './format.js';

export const API = 'https://discord.com/api/v10';
const LIMIT = 2000;   // characters in one Discord message
export const MAX_QUESTION = 500;

/** The commands, as Discord registers them: only in servers (contexts 0), installed to a server (integration type 0). */
export const COMMANDS = [
  {
    name: 'ask', description: 'Ask the Quinvium assistant (a bot) a question about Quinvium',
    options: [{ type: 3, name: 'question', description: 'Your question', required: true, max_length: MAX_QUESTION }],
    contexts: [0], integration_types: [0],
  },
  { name: 'stats', description: 'Live Quinvium network numbers', contexts: [0], integration_types: [0] },
  { name: 'links', description: 'Official Quinvium links', contexts: [0], integration_types: [0] },
];

export const LINKS = [
  '**Official Quinvium links**',
  'Website: <https://quinvium.com>',
  'Download (only here or GitHub releases): <https://quinvium.com/download/>',
  'Explorer: <https://explorer.quinvium.com>',
  'Pools: <https://explorer.quinvium.com/pools>',
  'P2P exchange: <https://explorer.quinvium.com/p2p>',
  'Whitepaper: <https://quinvium.com/whitepaper/>',
  'Source code: <https://github.com/Lakylife/quinvium>',
  'X: <https://x.com/Quinvium>',
  'Telegram: <https://t.me/Quinvium>',
  'Reddit: <https://www.reddit.com/r/QuinviumMining/>',
  'Network: chain ID 52401, RPC <https://rpc.quinvium.com>, symbol QU',
  '',
  'Admins never DM first and never ask for coins, seed phrases or keys.',
].join('\n');

export const QUIET_TEXT = 'I have answered a lot of questions in the last hour. Please try again later or ask in the #help channel.';
export const NO_ASSISTANT_TEXT = 'The assistant is not available right now. Please ask in the #help channel.';
export const NO_STATS_TEXT = 'Live network numbers are not available right now. Please try again in a minute, or see <https://explorer.quinvium.com>.';

const hex = (s) => {
  const t = String(s ?? '');
  if (!/^(?:[0-9a-f]{2})+$/i.test(t)) return null;
  return Uint8Array.from(t.match(/../g), (b) => parseInt(b, 16));
};

/**
 * Whether a request really comes from Discord: an Ed25519 signature of timestamp + body with the application's key.
 * Discord also sends bad signatures on purpose when the endpoint is saved, and expects them refused.
 */
export async function verifyDiscord({ publicKey, signature, timestamp, body, subtle = crypto.subtle }) {
  const key = hex(publicKey);
  const sig = hex(signature);
  if (!key || key.length !== 32 || !sig || sig.length !== 64 || !timestamp) return false;
  try {
    const k = await subtle.importKey('raw', key, { name: 'Ed25519' }, false, ['verify']);
    return await subtle.verify({ name: 'Ed25519' }, k, sig, new TextEncoder().encode(String(timestamp) + body));
  } catch { return false; }
}

/** Discord would read these as formatting or mentions; a backslash shows them as they are. */
export const escapeMarkdown = (s) => String(s).replace(/[\\*_~`|<>#@[\]()-]/g, '\\$&');

/** The user who used a command (in a server it comes in `member`). */
export const interactionUser = (i) => i?.member?.user ?? i?.user ?? null;

/** The value of a command option. */
export const option = (i, name) => (i?.data?.options ?? []).find((o) => o.name === name)?.value;

/**
 * The immediate answer to an interaction: PONG to Discord's check, the links at once, and "thinking…" (a deferred reply)
 * for /ask and /stats, which are filled in later by `work`. `work` is null when nothing follows.
 * @returns {{ response: object, work: null | {command: 'ask'|'stats', user: object|null, question?: string} }}
 */
export function interactionResponse(i) {
  if (i?.type === 1) return { response: { type: 1 }, work: null };
  const name = i?.type === 2 ? i.data?.name : null;
  if (name === 'links') return { response: { type: 4, data: { content: LINKS, allowed_mentions: { parse: [] }, flags: 4 } }, work: null };
  if (name === 'stats') return { response: { type: 5 }, work: { command: 'stats', user: interactionUser(i) } };
  if (name === 'ask') {
    const question = String(option(i, 'question') ?? '').trim().slice(0, MAX_QUESTION);
    if (!question) return { response: { type: 4, data: { content: 'Please write a question after /ask.', flags: 64 } }, work: null };
    return { response: { type: 5 }, work: { command: 'ask', user: interactionUser(i), question } };
  }
  return { response: { type: 4, data: { content: 'Unknown command.', flags: 64 } }, work: null };
}

/** /stats from the announcer's last snapshot. */
export function statsText(snap, now = Date.now()) {
  if (!snap) return NO_STATS_TEXT;
  const era = Math.floor(snap.height / snap.halvingInterval);
  const next = (era + 1) * snap.halvingInterval;
  const days = Math.round(((next - snap.height) * snap.blockTime) / 86400);
  const supply = Number(BigInt(snap.supply ?? 0) / 10n ** 18n);
  const reward = Number(BigInt(snap.reward ?? 0) / 10n ** 14n) / 1e4;
  return [
    '**Quinvium mainnet now**',
    `Block height: ${snap.height.toLocaleString('en-US')}`,
    `Hashrate: ${hashrate(snap.hashrate)}`,
    `Supply: ${supply.toLocaleString('en-US')} QU of 64,000,000`,
    snap.day ? `Last 24 h: ${snap.day.blocks.toLocaleString('en-US')} blocks, ${snap.day.miners} active miners, ${snap.day.txs.toLocaleString('en-US')} transactions` : null,
    `Block reward: ${reward} QU, next halving at block ${next.toLocaleString('en-US')} (about ${days} days)`,
    snap.release ? `Latest app release: ${escapeMarkdown(snap.release.tag)}` : null,
    `More: <https://explorer.quinvium.com> · as of ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  ].filter(Boolean).join('\n');
}

/** The /ask reply: the question (quoted, so everybody sees what was asked) and the answer, within Discord's limit. */
export function askText(question, answer) {
  const q = `> ${escapeMarkdown(String(question).replace(/\s+/g, ' ').trim())}\n\n`;
  const a = String(answer ?? '').trim();
  const room = LIMIT - q.length;
  return q + (a.length > room ? `${a.slice(0, room - 2)} …` : a);
}

/** Fills in the deferred reply. Mentions never ping anybody and links do not unfold. */
export async function editReply({ applicationId, token, content, fetch: f = fetch }) {
  const r = await f(`${API}/webhooks/${applicationId}/${token}/messages/@original`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: String(content).slice(0, LIMIT), allowed_mentions: { parse: [] }, flags: 4 }),
  });
  if (!r.ok) throw new Error(`Discord answered ${r.status}`);
}

/** A short fingerprint of the command list, so they are registered again only when they change. */
export function commandsHash(commands = COMMANDS) {
  const s = JSON.stringify(commands);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}

/** Registers the global commands (replaces the whole list). Errors never include the token. */
export async function registerCommands({ applicationId, botToken, commands = COMMANDS, fetch: f = fetch }) {
  const r = await f(`${API}/applications/${applicationId}/commands`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bot ${botToken}` }, body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error(`Discord answered ${r.status} when registering the commands`);
}

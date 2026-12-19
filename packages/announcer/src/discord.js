// Discord mirror: every post that goes to a Telegram topic is also posted to the matching Discord channel, through a
// channel webhook (Server Settings → Integrations → Webhooks). A webhook needs no bot account, no gateway connection and
// nothing paid; it can only post into its one channel. Without a webhook URL for a topic nothing is sent there.
//
// DISCORD_WEBHOOK_ANNOUNCEMENTS  releases, halvings, milestones, records, the daily summary, urgent network alerts
// DISCORD_WEBHOOK_NODES          a node on another branch and its all-clear, node count milestones
// DISCORD_WEBHOOK_MINING         new miners and pools, hashrate swings, the majority warning, the 6-hour digest
// DISCORD_WEBHOOK_P2P            new P2P offers and completed trades
// The URLs contain the webhook's token: keep them as secrets (`npx wrangler secret put NAME`), never in a file.

/** Topic keys (TOPIC in events.js) that have a Discord channel. Welcomes ("general") stay in Telegram only. */
export const DISCORD_TOPICS = { announcements: 'ANNOUNCEMENTS', nodes: 'NODES', mining: 'MINING', p2p: 'P2P' };
const WEBHOOK = /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const LIMIT = 2000;   // characters in one Discord message

/** Webhook URL per topic key from the environment; malformed values are ignored. */
export function discordWebhooks(env = {}) {
  const out = {};
  for (const [topic, name] of Object.entries(DISCORD_TOPICS)) {
    const url = String(env[`DISCORD_WEBHOOK_${name}`] ?? '').trim();
    if (WEBHOOK.test(url)) out[topic] = url;
  }
  return out;
}

const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/** Discord would read these as formatting or mentions; a backslash shows them as they are. */
export const plain = (s) => s.replace(/[\\*_~`|]/g, '\\$&').replace(/(^|\n)(?=#{1,3} |[>-] )/g, '$1\\');

/**
 * Telegram HTML (only <b> and <a href> are used, see format.js) to Discord Markdown. Links become [text](<url>); the
 * posts are sent without link embeds, so they stay as short as in Telegram.
 */
export function discordText(html) {
  // One pass over tags and text (no nested patterns, so the time is linear in the input). Unknown tags are dropped.
  const out = [];
  let link = null;   // { url, text } while inside <a href>
  const TAG = /<(\/?)([a-z]+)(?: href="([^"<>]*)")?>/y;
  let i = 0;
  let text = '';
  const flush = () => { if (text) { const t = plain(unescape(text)); if (link) link.text += t; else out.push(t); text = ''; } };
  while (i < html.length) {
    if (html[i] === '<') {
      TAG.lastIndex = i;
      const m = TAG.exec(html);
      if (m) {
        flush();
        const [, close, name, href] = m;
        if (name === 'b') (link ? (link.text += '**') : out.push('**'));
        else if (name === 'a' && !close) link = { url: href === undefined ? '' : unescape(href), text: '' };
        else if (name === 'a' && close && link) {
          out.push(/^https:\/\/[^\s<>]+$/.test(link.url) ? `[${link.text}](<${link.url}>)` : link.text);
          link = null;
        }
        i = TAG.lastIndex;
        continue;
      }
      i += 1;   // a lone "<" is dropped, as Telegram would refuse it anyway
      continue;
    }
    text += html[i];
    i += 1;
  }
  flush();
  if (link) out.push(link.text);
  let result = out.join('');
  if (result.length > LIMIT) result = `${result.slice(0, LIMIT - 1)}…`;
  return result;
}

/**
 * The Discord channel. `send(topic, msg)` posts a Telegram message (HTML) to the topic's webhook; it is a no-op for a
 * topic without one. Mentions are switched off, so a post can never ping @everyone or a role.
 */
export function discord({ webhooks = {}, fetch: f = fetch, log = console.log, dry = false } = {}) {
  const topics = Object.keys(webhooks);
  return {
    name: 'discord', dry: dry || !topics.length, topics,
    has: (topic) => !!webhooks[topic],
    async send(topic, msg) {
      const url = webhooks[topic];
      if (!url || !msg?.text) return false;
      const content = discordText(msg.text);
      if (dry) { log(`[dry-run discord ${topic}${msg.image ? ` with ${msg.image.name}` : ''}]\n${content}\n`); return true; }
      const payload = { content, allowed_mentions: { parse: [] }, flags: 4 };   // 4 = no link embeds
      let init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
      if (msg.image) {
        // A completed P2P trade: its picture goes along from memory and is not kept anywhere.
        const form = new FormData();
        form.append('payload_json', JSON.stringify(payload));
        form.append('files[0]', new Blob([msg.image.data], { type: msg.image.type }), msg.image.name);
        init = { method: 'POST', body: form };
      }
      const r = await f(`${url}?wait=true`, { ...init, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(`discord ${r.status}: ${j.message ?? 'error'}`);   // the webhook URL is never printed
      }
      return true;
    },
  };
}

/**
 * One post with an optional picture straight to a webhook (an admin's /announce). `text` is plain text; the picture is
 * { data: ArrayBuffer, name, type }. Mentions are off and links get no embeds, as in send().
 */
export async function discordPost(url, { text = '', image = null }, { fetch: f = fetch } = {}) {
  let content = plain(text);
  if (content.length > LIMIT) content = `${content.slice(0, LIMIT - 1)}…`;
  const payload = { content, allowed_mentions: { parse: [] }, flags: 4 };
  let init;
  if (image) {
    const form = new FormData();
    form.append('payload_json', JSON.stringify(payload));
    form.append('files[0]', new Blob([image.data], { type: image.type || 'application/octet-stream' }), image.name || 'image');
    init = { method: 'POST', body: form };
  } else {
    init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
  }
  const r = await f(`${url}?wait=true`, { ...init, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(`discord ${r.status}: ${j.message ?? 'error'}`);   // the webhook URL is never printed
  }
  return true;
}

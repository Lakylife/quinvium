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
const plain = (s) => s.replace(/[\\*_~`|]/g, '\\$&').replace(/(^|\n)(?=#{1,3} |[>-] )/g, '$1\\');

/**
 * Telegram HTML (only <b> and <a href> are used, see format.js) to Discord Markdown. Links become [text](<url>); the
 * posts are sent without link embeds, so they stay as short as in Telegram.
 */
export function discordText(html) {
  const parts = [];
  let last = 0;
  const re = /<b>([\s\S]*?)<\/b>|<a href="([^"]*)">([\s\S]*?)<\/a>|<[^>]+>/g;
  for (let m; (m = re.exec(html));) {
    parts.push(plain(unescape(html.slice(last, m.index))));
    if (m[1] !== undefined) parts.push(`**${plain(unescape(m[1].replace(/<[^>]+>/g, '')))}**`);
    else if (m[2] !== undefined) {
      const url = unescape(m[2]);
      const text = unescape(m[3].replace(/<[^>]+>/g, ''));
      parts.push(/^https:\/\//.test(url) ? `[${plain(text)}](<${url}>)` : plain(text));
    }
    last = re.lastIndex;
  }
  parts.push(plain(unescape(html.slice(last))));
  let text = parts.join('');
  if (text.length > LIMIT) text = `${text.slice(0, LIMIT - 1)}…`;
  return text;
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
      if (dry) { log(`[dry-run discord ${topic}]\n${content}\n`); return true; }
      const r = await f(`${url}?wait=true`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, allowed_mentions: { parse: [] }, flags: 4 }),   // 4 = no link embeds
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(`discord ${r.status}: ${j.message ?? 'error'}`);   // the webhook URL is never printed
      }
      return true;
    },
  };
}

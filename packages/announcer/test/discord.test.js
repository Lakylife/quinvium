// The Discord mirror: webhook URLs from the environment, Telegram HTML to Discord Markdown, and posts without pings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DISCORD_TOPICS, discord, discordPost, discordText, discordWebhooks } from '../src/discord.js';
import { TOPIC_KEYS } from '../src/events.js';
import { telegramMessage } from '../src/format.js';

const HOOK = 'https://discord.com/api/webhooks/123456789012345678/abcDEF_-123';
const quiet = () => {};

test('webhook URLs are read per topic, and anything that is not a Discord webhook is ignored', () => {
  const hooks = discordWebhooks({
    DISCORD_WEBHOOK_ANNOUNCEMENTS: ` ${HOOK} `,
    DISCORD_WEBHOOK_MINING: 'https://evil.example/api/webhooks/1/x',
    DISCORD_WEBHOOK_P2P: 'http://discord.com/api/webhooks/1/x',
  });
  assert.deepEqual(hooks, { announcements: HOOK });
  for (const topic of Object.keys(DISCORD_TOPICS)) assert.ok(TOPIC_KEYS.includes(topic), `${topic} is a known topic`);
  assert.ok(!('general' in DISCORD_TOPICS), 'welcomes stay in Telegram');
});

test('Telegram HTML becomes Discord Markdown without embeds or accidental formatting', () => {
  const text = discordText('🏁 <b>Block 100,000 &amp; up</b>\n\n- 4 QU *per* block_x\n\n🔗 <a href="https://explorer.quinvium.com/block/1?a=1&amp;b=2">explorer.quinvium.com</a>\n\n#Quinvium #PoW');
  assert.equal(text, '🏁 **Block 100,000 & up**\n\n\\- 4 QU \\*per\\* block\\_x\n\n🔗 [explorer.quinvium.com](<https://explorer.quinvium.com/block/1?a=1&b=2>)\n\n#Quinvium #PoW');
  assert.equal(discordText('<a href="javascript:alert(1)">x</a>'), 'x', 'only https links are kept');
  assert.ok(discordText('a'.repeat(3000)).length <= 2000, 'one Discord message');
  assert.equal(discordText('<script>x</script> <b>y</b>'), 'x **y**', 'unknown tags are dropped');
  const t0 = Date.now();
  discordText('<'.repeat(50_000) + '<b>a'.repeat(20_000) + '<a href="">a'.repeat(20_000));
  assert.ok(Date.now() - t0 < 1000, 'linear time on hostile input');
});

test('a real announcement converts cleanly', () => {
  const msg = telegramMessage({ kind: 'milestone', data: { height: 100000, supply: 400000, hashrate: 5e9 } });
  const text = discordText(msg.text);
  assert.match(text, /^\S+ \*\*.+\*\*\n/);
  assert.ok(!/<\/?[ab][ >]/.test(text), 'no HTML left');
  assert.match(text, /\]\(<https:\/\/[^>]+>\)/);
});

test('a post goes to the topic webhook with mentions off and embeds suppressed; a topic without one sends nothing', async () => {
  const calls = [];
  const f = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); };
  const ch = discord({ webhooks: { mining: HOOK }, fetch: f, log: quiet });
  assert.equal(ch.dry, false);
  assert.equal(await ch.send('announcements', { text: 'x' }), false);
  assert.equal(await ch.send('mining', { text: '<b>New pool</b>' }), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${HOOK}?wait=true`);
  assert.deepEqual(calls[0].body, { content: '**New pool**', allowed_mentions: { parse: [] }, flags: 4 });
});

test('a failed post throws without printing the webhook URL', async () => {
  const f = async () => new Response(JSON.stringify({ message: 'Unknown Webhook' }), { status: 404 });
  const ch = discord({ webhooks: { p2p: HOOK }, fetch: f, log: quiet });
  await assert.rejects(ch.send('p2p', { text: 'x' }), (e) => e.message === 'discord 404: Unknown Webhook' && !e.message.includes('abcDEF'));
});

test('the announcer mirrors a Telegram event to its Discord topic and survives a Discord failure', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'discord-'));
  Object.assign(process.env, { ANNOUNCER_STATE: join(dir, 'state.json') });
  const { mirrorToDiscord } = await import('../src/main.js');
  const sent = [];
  const ok = { dry: false, has: (t) => t === 'mining', send: async (topic, msg) => { sent.push({ topic, msg }); return true; } };
  await mirrorToDiscord({ key: 'pool:1', kind: 'pool', data: { address: '0x' + '1'.repeat(40), name: 'Test pool' } }, ok);
  await mirrorToDiscord({ key: 'milestone:1', kind: 'milestone', data: { height: 10000, supply: 1, hashrate: 1 } }, ok);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].topic, 'mining');
  const failing = { dry: false, has: () => true, send: async () => { throw new Error('discord 500: error'); } };
  await mirrorToDiscord({ key: 'milestone:2', kind: 'milestone', data: { height: 10000, supply: 1, hashrate: 1 } }, failing);
});

test('discordPost sends text with the picture as multipart, mentions off', async () => {
  const seen = [];
  const f = async (url, init) => { seen.push({ url, init }); return new Response('{}', { status: 200 }); };
  await discordPost('https://discord.com/api/webhooks/1/abc', { text: 'Hi @everyone', image: { data: new Uint8Array([1, 2, 3]).buffer, name: 'p.png', type: 'image/png' } }, { fetch: f });
  assert.equal(seen[0].url, 'https://discord.com/api/webhooks/1/abc?wait=true');
  const form = seen[0].init.body;
  const payload = JSON.parse(form.get('payload_json'));
  assert.equal(payload.content, 'Hi @everyone');
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.equal(form.get('files[0]').name, 'p.png');
  await assert.rejects(discordPost('https://discord.com/api/webhooks/1/abc', { text: 'x' }, { fetch: async () => new Response('{"message":"Unknown Webhook"}', { status: 404 }) }), /discord 404: Unknown Webhook/);
});

// Discord slash commands: signature check, immediate answers, /stats and /ask texts, reply edits and registration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { API, COMMANDS, LINKS, MAX_QUESTION, NO_STATS_TEXT, askText, commandsHash, editReply, interactionResponse, registerCommands, statsText, verifyDiscord } from '../src/discord-bot.js';
import { assistant, DISCORD_ERROR_TEXT, ERROR_TEXT } from '../src/assistant.js';

const subtle = webcrypto.subtle;
const toHex = (b) => Buffer.from(b).toString('hex');
const snap = { height: 120_345, hashrate: 2_500_000_000, supply: '481380000000000000000000', reward: '4000000000000000000', halvingInterval: 8_000_000, blockTime: 15, day: { blocks: 5_700, miners: 9, txs: 1_240 }, release: { tag: 'v2.18.2' } };
const usage = { input_tokens: 180, cache_read_input_tokens: 3500, cache_creation_input_tokens: 0, output_tokens: 250 };

async function keys() {
  const k = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const sign = async (ts, body) => toHex(await subtle.sign({ name: 'Ed25519' }, k.privateKey, new TextEncoder().encode(ts + body)));
  return { publicKey: toHex(await subtle.exportKey('raw', k.publicKey)), sign };
}

test('only requests signed with the application key pass', async () => {
  const { publicKey, sign } = await keys();
  const body = '{"type":1}';
  const signature = await sign('1700000000', body);
  assert.equal(await verifyDiscord({ publicKey, signature, timestamp: '1700000000', body, subtle }), true);
  assert.equal(await verifyDiscord({ publicKey, signature, timestamp: '1700000001', body, subtle }), false, 'other timestamp');
  assert.equal(await verifyDiscord({ publicKey, signature, timestamp: '1700000000', body: '{"type":2}', subtle }), false, 'other body');
  const other = await keys();
  assert.equal(await verifyDiscord({ publicKey: other.publicKey, signature, timestamp: '1700000000', body, subtle }), false, 'other key');
  for (const bad of [undefined, '', 'zz', '00'.repeat(63)]) {
    assert.equal(await verifyDiscord({ publicKey, signature: bad, timestamp: '1700000000', body, subtle }), false);
    assert.equal(await verifyDiscord({ publicKey: bad, signature, timestamp: '1700000000', body, subtle }), false);
  }
  assert.equal(await verifyDiscord({ publicKey, signature, timestamp: null, body, subtle }), false);
});

test('immediate answers: PONG, the links at once, "thinking" for /ask and /stats', () => {
  assert.deepEqual(interactionResponse({ type: 1 }), { response: { type: 1 }, work: null });
  const links = interactionResponse({ type: 2, data: { name: 'links' } });
  assert.equal(links.response.type, 4);
  assert.equal(links.response.data.content, LINKS);
  assert.deepEqual(links.response.data.allowed_mentions, { parse: [] });
  assert.equal(links.work, null);
  const user = { id: '42', username: 'miner' };
  assert.deepEqual(interactionResponse({ type: 2, data: { name: 'stats' }, member: { user } }), { response: { type: 5 }, work: { command: 'stats', user } });
  const long = 'x'.repeat(MAX_QUESTION + 50);
  const ask = interactionResponse({ type: 2, data: { name: 'ask', options: [{ name: 'question', type: 3, value: `  ${long} ` }] }, member: { user } });
  assert.deepEqual(ask.response, { type: 5 });
  assert.equal(ask.work.question.length, MAX_QUESTION);
  assert.equal(ask.work.user, user);
  const empty = interactionResponse({ type: 2, data: { name: 'ask', options: [{ name: 'question', value: '  ' }] } });
  assert.equal(empty.work, null);
  assert.equal(empty.response.data.flags, 64, 'only the member sees it');
  assert.equal(interactionResponse({ type: 2, data: { name: 'nope' } }).work, null);
  assert.ok(LINKS.split('\n').some((l) => l.startsWith('Download') && l.endsWith('<https://quinvium.com/download/>')));
  assert.doesNotMatch(LINKS, /discord\.gg/);
});

test('/stats shows the live numbers, or says they are not there yet', () => {
  const t = statsText(snap, Date.UTC(2026, 11, 11, 12));
  assert.match(t, /Block height: 120,345/);
  assert.match(t, /Supply: 481,380 QU of 64,000,000/);
  assert.match(t, /9 active miners/);
  assert.match(t, /Block reward: 4 QU, next halving at block 8,000,000/);
  assert.match(t, /v2\.18\.2/);
  assert.match(t, /2026-12-11 12:00 UTC/);
  assert.equal(statsText(null), NO_STATS_TEXT);
});

test('/ask quotes the question without formatting or pings, and stays within 2000 characters', () => {
  const t = askText('@everyone **free** <@123> [x](https://evil)', 'Chain ID 52401.');
  assert.ok(t.startsWith('> \\@everyone \\*\\*free\\*\\* \\<\\@123\\> \\[x\\]\\(https://evil\\)\n\n'));
  assert.ok(t.endsWith('Chain ID 52401.'));
  assert.ok(askText('q', 'a'.repeat(5000)).length <= 2000);
});

test('the deferred reply is edited through the interaction webhook, without pings', async () => {
  const calls = [];
  const fetch = async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200 }; };
  await editReply({ applicationId: '111', token: 'tok', content: 'hi', fetch });
  assert.equal(calls[0].url, `${API}/webhooks/111/tok/messages/@original`);
  assert.equal(calls[0].init.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].init.body), { content: 'hi', allowed_mentions: { parse: [] }, flags: 4 });
  await assert.rejects(editReply({ applicationId: '1', token: 't', content: 'x', fetch: async () => ({ ok: false, status: 404 }) }), /404/);
});

test('commands are registered with the bot token, and errors never show it', async () => {
  const calls = [];
  await registerCommands({ applicationId: '111', botToken: 'SECRET', fetch: async (url, init) => { calls.push({ url, init }); return { ok: true }; } });
  assert.equal(calls[0].url, `${API}/applications/111/commands`);
  assert.equal(calls[0].init.method, 'PUT');
  assert.equal(calls[0].init.headers.Authorization, 'Bot SECRET');
  assert.deepEqual(JSON.parse(calls[0].init.body).map((c) => c.name), ['ask', 'stats', 'links']);
  for (const c of COMMANDS) assert.deepEqual(c.contexts, [0], 'servers only');
  await assert.rejects(registerCommands({ applicationId: '1', botToken: 'SECRET', fetch: async () => ({ ok: false, status: 401 }) }), (e) => !e.message.includes('SECRET'));
  assert.equal(commandsHash(), commandsHash(COMMANDS));
  assert.notEqual(commandsHash(), commandsHash([...COMMANDS, { name: 'x' }]));
});

test('the assistant answers /ask in Discord mode and points to #help, not to Telegram topics', async () => {
  const calls = [];
  const client = { messages: { create: async (p) => { calls.push(p); return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ skip: false, reply: 'Chain ID 52401.' }) }], usage }; } } };
  const a = assistant({ client, log: () => {}, system: 'S' });
  assert.equal(await a.answer('discord:42', { question: 'chain id?', repliedTo: null, where: 'discord' }), 'Chain ID 52401.');
  assert.match(calls[0].messages[0].content, /^Mode: discord\n/);
  const failing = assistant({ client: { messages: { create: async () => { throw new Error('down'); } } }, log: () => {}, system: 'S' });
  assert.equal(await failing.answer('discord:42', { question: 'q', repliedTo: null, where: 'discord' }), DISCORD_ERROR_TEXT);
  assert.notEqual(DISCORD_ERROR_TEXT, ERROR_TEXT);
  assert.doesNotMatch(DISCORD_ERROR_TEXT, /HELP & SUPPORT/);
});

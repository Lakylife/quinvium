// The community assistant with a mocked Claude client: no network, no cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DOCS, docsText, recentChangelog, REPLY_FORMAT, HELP_ERROR_TEXT, HELP_PER_USER_HOUR, HELP_REFUSAL_TEXT, parseReply, DAILY_LIMIT, ERROR_TEXT, MAX_INPUT, MODEL, PER_USER_HOUR, REFUSAL_TEXT, assistant, cost, networkFacts, systemPrompt, trigger } from '../src/assistant.js';
import { gatekeeper } from '../src/gatekeeper.js';

const CHAT = '-1005888614238';
const ME = { id: 999, username: 'quinviumbot', is_bot: true };
const quiet = () => {};
const dir = mkdtempSync(join(tmpdir(), 'assistant-'));
const usage = { input_tokens: 180, cache_read_input_tokens: 3500, cache_creation_input_tokens: 0, output_tokens: 250 };

/** The model's structured reply; 'SKIP' stands for {skip: true}. */
const J = (t) => JSON.stringify(t === 'SKIP' ? { skip: true, reply: '' } : { skip: false, reply: t });
function fakeClient(reply = () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J('Chain ID 52401.') }], usage })) {
  const calls = [];
  return { calls, messages: { create: async (params) => { calls.push(params); return reply(params); } } };
}
const group = (o = {}) => ({ message_id: 7, chat: { id: Number(CHAT), type: 'supergroup', is_forum: true }, from: { id: 5, first_name: 'A' }, is_topic_message: true, message_thread_id: 50, ...o });
const mention = (text = '@quinviumbot what is the chain id?', o = {}) => group({ text, entities: [{ type: 'mention', offset: text.indexOf('@'), length: 12 }], ...o });
const snap = { height: 12_345, hashrate: 2_500_000, supply: '49380000000000000000000', reward: '4000000000000000000', halvingInterval: 8_000_000, blockTime: 15, day: { blocks: 5_700, miners: 9, txs: 40 }, release: { tag: 'v2.16.2' } };

test('triggers: a mention or a reply to the bot in the group, a private message; never bots, commands or quiet topics', () => {
  const ctx = { me: ME, community: CHAT, topics: { announcements: 11, mining: 33, rules: 2 } };
  assert.deepEqual(trigger(mention(), ctx), { question: 'what is the chain id?', repliedTo: null, where: 'group' });
  assert.equal(trigger(group({ text: 'what is the chain id?' }), ctx), null, 'not addressed to the bot');
  const reply = trigger(group({ text: 'and testnet?', reply_to_message: { from: { id: ME.id }, text: 'Chain ID 52401.' } }), ctx);
  assert.deepEqual(reply, { question: 'and testnet?', repliedTo: 'Chain ID 52401.', where: 'group' });
  assert.equal(trigger(group({ text: 'hi', reply_to_message: { from: { id: 77 }, forum_topic_created: {}, text: '' } }), ctx), null, 'a plain topic message is not a reply');
  for (const thread of [11, 33, 2]) assert.equal(trigger(mention(undefined, { message_thread_id: thread }), ctx), null, `quiet topic ${thread}`);
  assert.equal(trigger(mention(undefined, { from: { id: 6, is_bot: true } }), ctx), null, 'bots');
  assert.equal(trigger(mention('/topic mining @quinviumbot'), ctx), null, 'commands');
  assert.equal(trigger(mention(undefined, { chat: { id: -100123, type: 'supergroup' } }), ctx), null, 'another group');
  assert.equal(trigger({ chat: { id: 5, type: 'private' }, from: { id: 5 }, text: 'how do I mine?' }, ctx).where, 'private');
  assert.deepEqual(trigger(mention('@quinviumbot'), ctx), { question: null, repliedTo: null, where: 'recent' }, 'a bare mention reads the recent messages');
  assert.deepEqual(trigger(mention('@quinviumbot', { reply_to_message: { from: { id: 77 }, text: 'how do I start mining on my node?' } }), ctx),
    { question: 'how do I start mining on my node?', repliedTo: null, where: 'group' }, 'a bare mention under a member\'s message answers that message');
  assert.equal(trigger(mention('@quinviumbot', { reply_to_message: { from: { id: ME.id }, text: 'Chain ID 52401.' } }), ctx), null, 'a bare mention under the bot\'s own message');
  assert.equal(trigger(mention('@quinviumbot', { reply_to_message: { from: { id: 77 }, forum_topic_created: {}, text: '' } }), ctx).where, 'recent', 'a bare mention in a topic');
  const long = trigger(mention(`@quinviumbot ${'x'.repeat(5000)}`), ctx);
  assert.equal(long.question.length, MAX_INPUT + 2, 'long questions are cut');
});

test('the request: Haiku, low effort, a cached frozen system prompt, live numbers only in the user message', async () => {
  const client = fakeClient();
  const a = assistant({ client, facts: () => snap, log: quiet, now: () => Date.UTC(2026, 10, 27, 12) });
  assert.equal(await a.answer(5, { question: 'what is the chain id?', repliedTo: 'earlier text' }), 'Chain ID 52401.');
  const [p] = client.calls;
  assert.equal(p.model, MODEL);
  assert.equal(p.model, 'claude-haiku-5-5');
  assert.deepEqual(p.output_config, { effort: 'low', format: REPLY_FORMAT }, 'structured output: only "reply" can reach the group');
  assert.ok(p.max_tokens <= 1000);
  assert.deepEqual(p.system[0].cache_control, { type: 'ephemeral' });
  assert.equal(p.system[0].text, systemPrompt(), 'the same bytes every time');
  assert.doesNotMatch(p.system[0].text, /12,345|Etherscan/, 'no live numbers and no Etherscan in the cached part');
  assert.match(p.system[0].text, /52401/);
  assert.match(p.system[0].text, /financial advice/);
  for (const topic of ['📌 RULES & LINKS', '🆘 HELP & SUPPORT', '⛏️ MINING CHAT', '🍴 Forks & Upgrades', '🇰🇷 Korean']) assert.ok(p.system[0].text.includes(topic), topic);
  assert.ok(systemPrompt(undefined, '').length < 26_000, 'the quick facts stay a few thousand tokens (the docs are measured below)');
  assert.equal(p.messages.length, 1, 'no history');
  const content = p.messages[0].content;
  assert.match(content, /height 12,345/);
  assert.match(content, /latest release v2\.16\.2/);
  assert.match(content, /next halving at block 8,000,000/);
  assert.match(content, /<replied_to>\nearlier text\n<\/replied_to>/);
  assert.match(content, /<question>\nwhat is the chain id\?\n<\/question>/);
  assert.match(networkFacts(null), /not available/);
});

test('one answer costs well under $0.002 with the cache, and the estimate follows the usage numbers', () => {
  assert.ok(cost(usage) < 0.0005, `cached answer ${cost(usage)}`);
  const cold = { input_tokens: 180, cache_creation_input_tokens: 3500, output_tokens: 600 };
  assert.ok(cost(cold) < 0.002, `first answer ${cost(cold)}`);
  assert.equal(cost({ input_tokens: 1_000_000 }), 0.10);
  assert.equal(cost({ output_tokens: 1_000_000 }), 0.50);
});

test('caps: 5 answers an hour per user (never told, the bot stays silent), a daily total, kept across restarts', async () => {
  let t = Date.UTC(2026, 10, 27, 12);
  const stateFile = join(dir, 'assistant.json');
  const client = fakeClient();
  const a = assistant({ client, log: quiet, now: () => t, stateFile, dailyLimit: 7 });
  for (let i = 0; i < PER_USER_HOUR; i++) assert.equal(await a.answer(5, { question: 'q' }), 'Chain ID 52401.');
  assert.equal(await a.answer(5, { question: 'q' }), null, 'no limit notice to members');
  assert.equal(await a.answer(5, { question: 'q' }), null);
  assert.equal(client.calls.length, PER_USER_HOUR);
  const again = assistant({ client, log: quiet, now: () => t, stateFile, dailyLimit: 7 });
  assert.equal(await again.answer(5, { question: 'q' }), null, 'the limit survives a restart');
  assert.equal(await again.answer(6, { question: 'q' }), 'Chain ID 52401.');
  assert.equal(await again.answer(7, { question: 'q' }), 'Chain ID 52401.');
  assert.equal(await again.answer(8, { question: 'q' }), null, 'daily total reached');
  assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).answers, 7);
  t += 86_400_000;
  assert.equal(await again.answer(8, { question: 'q' }), 'Chain ID 52401.', 'a new day');
  assert.equal(DAILY_LIMIT, 150);
});

test('a refusal, an empty answer and an API error get a short polite reply; the log has numbers, not texts', async () => {
  const lines = [];
  const refusing = assistant({ client: fakeClient(() => ({ stop_reason: 'refusal', stop_details: { category: null }, content: [], usage })), log: (l) => lines.push(l) });
  assert.equal(await refusing.answer(5, { question: 'secret question text' }), REFUSAL_TEXT);
  const empty = assistant({ client: fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }], usage })), log: quiet });
  assert.equal(await empty.answer(5, { question: 'q' }), ERROR_TEXT);
  const failing = assistant({ client: { messages: { create: async () => { throw Object.assign(new Error('boom'), { status: 529 }); } } }, log: (l) => lines.push(l) });
  assert.equal(await failing.answer(5, { question: 'q' }), ERROR_TEXT);
  assert.ok(lines.some((l) => /\$0\.000\d+/.test(l) && /cache read 3500/.test(l)));
  assert.ok(lines.every((l) => !l.includes('secret question text') && !l.includes('Chain ID')));
});

test('in the group the answer replies to the question in the same topic; private questions need membership', async () => {
  const calls = [];
  const call = async (method, params) => {
    calls.push({ method, params });
    if (method === 'getChatMember') return { status: params.user_id === 5 ? 'member' : 'left' };
    return true;
  };
  const helper = assistant({ client: fakeClient(), log: quiet });
  const g = gatekeeper({ call, chatId: CHAT, log: quiet, assistant: helper, me: ME });
  await g.handle({ update_id: 1, message: mention() });
  const sent = calls.filter((c) => c.method === 'sendMessage');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].params.message_thread_id, 50);
  assert.equal(sent[0].params.reply_parameters.message_id, 7);
  assert.equal(sent[0].params.text, 'Chain ID 52401.');
  assert.equal(sent[0].params.parse_mode, undefined, 'plain text');
  await g.handle({ update_id: 2, message: { message_id: 3, chat: { id: 5, type: 'private' }, from: { id: 5 }, text: 'how do I mine?' } });
  assert.equal(calls.filter((c) => c.method === 'sendMessage').at(-1).params.text, 'Chain ID 52401.');
  await g.handle({ update_id: 3, message: { message_id: 4, chat: { id: 6, type: 'private' }, from: { id: 6 }, text: 'how do I mine?' } });
  assert.match(calls.filter((c) => c.method === 'sendMessage').at(-1).params.text, /invite link/, 'not a member: how to join');
  const before = calls.length;
  const off = gatekeeper({ call, chatId: CHAT, log: quiet, me: ME });
  await off.handle({ update_id: 4, message: mention() });
  assert.equal(calls.length, before, 'without the assistant nothing happens');
});

test('auto-answers: questions about QU or Quinvium nobody addressed to the bot', async () => {
  const { autoTrigger } = await import('../src/assistant.js');
  const ctx = { me: ME, community: CHAT, topics: { announcements: 11, mining: 33, welcome: 3, rules: 2 } };
  const msg = (text, o = {}) => group({ text, ...o });
  for (const text of ['Is there a reference price for QU coins now?', 'how do I mine QU?', 'where can I buy quinvium?', 'Which pool is best for mining this coin?', 'does tQU have any value', 'any news about Quinvium']) {
    const q = autoTrigger(msg(text), ctx);
    assert.ok(q, text);
    assert.equal(q.where, 'auto');
    assert.equal(q.topic, 50);
  }
  for (const text of ['hello everyone', 'nice weather?', "what's the price?", 'when listing on an exchange?', 'QU', 'QU to the moon', "qu'est-ce que c'est ?", 'is anyone mining tonight?']) {
    assert.equal(autoTrigger(msg(text), ctx), null, text);
  }
  assert.equal(autoTrigger(msg('how do I mine QU?', { from: { id: 6, is_bot: true } }), ctx), null, 'bots');
  assert.equal(autoTrigger(msg('how do I mine QU?', { sender_chat: { id: Number(CHAT) } }), ctx), null, 'anonymous admins');
  for (const thread of [11, 33, 3, 2]) assert.equal(autoTrigger(msg('how do I mine QU?', { message_thread_id: thread }), ctx), null, `closed topic ${thread}`);
  assert.equal(autoTrigger(mention('@quinviumbot how do I mine QU?'), ctx), null, 'a mention takes the normal path');
  assert.equal(autoTrigger(msg('and QU?', { reply_to_message: { from: { id: ME.id }, text: 'x' } }), ctx), null, 'a reply to the bot takes the normal path');
  assert.equal(autoTrigger(msg('/price QU?'), ctx), null, 'commands');
  assert.equal(autoTrigger({ ...msg('how do I mine QU?'), chat: { id: 5, type: 'private' } }, ctx), null, 'not in private');
  assert.equal(autoTrigger(msg('how do I mine QU?', { is_topic_message: false, message_thread_id: undefined }), ctx).topic, 'general');
});

test('auto-answers: SKIP stays silent, one per topic a minute, off with ASSISTANT_AUTO=off, no notices', async () => {
  let t = Date.UTC(2026, 10, 28, 12);
  let reply = 'QU has no official price.';
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J(reply) }], usage }));
  const a = assistant({ client, log: quiet, now: () => t });
  const q = (topic = 50) => ({ question: 'Is there a reference price for QU coins now?', repliedTo: null, where: 'auto', topic });
  assert.equal(await a.answer(5, q()), 'QU has no official price.');
  assert.match(client.calls[0].messages[0].content, /^Mode: auto\n/);
  assert.match(client.calls[0].system[0].text, /set "skip" to true/);
  assert.equal(client.calls[0].system[0].text, systemPrompt(), 'the same cached system prompt as normal answers');
  assert.equal(await a.answer(6, q()), null, 'cooldown in the same topic');
  assert.equal(client.calls.length, 1);
  assert.equal(await a.answer(6, q(51)), 'QU has no official price.', 'another topic');
  t += 61_000;
  reply = 'SKIP';
  assert.equal(await a.answer(7, q()), null, 'SKIP means silence');
  assert.equal(a.state.users[7].at.length, 0, 'a skip does not use the user\'s hourly answers');
  assert.equal(a.state.answers, 3, 'but it counts against the daily cap');
  const normal = await a.answer(8, { question: 'q', repliedTo: null, where: 'group' });
  assert.equal(normal, ERROR_TEXT, 'skip is only honoured for auto-answers and recent reads; an empty reply is an error notice');
  const off = assistant({ client, log: quiet, now: () => t, auto: false });
  assert.equal(await off.answer(5, q(60)), null);
  assert.equal(off.auto, false);
  const failing = assistant({ client: { messages: { create: async () => { throw new Error('down'); } } }, log: quiet });
  assert.equal(await failing.answer(5, q()), null, 'no error notice for an auto-answer');
  const limited = assistant({ client, log: quiet, now: () => (t += 61_000) });
  reply = 'ok';
  for (let i = 0; i < PER_USER_HOUR; i++) await limited.answer(9, q(70 + i));
  assert.equal(await limited.answer(9, q(80)), null, 'no limit notice for an auto-answer');
});

test('the gatekeeper auto-answers members but never admins, and never twice', async () => {
  const calls = [];
  const call = async (method, params) => { calls.push({ method, params }); return method === 'getChatMember' ? { status: params.user_id === 1 ? 'administrator' : 'member' } : true; };
  const helper = assistant({ client: fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J('Mine with the app.') }], usage })), log: quiet });
  const g = gatekeeper({ call, chatId: CHAT, log: quiet, assistant: helper, me: ME });
  await g.handle({ update_id: 1, message: group({ text: 'how do I mine QU?' }) });
  const sent = calls.filter((c) => c.method === 'sendMessage');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].params.reply_parameters.message_id, 7);
  assert.equal(sent[0].params.message_thread_id, 50);
  await g.handle({ update_id: 2, message: group({ message_id: 8, message_thread_id: 52, from: { id: 1 }, text: 'how do I mine QU?' }) });
  assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 1, 'an admin gets no auto-answer');
  await g.handle({ update_id: 3, message: mention('@quinviumbot how do I mine QU?', { message_id: 9, message_thread_id: 53 }) });
  assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 2, 'a mention: exactly one answer');
});

test('help topic: every member message is answered, whatever its wording; never to admins', async () => {
  const { autoTrigger, HELP_TOPIC } = await import('../src/assistant.js');
  const { LINK_KEYS } = await import('../src/gatekeeper.js');
  assert.ok(LINK_KEYS.includes(HELP_TOPIC), 'an admin links it with /topic help');
  const ctx = { me: ME, community: CHAT, topics: { announcements: 11, mining: 33, rules: 2, help: 60 } };
  const inHelp = (text, o = {}) => group({ text, message_thread_id: 60, ...o });
  for (const text of ['my wallet shows 0 after sync', 'hello everyone', 'nefunguje mi to', 'thanks!', 'how do I mine?']) {
    const q = autoTrigger(inHelp(text), ctx);
    assert.equal(q?.where, 'help', text);
    assert.equal(q.topic, 60);
  }
  assert.equal(autoTrigger(group({ text: 'my wallet shows 0 after sync' }), ctx), null, 'other topics keep the QU question rule');
  assert.equal(autoTrigger(inHelp('/start'), ctx), null, 'commands');
  assert.equal(autoTrigger(inHelp('hi', { from: { id: 6, is_bot: true } }), ctx), null, 'bots');
  assert.equal(autoTrigger(inHelp('@quinviumbot hi', { entities: [{ type: 'mention', offset: 0, length: 12 }] }), ctx), null, 'a mention takes the normal path');
  assert.deepEqual(autoTrigger(inHelp('same here', { reply_to_message: { from: { id: 77 }, text: 'sync stuck' } }), ctx).repliedTo, 'sync stuck');

  let t = Date.UTC(2026, 10, 30, 12);
  let helpReply = 'Hi!';
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J(helpReply) }], usage }));
  const a = assistant({ client, log: quiet, now: () => t, auto: false });
  const q = { question: 'hello', repliedTo: null, where: 'help', topic: 60 };
  assert.equal(await a.answer(5, q), 'Hi!', 'help is not an auto-answer: no cooldown, on with ASSISTANT_AUTO=off');
  assert.equal(await a.answer(6, q), 'Hi!', 'a second member in the same minute is answered too');
  helpReply = 'SKIP';
  assert.equal(await a.answer(7, q), HELP_ERROR_TEXT, 'help never stays silent on skip');
  helpReply = 'Hi!';
  assert.match(client.calls[0].messages[0].content, /^Mode: help\n/);
  assert.match(client.calls[0].system[0].text, /Mode: help/);
  for (let i = 0; i < HELP_PER_USER_HOUR - 1; i++) assert.equal(await a.answer(5, q), 'Hi!', 'help allows a real conversation');
  assert.equal(await a.answer(5, q), null, 'over the help guard the bot stays silent, never a limit notice');
  for (const text of [HELP_ERROR_TEXT, HELP_REFUSAL_TEXT]) assert.doesNotMatch(text, /HELP & SUPPORT/);
  assert.match(systemPrompt(), /never tell them to write or ask there/);

  const calls = [];
  const call = async (method, params) => { calls.push({ method, params }); return method === 'getChatMember' ? { status: params.user_id === 1 ? 'administrator' : 'member' } : true; };
  const helper = assistant({ client: fakeClient(), log: quiet, auto: false });
  const g = gatekeeper({ call, chatId: CHAT, log: quiet, assistant: helper, me: ME });
  await g.handle({ update_id: 1, message: { ...group({ text: '/topic help', message_thread_id: 60, from: { id: 1 } }) } });
  const before = calls.filter((c) => c.method === 'sendMessage').length;
  await g.handle({ update_id: 2, message: inHelp('my wallet shows 0 after sync', { message_id: 9 }) });
  const sent = calls.filter((c) => c.method === 'sendMessage');
  assert.equal(sent.length, before + 1, 'a member in the help topic is answered even with ASSISTANT_AUTO=off');
  assert.equal(sent.at(-1).params.message_thread_id, 60);
  assert.equal(sent.at(-1).params.reply_parameters.message_id, 9);
  await g.handle({ update_id: 3, message: inHelp('I will look at it', { message_id: 10, from: { id: 1 } }) });
  assert.equal(calls.filter((c) => c.method === 'sendMessage').length, before + 1, 'admins are not answered');
});

test('a bare mention reads the topic\'s recent messages and answers what is open', async () => {
  const { EMPTY_TEXT, NOTHING_TEXT, RECENT_MAX, RECENT_MS, formatRecent } = await import('../src/assistant.js');
  let t = Date.UTC(2026, 10, 30, 11);
  let reply = 'Nikolai: start the miner in the app.';
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J(reply) }], usage }));
  const calls = [];
  let sentId = 500;
  const call = async (method, params) => { calls.push({ method, params }); return method === 'getChatMember' ? { status: params.user_id === 1 ? 'administrator' : 'member' } : { message_id: sentId++ }; };
  const helper = assistant({ client, log: quiet, now: () => t, auto: false });
  const g = gatekeeper({ call, chatId: CHAT, log: quiet, assistant: helper, me: ME, now: () => t });
  const sends = () => calls.filter((c) => c.method === 'sendMessage');
  const bare = (o = {}) => mention('@quinviumbot', { from: { id: 1, first_name: 'Admin' }, ...o });

  await g.handle({ update_id: 1, message: bare({ message_id: 20 }) });
  assert.equal(sends().at(-1).params.text, EMPTY_TEXT, 'nothing seen in this topic yet');
  assert.equal(client.calls.length, 0, 'and no request');

  await g.handle({ update_id: 2, message: group({ message_id: 21, from: { id: 5, first_name: 'Nikolai' }, text: 'Как начать майнить на своей ноде?' }) });
  await g.handle({ update_id: 3, message: group({ message_id: 22, from: { id: 6, first_name: 'Eva', username: 'eva' }, text: 'same question', reply_to_message: { message_id: 21, from: { id: 5, first_name: 'Nikolai' }, text: 'x' } }) });
  await g.handle({ update_id: 4, message: group({ message_id: 23, message_thread_id: 51, from: { id: 7, first_name: 'Other' }, text: 'another topic' }) });
  t += 60_000;
  await g.handle({ update_id: 5, message: bare({ message_id: 24 }) });
  const content = client.calls[0].messages[0].content;
  assert.match(content, /^Mode: recent\n/);
  assert.match(content, /<recent_messages>\n\[11:00\] Nikolai: Как начать майнить на своей ноде\?\n\[11:00\] Eva \(reply to Nikolai\): same question\n<\/recent_messages>/);
  assert.doesNotMatch(content, /another topic|@quinviumbot/, 'only this topic, without the mention itself');
  assert.match(client.calls[0].system[0].text, /Mode: recent/);
  assert.equal(sends().at(-1).params.text, 'Nikolai: start the miner in the app.');
  assert.equal(sends().at(-1).params.reply_parameters.message_id, 24);

  reply = 'SKIP';
  await g.handle({ update_id: 6, message: bare({ message_id: 25 }) });
  assert.match(client.calls[1].messages[0].content, /\[11:01\] you \(reply to Admin\): Nikolai: start the miner/, 'its own answer is in the list');
  assert.equal(sends().at(-1).params.text, NOTHING_TEXT, 'SKIP: a short note, the admin asked');

  t += RECENT_MS;
  await g.handle({ update_id: 7, message: bare({ message_id: 26 }) });
  assert.equal(sends().at(-1).params.text, EMPTY_TEXT, 'old messages are forgotten');

  const many = Array.from({ length: RECENT_MAX + 5 }, (_, i) => ({ name: 'A', text: `m${i}`, at: t }));
  assert.equal(formatRecent(many.slice(-RECENT_MAX)).split('\n').length, RECENT_MAX);
  assert.match(formatRecent([{ name: 'A', text: 'x'.repeat(900), at: t }]), /x{500} …$/, 'long messages are cut');
});

test('only the "reply" field is posted: reasoning or a broken reply never reaches the group', async () => {
  assert.deepEqual(parseReply('{"skip":false,"reply":" Понял, спасибо! "}'), { skip: false, reply: 'Понял, спасибо!' });
  assert.equal(parseReply('Mode: help, and the message says only ... I should reply in Russian.\n\nПонял, спасибо!'), null);
  assert.equal(parseReply('{"answer":"x"}'), null);
  assert.equal(parseReply(''), null);
  const leak = 'Mode: help, and the message is not a question, so I should reply with one short line.\n\nПонял!';
  const logs = [];
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: leak }], usage }));
  const a = assistant({ client, log: (l) => logs.push(l) });
  assert.equal(await a.answer(5, { question: 'проверю и отпишусь', repliedTo: null, where: 'help', topic: 60 }), HELP_ERROR_TEXT);
  assert.equal(await a.answer(6, { question: 'how do I mine QU?', repliedTo: null, where: 'auto', topic: 61 }), null, 'auto: silence');
  assert.equal(await a.answer(7, { question: 'q', repliedTo: null, where: 'group' }), ERROR_TEXT);
  assert.ok(logs.some((l) => /unreadable reply for user 5/.test(l)));
  assert.ok(!logs.some((l) => /Понял|Mode: help/.test(l)), 'the text is never logged');
});

test('a reply that talks about the member instead of to them is never posted (seen 2026-12-03)', async () => {
  const { looksLikeBrief } = await import('../src/assistant.js');
  const leaked = 'Hi! The user is pasting a Windows setup line in Russian and says there is no place to type the command. Answer in Russian. Explanation: open a terminal. Reply briefly.';
  assert.ok(looksLikeBrief(leaked));
  for (const ok of ['Откройте терминал: Win+R, введите powershell и нажмите Enter.', 'The user name is your address, then a dot and a device name.',
    'Mine with the app. Reply here if it does not start.', 'Chain ID 52401.']) assert.equal(looksLikeBrief(ok), false, ok);

  const fixed = 'Откройте терминал: Win+R, powershell, Enter.';
  let replies = [leaked, fixed];
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J(replies.shift()) }], usage }));
  const a = assistant({ client, log: quiet, auto: false });
  const q = { question: 'нету командной строки', repliedTo: null, where: 'help', topic: 60 };
  assert.equal(await a.answer(5, q), fixed, 'asked once more, the real answer is posted');
  assert.equal(client.calls.length, 2);
  assert.equal(client.calls[1].messages.length, 3, 'the second request shows the model its note and asks for the reply itself');
  replies = [leaked, leaked];
  assert.equal(await a.answer(5, q), HELP_ERROR_TEXT, 'a second note is not posted either');
  assert.match(systemPrompt(), /Never write a summary of their message/);
});

test('help topic: the member\'s earlier messages and the answers to them go with the request', async () => {
  const { HELP_HISTORY } = await import('../src/assistant.js');
  const t = Date.UTC(2026, 11, 3, 6, 20);
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J('Ответ.') }], usage }));
  const calls = [];
  let sentId = 900;
  const call = async (method, params) => { calls.push({ method, params }); return method === 'getChatMember' ? { status: params.user_id === 1 ? 'administrator' : 'member' } : { message_id: sentId++ }; };
  const helper = assistant({ client, log: quiet, now: () => t, auto: false });
  const g = gatekeeper({ call, chatId: CHAT, log: quiet, assistant: helper, me: ME, now: () => t });
  await g.handle({ update_id: 1, message: group({ text: '/topic help', message_thread_id: 60, from: { id: 1 } }) });
  const inHelp = (id, from, text) => group({ message_id: id, message_thread_id: 60, from, text });
  const zer = { id: 5, first_name: 'zer1k' };
  await g.handle({ update_id: 2, message: inHelp(30, zer, 'куда вводить команду quinvium pool claim?') });
  await g.handle({ update_id: 3, message: inHelp(31, { id: 6, first_name: 'Eva' }, 'my node is stuck') });
  await g.handle({ update_id: 4, message: inHelp(32, zer, 'на ру ответте') });
  const content = client.calls.at(-1).messages[0].content;
  assert.match(content, /<earlier_messages>\n\[06:20\] zer1k: куда вводить команду quinvium pool claim\?\n\[06:20\] you \(reply to zer1k\): Ответ\.\n<\/earlier_messages>\n\n<question>\nна ру ответте\n<\/question>/);
  assert.doesNotMatch(content, /my node is stuck/, 'other members\' conversations stay out');
  assert.doesNotMatch(client.calls[0].messages[0].content, /earlier_messages/, 'a first message has no history');
  assert.match(client.calls.at(-1).system[0].text, /<earlier_messages>/);
  assert.ok(HELP_HISTORY >= 4);
});

test('the system prompt carries the FAQ first and then the project documentation', () => {
  const p = systemPrompt();
  const faqAt = p.indexOf('## Troubleshooting');
  const docsAt = p.indexOf('<doc path="README.md">');
  assert.ok(faqAt > 0 && docsAt > faqAt, 'quick facts before the documentation, which they override');
  for (const d of DOCS) assert.ok(p.includes(`<doc path="${d}">`), `${d} is in the prompt`);
  assert.match(p, /the facts above win/);
  assert.match(p, /P2PExchange/, 'the 2.17.0 features are known');
  assert.match(p, /Network tab/);
  assert.ok(p.length < 320_000, `prompt of ${p.length} characters stays well under 100K tokens (the price tier in PRICE)`);
});

test('the Worker bundles exactly the documents the assistant reads', () => {
  const worker = readFileSync(new URL('../src/worker.js', import.meta.url), 'utf8');
  const block = worker.slice(worker.indexOf('BUNDLED_DOCS = {'), worker.indexOf('};', worker.indexOf('BUNDLED_DOCS = {')));
  const keys = [...block.matchAll(/'([^']+\.md)':/g)].map((m) => m[1]);
  assert.deepEqual(keys, DOCS);
  for (const d of DOCS) assert.match(worker, new RegExp(`from '\\.\\./\\.\\./\\.\\./${d.replace('.', '\\.')}'`), `${d} is imported`);
});

test('only the newest releases of the changelog go into the prompt, without an empty Unreleased', () => {
  const log = '# Changelog\n\n## Unreleased\n\n## 3.0.0\n- c\n\n## 2.0.0\n- b\n\n## 1.0.0\n- a\n';
  assert.equal(recentChangelog(log, 2), '## 3.0.0\n- c\n\n## 2.0.0\n- b');
  assert.match(docsText((p) => (p === 'CHANGELOG.md' ? log : '')), /## 3\.0\.0[\s\S]*## 1\.0\.0/);
  assert.equal(docsText(() => { throw new Error('missing'); }), '', 'a copy without docs still starts');
});

test('the rules steer ordinary app users away from source paths and tools they do not use', () => {
  const p = systemPrompt();
  assert.match(p, /never suggest running code from the source repository/);
  assert.match(p, /do not bring up MetaMask/);
  assert.match(p, /Win\+R/);
  assert.match(p, /app's own node being behind/);
});


// An admin who posts anonymously writes as the group: Telegram sends the message from the bot @GroupAnonymousBot.
const ANON = { id: 1087968824, is_bot: true, first_name: 'Group', username: 'GroupAnonymousBot' };
const asAnon = (o = {}) => ({ from: ANON, sender_chat: { id: Number(CHAT), type: 'supergroup', title: 'Quinvium Community' }, author_signature: 'miner', ...o });
const ACE = { message_id: 40, from: { id: 5, first_name: 'ace' }, text: '矿机连上矿池，但是没有哈希率是什么原因?' };

test('anonymous admins can call the bot; other bots and channels still cannot (seen 2026-12-09)', async () => {
  const { anonymousAdmin, autoTrigger } = await import('../src/assistant.js');
  const ctx = { me: ME, community: CHAT, topics: { announcements: 11, mining: 33, rules: 2 } };
  assert.equal(anonymousAdmin(group(asAnon()), CHAT), true);
  assert.equal(anonymousAdmin(group({ sender_chat: { id: -100777, type: 'channel' } }), CHAT), false, 'a member writing as their channel');
  assert.deepEqual(trigger(mention(undefined, asAnon()), ctx), { question: 'what is the chain id?', repliedTo: null, where: 'group', admin: true });
  assert.equal(trigger(mention(undefined, { from: { id: 136817688, is_bot: true }, sender_chat: { id: -100777, type: 'channel' } }), ctx), null, 'a channel is not an admin');
  assert.equal(trigger(mention(undefined, { from: { id: 6, is_bot: true } }), ctx), null, 'other bots');
  assert.equal(autoTrigger(group({ text: 'how do I mine QU?', ...asAnon() }), ctx), null, 'still no auto-answers for admins');
  assert.deepEqual(trigger(mention('Kobold Pool @quinviumbot', asAnon({ reply_to_message: ACE })), ctx),
    { question: 'Kobold Pool', repliedTo: ACE.text, where: 'group', memberMsg: 40, admin: true }, 'a note under a member\'s message');
  assert.deepEqual(trigger(mention('@quinviumbot', { reply_to_message: ACE }), ctx), { question: ACE.text, repliedTo: null, where: 'group', memberMsg: 40 });
  assert.equal(trigger(mention('and testnet? @quinviumbot', { reply_to_message: { message_id: 41, from: { id: ME.id }, text: 'Chain ID 52401.' } }), ctx).memberMsg, undefined, 'a reply to the bot is not a handover');
  assert.ok(autoTrigger(group({ text: 'QU币怎么挖？' }), ctx), 'a full-width question mark is a question too');
});

test('a handover: an admin\'s note under a member\'s question gets the answer under that question, for that member', async () => {
  const t = Date.UTC(2026, 11, 9, 18, 50);
  const client = fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: J('请检查矿池难度。') }], usage }));
  const calls = [];
  let sentId = 700;
  const call = async (method, params) => { calls.push({ method, params }); return method === 'getChatMember' ? { status: params.user_id === 1 ? 'administrator' : 'member' } : { message_id: sentId++ }; };
  const helper = assistant({ client, log: quiet, now: () => t });
  const g = gatekeeper({ call, chatId: CHAT, log: quiet, assistant: helper, me: ME, now: () => t });
  const sends = () => calls.filter((c) => c.method === 'sendMessage');

  await g.handle({ update_id: 1, message: mention('Kobold Pool @quinviumbot', asAnon({ message_id: 41, reply_to_message: ACE })) });
  assert.equal(sends().length, 1, 'an anonymous admin is answered');
  assert.equal(sends()[0].params.reply_parameters.message_id, 40, 'under the member\'s question, so they see it');
  assert.equal(sends()[0].params.message_thread_id, 50);
  const content = client.calls[0].messages[0].content;
  assert.match(content, /^Mode: handover\n/);
  assert.match(content, /<replied_to>\n矿机连上矿池/);
  assert.match(content, /<question>\nKobold Pool\n<\/question>/);
  assert.match(client.calls[0].system[0].text, /Mode: handover/);
  assert.equal(calls.filter((c) => c.method === 'getChatMember').length, 0, 'an anonymous admin needs no lookup');

  await g.handle({ update_id: 2, message: mention('this one too @quinviumbot', { message_id: 42, from: { id: 1, first_name: 'Admin' }, reply_to_message: { ...ACE, message_id: 43 } }) });
  assert.equal(sends().at(-1).params.reply_parameters.message_id, 43, 'a named admin hands over the same way');
  assert.match(client.calls[1].messages[0].content, /^Mode: handover\n/);

  await g.handle({ update_id: 3, message: mention('same for me on Windows? @quinviumbot', { message_id: 44, from: { id: 6, first_name: 'Eva' }, reply_to_message: { ...ACE, message_id: 45 } }) });
  assert.equal(sends().at(-1).params.reply_parameters.message_id, 44, 'a member\'s own words stay their question');
  assert.doesNotMatch(client.calls[2].messages[0].content, /Mode: handover/);

  await g.handle({ update_id: 4, message: mention('@quinviumbot', { message_id: 46, from: { id: 6, first_name: 'Eva' }, reply_to_message: { ...ACE, message_id: 47 } }) });
  assert.equal(sends().at(-1).params.reply_parameters.message_id, 47, 'a bare mention answers under the message it hands over');
  assert.match(client.calls[3].messages[0].content, /<question>\n矿机连上矿池/);
});

test('an edit that adds the mention is answered once, within an hour; a repeated update is never answered twice', async () => {
  const t = Date.UTC(2026, 11, 9, 18, 50);
  const stateFile = join(dir, 'gatekeeper-edits.json');
  const client = fakeClient();
  const calls = [];
  const call = async (method, params) => { calls.push({ method, params }); return method === 'getChatMember' ? { status: 'member' } : { message_id: 800 + calls.length }; };
  const make = () => gatekeeper({ call, chatId: CHAT, stateFile, log: quiet, assistant: assistant({ client, log: quiet, now: () => t }), me: ME, now: () => t });
  const g = make();
  const sends = () => calls.filter((c) => c.method === 'sendMessage').length;
  const sec = Math.floor(t / 1000);

  await g.handle({ update_id: 1, message: group({ message_id: 60, text: 'Kobold Pool', date: sec }) });
  assert.equal(sends(), 0, 'no mention yet');
  await g.handle({ update_id: 2, edited_message: mention('Kobold Pool @quinviumbot', { message_id: 60, date: sec, edit_date: sec + 30 }) });
  assert.equal(sends(), 1, 'the edit that adds the mention is answered');
  await g.handle({ update_id: 3, edited_message: mention('Kobold Pool @quinviumbot!', { message_id: 60, date: sec, edit_date: sec + 60 }) });
  assert.equal(sends(), 1, 'a second edit is not');
  await g.handle({ update_id: 4, edited_message: mention('late @quinviumbot', { message_id: 61, date: sec - 7200, edit_date: sec }) });
  assert.equal(sends(), 1, 'an old message edited later is not');
  await g.handle({ update_id: 5, edited_message: group({ message_id: 62, text: 'how do I mine QU?', date: sec, edit_date: sec + 5 }) });
  assert.equal(sends(), 1, 'an edit never gets an auto-answer');

  await g.handle({ update_id: 6, message: mention(undefined, { message_id: 63 }) });
  assert.equal(sends(), 2);
  const again = make();
  await again.handle({ update_id: 6, message: mention(undefined, { message_id: 63 }) });
  assert.equal(sends(), 2, 'the same update again, after a restart: no second answer');
  assert.deepEqual(JSON.parse(readFileSync(stateFile, 'utf8')).answered, [60, 63]);
});

test('admins get the help topic\'s hourly guard, as anonymous admins share one sender', async () => {
  const client = fakeClient();
  const a = assistant({ client, log: quiet, now: () => Date.UTC(2026, 11, 9, 19) });
  for (let i = 0; i < HELP_PER_USER_HOUR; i++) assert.equal(await a.answer(ANON.id, { question: 'q', repliedTo: null, where: 'group', admin: true }), 'Chain ID 52401.');
  assert.equal(await a.answer(ANON.id, { question: 'q', repliedTo: null, where: 'group', admin: true }), null);
  assert.ok(HELP_PER_USER_HOUR > PER_USER_HOUR);
});

test('mining diagnostics are aggregate, time-limited and distinguish work from block count', () => {
  const x = { ...snap, headTime: 1000, majority: { address: 'hidden', share: 0.515, blocks: 98, of: 200 } };
  const msg = networkFacts(x, 1010000);
  assert.match(msg, /51\.5% of work, 98\/200 blocks/);
  assert.doesNotMatch(msg, /hidden/);
  assert.doesNotMatch(networkFacts(x, 1700000), /51\.5|12,345/);
  assert.doesNotMatch(networkFacts({ ...x, majority: { ...x.majority, share: Infinity } }, 1010000), /largest reward/);
});

test('obvious secrets in an earlier message, reply or question stay out of the model request', async () => {
  const client = fakeClient();
  const a = assistant({ client, log: quiet });
  for (const field of ['question', 'repliedTo', 'earlier']) {
    await a.answer(7, { question: 'help', [field]: 'recovery phrase: example', where: 'help' });
  }
  assert.equal(client.calls.length, 0);
  await a.answer(7, { question: 'How does the recovery phrase work?', where: 'help' });
  assert.equal(client.calls.length, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gatekeeper, moderationFromEnv } from '../src/gatekeeper.js';
import { MUTE_AFTER, NOTICE_TTL_MS, allowedLink, linksIn, offence, parseAllowed } from '../src/moderation.js';

const CHAT = '-1005888614238';
const ADMIN = 1;
const USER = 777;
const opts = { community: CHAT, bot: 'quinviumbot' };
const quiet = () => {};

function mockApi(replies = {}) {
  const calls = [];
  let next = 1000;
  const call = async (method, params = {}) => {
    calls.push({ method, params });
    const r = replies[method];
    if (typeof r === 'function') return r(params);
    if (r !== undefined) return r;
    if (method === 'getChatAdministrators') return [{ user: { id: ADMIN }, status: 'creator' }];
    if (method === 'sendMessage') return { message_id: next++ };
    return true;
  };
  return { call, calls, of: (m) => calls.filter((c) => c.method === m) };
}

/** A group message with one clickable link (Telegram marks it as a url entity). */
function linkMsg(link, { from = USER, id = 50, thread = 7, extra = {} } = {}) {
  const text = `look ${link} now`;
  return {
    message_id: id, chat: { id: Number(CHAT), type: 'supergroup' }, from: { id: from, first_name: 'Eve', username: 'eve' },
    is_topic_message: true, message_thread_id: thread, text, entities: [{ type: 'url', offset: 5, length: link.length }], ...extra,
  };
}

test('official links are fine, other sites and chats are not', () => {
  for (const ok of ['https://quinvium.com', 'quinvium.com/download', 'https://explorer.quinvium.com/block/5', 'pool.quinvium.com',
    'https://github.com/Lakylife/quinvium/releases', 'https://GITHUB.com/lakylife/Quinvium', 'https://x.com/Quinvium/status/1',
    't.me/Quinvium', 'https://t.me/quinvium/12', 'https://t.me/quinviumbot', `https://t.me/c/5888614238/99`, 'tg://user?id=5', 'mailto:a@b.c']) {
    assert.equal(allowedLink(ok, opts), true, ok);
  }
  for (const bad of ['https://example.com', 'quinvium.com.evil.io', 'https://fakequinvium.com', 'https://github.com/Lakylife/quinvium-scam',
    'https://github.com/someone/coin', 'https://t.me/+AbCdEf', 'https://t.me/joinchat/xyz', 'https://t.me/pumpgroup', 'https://t.me/c/123/4',
    'https://bit.ly/abc', 'tg://resolve?domain=spam', 'https://x.com/otherproject', 'javascript:alert(1)']) {
    assert.equal(allowedLink(bad, opts), false, bad);
  }
  assert.equal(allowedLink('https://docs.example.org/x', { ...opts, extra: parseAllowed('https://www.Example.org/, github.com/friend') }), true);
  assert.equal(allowedLink('https://github.com/friend/repo', { ...opts, extra: parseAllowed('github.com/friend') }), true);
});

test('links are found in text, captions, hidden links and bot buttons', () => {
  const msg = {
    caption: 'see https://a.io', caption_entities: [{ type: 'url', offset: 4, length: 12 }],
    text: 'click here', entities: [{ type: 'text_link', offset: 0, length: 5, url: 'https://b.io' }, { type: 'mention', offset: 6, length: 4 }],
    reply_markup: { inline_keyboard: [[{ text: 'Buy', url: 'https://c.io' }, { text: 'x', callback_data: 'y' }]] },
  };
  assert.deepEqual(linksIn(msg), ['https://b.io', 'https://a.io', 'https://c.io']);
  assert.equal(offence({ text: 'hello', forward_origin: { type: 'channel', chat: { id: -100999, username: 'pumps' } } }, opts), 'forward');
  assert.equal(offence({ text: 'hello', forward_origin: { type: 'channel', chat: { id: -100111, username: 'Quinvium' } } }, opts), null);
  assert.equal(offence({ text: 'hello', forward_origin: { type: 'user', sender_user: { id: 3 } } }, opts), null);
  assert.equal(offence({ text: 'no links at all, just quinvium talk' }, opts), null);
});

test('a member\'s foreign link is deleted with a short notice that disappears after a minute', async () => {
  let t = 1_000_000;
  const api = mockApi();
  const g = gatekeeper({ call: api.call, chatId: CHAT, log: quiet, now: () => t });
  await g.handle({ update_id: 1, message: linkMsg('https://scam.example/airdrop') });
  assert.deepEqual(api.of('deleteMessage').map((c) => c.params), [{ chat_id: CHAT, message_id: 50 }]);
  const [notice] = api.of('sendMessage');
  assert.equal(notice.params.message_thread_id, 7, 'the notice goes to the same topic');
  assert.match(notice.params.text, /^@eve, your message was removed: links to other sites/);
  assert.equal(notice.params.parse_mode, 'HTML');
  t += NOTICE_TTL_MS - 1;
  await g.flushWelcome();
  assert.equal(api.of('deleteMessage').length, 1);
  t += 1;
  await g.flushWelcome();
  assert.deepEqual(api.of('deleteMessage')[1].params, { chat_id: CHAT, message_id: 1000 });
});

test('admins, the group itself, the official channel and official links are never touched', async () => {
  const api = mockApi();
  const g = gatekeeper({ call: api.call, chatId: CHAT, log: quiet });
  await g.handle({ update_id: 1, message: linkMsg('https://example.com', { from: ADMIN }) });
  await g.handle({ update_id: 2, message: linkMsg('https://example.com', { extra: { sender_chat: { id: Number(CHAT), type: 'supergroup' } } }) });
  await g.handle({ update_id: 3, message: linkMsg('https://example.com', { extra: { sender_chat: { id: -1001, type: 'channel', username: 'Quinvium' }, is_automatic_forward: true } }) });
  await g.handle({ update_id: 4, message: linkMsg('https://github.com/Lakylife/quinvium/issues/1') });
  assert.equal(api.of('deleteMessage').length, 0);
});

test('when the admin list cannot be read nothing is deleted', async () => {
  const api = mockApi({ getChatAdministrators: () => { throw new Error('down'); } });
  const g = gatekeeper({ call: api.call, chatId: CHAT, log: quiet });
  await g.handle({ update_id: 1, message: linkMsg('https://example.com') });
  assert.equal(api.of('deleteMessage').length, 0);
});

test('a link added by editing is removed too, and repeated removals mute the member for 24 hours', async () => {
  let t = 5_000_000;
  const stateFile = join(mkdtempSync(join(tmpdir(), 'mod-')), 'gatekeeper.json');
  const api = mockApi();
  const g = gatekeeper({ call: api.call, chatId: CHAT, stateFile, log: quiet, now: () => t });
  for (let i = 0; i < MUTE_AFTER; i++) {
    await g.handle({ update_id: i, edited_message: linkMsg('https://t.me/+invite', { id: 60 + i }) });
    t += 1000;
  }
  assert.equal(api.of('deleteMessage').length, MUTE_AFTER);
  assert.equal(api.of('sendMessage').length, 2, 'one notice per 10 minutes, plus the mute notice');
  const [mute] = api.of('restrictChatMember');
  assert.equal(mute.params.user_id, USER);
  assert.equal(mute.params.permissions.can_send_messages, false);
  assert.equal(mute.params.until_date, Math.floor((t - 1000 + 24 * 3600_000) / 1000));
  assert.match(api.of('sendMessage')[1].params.text, /muted for 24 hours/);
  assert.deepEqual(JSON.parse(readFileSync(stateFile, 'utf8')).strikes, {}, 'strikes start over after a mute');
});

test('a deleted message is not answered by the assistant', async () => {
  const api = mockApi();
  let asked = 0;
  const assistant = { auto: true, answer: async () => { asked++; return 'hi'; } };
  const g = gatekeeper({ call: api.call, chatId: CHAT, log: quiet, assistant, me: { id: 99, username: 'quinviumbot' } });
  const msg = linkMsg('https://example.com');
  msg.text = `@quinviumbot ${msg.text}`;
  msg.entities = [{ type: 'url', offset: 18, length: 'https://example.com'.length }];
  await g.handle({ update_id: 1, message: msg });
  assert.equal(api.of('deleteMessage').length, 1);
  assert.equal(asked, 0);
});

test('COMMUNITY_MODERATION=off turns it off and COMMUNITY_ALLOWED_LINKS adds sites', () => {
  assert.deepEqual(moderationFromEnv({}), { moderation: true, allowedLinks: [] });
  assert.deepEqual(moderationFromEnv({ COMMUNITY_MODERATION: 'off', COMMUNITY_ALLOWED_LINKS: 'https://a.org/, b.net/x' }), { moderation: false, allowedLinks: ['a.org', 'b.net/x'] });
});

test('a clear scam bans the member at once, a scam phrase alone is removed with a notice', async () => {
  const api = mockApi();
  const g = gatekeeper({ call: api.call, chatId: CHAT, log: quiet });
  const text = 'Free mint with OpenSea! MINT HERE';
  await g.handle({ update_id: 1, message: {
    message_id: 60, chat: { id: Number(CHAT), type: 'supergroup' }, from: { id: USER, first_name: 'Community-info' },
    text, entities: [{ type: 'text_link', offset: 24, length: 9, url: 'https://clicks0922.unaux.com/' }],
  } });
  assert.equal(api.of('deleteMessage').length, 1);
  assert.deepEqual(api.of('banChatMember')[0].params, { chat_id: CHAT, user_id: USER, revoke_messages: true });
  assert.equal(api.of('sendMessage').length, 0);

  await g.handle({ update_id: 2, message: { message_id: 61, chat: { id: Number(CHAT), type: 'supergroup' }, from: { id: 778, first_name: 'Sam' }, text: 'problems with your wallet? dm me' } });
  assert.equal(api.of('deleteMessage').length, 2);
  assert.equal(api.of('banChatMember').length, 1);
  assert.match(api.of('sendMessage')[0].params.text, /looks like a scam/);

  await g.handle({ update_id: 3, message: { message_id: 62, chat: { id: Number(CHAT), type: 'supergroup' }, from: { id: ADMIN, first_name: 'L' }, text: 'never DM me for support, I never DM first' } });
  assert.equal(api.of('deleteMessage').length, 2);   // admins are never moderated
});

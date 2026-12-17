import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, phrasesIn, scamCheck } from '../src/scam.js';
import { guardRound, linksOf } from '../src/discord-guard.js';

const OPENSEA = 'We are excited to announce a new, free Mint opportunity in partnership with OpenSea! [MINT HERE](https://clicks0922.unaux.com/)';

test('the OpenSea fake mint from 11 December 2026 is a clear scam', () => {
  const v = scamCheck({ text: OPENSEA, links: ['https://clicks0922.unaux.com/'] });
  assert.equal(v.verdict, 'ban');
});

test('phishing hosts, shorteners and raw IPs ban on their own', () => {
  for (const l of ['https://abc.rf.gd/x', 'http://bit.ly/3abc', 'https://qu-claim.netlify.app', 'http://185.1.2.3/login'])
    assert.equal(scamCheck({ text: `look ${l}`, links: [l] })?.verdict, 'ban', l);
});

test('asking for a seed phrase or a private key bans', () => {
  assert.equal(scamCheck({ text: 'To fix the sync please enter your 12 word seed phrase here' })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'send me your private key and I will check' })?.verdict, 'ban');
  // talking about seed phrases is fine
  assert.equal(scamCheck({ text: 'never share your seed phrase with anyone' }), null);
  assert.equal(scamCheck({ text: 'Where is my seed phrase stored in the app?' }), null);
});

test('a scam phrase alone deletes, with a foreign or hidden link bans', () => {
  assert.equal(scamCheck({ text: 'Having issues? DM me for support' })?.verdict, 'delete');
  assert.equal(scamCheck({ text: 'claim your airdrop at https://quinvium-drop.xyz', links: ['https://quinvium-drop.xyz'] })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'Free mint! [here](https://quinvium.com)' })?.verdict, 'ban');
});

test('buying wallets with a history bans (the Phantom wallet message from 17 December 2026)', () => {
  const msg = 'Hey guys am Looking to purchase a phantom wallet with 3+ months of  activity an transaction history.\n\n1. Dead tokens/previous token activity are a \nPlus Budget: 4–5 SOL depending on history.\nDM with the wallet adress for verification';
  assert.equal(scamCheck({ text: msg })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'Buying aged Discord accounts, paying in USDT' })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'selling old MetaMask wallets with 2 years of transactions' })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'DM with your wallet address' })?.verdict, 'delete');
  // 12 and 14 December 2026, same trick
  assert.equal(scamCheck({ text: 'Anyone with a wallet that have plenty transactions? i will pay him' })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'I’ll pay 3sol if the wallet has been use for a lot of transactions' })?.verdict, 'ban');
  // honest questions about wallets pass
  for (const t of ['Where can I buy QU? Which wallet should I use?', 'I want to buy QU into my wallet', 'How do I see my wallet history?',
    'my account shows old balance after buying QU on P2P',
    'I want to buy QU but my wallet history is empty', 'I paid the gas but my wallet shows no transactions',
    'my wallet history shows 5 QU from the pool', 'to buy QU into your wallet takes 2 months?'])
    assert.equal(scamCheck({ text: t }), null, t);
});

test('invitations to "100x calls" groups are deleted', () => {
  assert.equal(scamCheck({ text: 'I’m in a Telegram GC that drops legit 100x calls ngl, this dude really cooks LMK if you wanna get in!' })?.verdict, 'delete');
});

test('a scam phrase in the name bans, even with digits for letters', () => {
  assert.equal(scamCheck({ text: 'hello', name: '🟢AIRDR0P IS LIVE🟢' })?.verdict, 'ban');
  assert.equal(scamCheck({ text: 'hello', name: 'miner2024' }), null);
});

test('look-alike letters and invisible characters do not hide a phrase', () => {
  assert.equal(fold('frее mіnt'), 'free mint');   // Cyrillic е and і
  assert.deepEqual(phrasesIn('fr​ee mint now'), ['free mint', 'mint now']);
});

test('honest messages pass', () => {
  for (const t of ['gm', 'How do I add Quinvium to MetaMask?', 'Is there an airdrop planned?', 'my wallet does not sync, any idea?',
    'Kobold pool is at https://koboldpool.com/qu/', 'see https://explorer.quinvium.com/p2p', 'which mint address? no, I mean block 5'])
    assert.equal(scamCheck({ text: t, links: [...t.matchAll(/https?:\/\/\S+/g)].map((m) => m[0]) }), null, t);
});

test('a staff-like name with a link is deleted, without a link it is fine', () => {
  assert.equal(scamCheck({ text: 'latest news https://example.org', links: ['https://example.org'], name: 'Quinvium Support' })?.verdict, 'delete');
  assert.equal(scamCheck({ text: 'hello', name: '#📎|Community-info' }), null);
});

test('linksOf finds plain, masked and embedded links', () => {
  assert.deepEqual(linksOf({ content: 'a https://x.org b [c](https://y.org)', embeds: [{ url: 'https://z.org' }] }), ['https://x.org', 'https://y.org', 'https://z.org']);
});

function discordMock({ messages = [], staffRoles = [] } = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    const path = url.replace('https://discord.com/api/v10', '');
    calls.push({ method: init.method, path, body: init.body ? JSON.parse(init.body) : null });
    const json = (x) => ({ ok: true, status: 200, json: async () => x });
    if (init.method === 'GET' && path === '/guilds/G') return json({ owner_id: 'OWNER', roles: [{ id: 'MOD', permissions: String(1 << 13) }, { id: 'MINER', permissions: '0' }] });
    if (init.method === 'GET' && path === '/guilds/G/channels') return json([{ id: '10', type: 0, last_message_id: '200' }, { id: '11', type: 2, last_message_id: '300' }]);
    if (init.method === 'GET' && path.startsWith('/channels/10/messages')) return json(messages);
    if (init.method === 'GET' && path.startsWith('/guilds/G/members/')) return json({ roles: staffRoles });
    return { ok: true, status: 204, json: async () => null };
  };
  return { f, calls };
}

test('the guard bans the scammer and deletes the message, and leaves staff and honest members alone', async () => {
  const messages = [
    { id: '150', type: 0, content: OPENSEA, author: { id: 'EVE', username: 'eriko0359', global_name: '#📎|Community-info' }, embeds: [] },
    { id: '151', type: 0, content: 'gm all', author: { id: 'BOB', username: 'bob' }, embeds: [] },
    { id: '152', type: 0, content: 'DM me for support', author: { id: 'OWNER', username: 'lakylife' }, embeds: [] },
    { id: '153', type: 0, content: 'free mint here https://a.rf.gd', author: { id: 'BOT', bot: true }, embeds: [] },
  ];
  const { f, calls } = discordMock({ messages });
  const state = { last: { 10: '100' } };
  const done = await guardRound({ botToken: 't', guildId: 'G', state, fetch: f, log: () => {} });
  assert.deepEqual(done, { read: 4, deleted: 1, banned: 1, timedOut: 0 });
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === '/channels/10/messages/150'));
  assert.ok(calls.some((c) => c.method === 'PUT' && c.path === '/guilds/G/bans/EVE' && c.body.delete_message_seconds === 3600));
  assert.equal(state.last[10], '200');
  assert.equal(state.last[11], undefined);   // voice channel is not read
});

test('the guard times out a phrase-only message, but never a moderator', async () => {
  const messages = [{ id: '150', type: 0, content: 'open a ticket with me', author: { id: 'EVE', username: 'eve' }, embeds: [] }];
  let m = discordMock({ messages });
  let done = await guardRound({ botToken: 't', guildId: 'G', state: { last: { 10: '100' } }, fetch: m.f, log: () => {} });
  assert.equal(done.timedOut, 1);
  assert.ok(m.calls.some((c) => c.method === 'PATCH' && c.body?.communication_disabled_until));
  m = discordMock({ messages, staffRoles: ['MOD'] });
  done = await guardRound({ botToken: 't', guildId: 'G', state: { last: { 10: '100' } }, fetch: m.f, log: () => {} });
  assert.deepEqual(done, { read: 1, deleted: 0, banned: 0, timedOut: 0 });
});

test('the first round only remembers where the channels are', async () => {
  const { f, calls } = discordMock({ messages: [{ id: '150', type: 0, content: OPENSEA, author: { id: 'EVE' } }] });
  const state = {};
  await guardRound({ botToken: 't', guildId: 'G', state, fetch: f, log: () => {} });
  assert.equal(state.last[10], '200');
  assert.ok(!calls.some((c) => c.method === 'DELETE'));
});

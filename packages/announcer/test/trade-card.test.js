// The picture of a completed P2P trade: the SVG names the trade, the PNG is made in memory and both channels send it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tradeCardSvg, CARD_W, CARD_H } from '../src/trade-card.js';
import { pngRenderer } from '../src/trade-png.js';
import { telegram } from '../src/channels.js';
import { discord } from '../src/discord.js';

const HASH = '0x6ffaa4d935ac7ddfc4af677f271b057e8904b650087801fbcfd0c8b475cbcd67';
const trade = { id: 6, qu: (20n * 10n ** 18n).toString(), other: (2n * 10n ** 18n).toString(), symbol: 'USDT', decimals: 18, network: 'BNB Chain', hash: HASH, time: 1797712860 };
const font = (n) => readFileSync(new URL(`../assets/fonts/${n}.ttf`, import.meta.url));
const fonts = ['sora-latin-600-normal', 'ibm-plex-sans-latin-500-normal', 'ibm-plex-mono-latin-500-normal'].map(font);
const wasm = readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm'));

test('the card names the amounts, price, trade, time and transaction', () => {
  const svg = tradeCardSvg(trade);
  assert.match(svg, new RegExp(`width="${CARD_W}" height="${CARD_H}"`));
  for (const text of ['20 <tspan', '2 <tspan', '0.1 USDT / QU', '#6', '19 Dec 2026, 20:41 UTC', 'Paid on BNB Chain', 'Trade completed', 'tx 0x6ffaa4d935…b475cbcd67']) assert.ok(svg.includes(text), text);
});

test('text from the chain cannot break out of the picture', () => {
  const svg = tradeCardSvg({ ...trade, symbol: 'U<script>', network: '"&' });
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('U&lt;script&gt;') && svg.includes('&quot;&amp;'));
});

test('the PNG is made in memory with the bundled fonts', async () => {
  const png = await pngRenderer({ wasm, fonts })(trade);
  assert.equal(png.type, 'image/png');
  assert.equal(png.name, 'quinvium-p2p-trade-6.png');
  assert.deepEqual([...png.data.slice(1, 4)], [0x50, 0x4e, 0x47]);   // "PNG"
  assert.equal(new DataView(png.data.buffer, png.data.byteOffset).getUint32(16), CARD_W);
});

test('with a picture Telegram gets sendPhoto with the text as caption, Discord the file with the text', async () => {
  const image = { data: new Uint8Array([137, 80, 78, 71]), name: 'quinvium-p2p-trade-6.png', type: 'image/png' };
  const calls = [];
  const fake = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ ok: true }), { status: 200 }); };
  await telegram({ token: 'T', chat: '-100', fetch: fake }).send({ text: '🤝 <b>P2P trade completed</b>', thread: 338, image });
  assert.equal(calls[0].url, 'https://api.telegram.org/botT/sendPhoto');
  const form = calls[0].init.body;
  assert.equal(form.get('caption'), '🤝 <b>P2P trade completed</b>');
  assert.equal(form.get('parse_mode'), 'HTML');
  assert.equal(form.get('message_thread_id'), '338');
  assert.equal(form.get('photo').name, image.name);
  await discord({ webhooks: { p2p: 'https://discord.com/api/webhooks/1/x' }, fetch: fake, log: () => {} }).send('p2p', { text: '<b>P2P trade completed</b>', image });
  const d = calls[1].init.body;
  assert.deepEqual(JSON.parse(d.get('payload_json')), { content: '**P2P trade completed**', allowed_mentions: { parse: [] }, flags: 4 });
  assert.equal(d.get('files[0]').name, image.name);
});

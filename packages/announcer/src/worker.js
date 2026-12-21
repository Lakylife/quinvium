// The announcer, the community gatekeeper and the assistant as a Cloudflare Worker (free plan), with no server.
//   - Every minute a Cron Trigger runs one announcer round (the same tick() as on a server) and sends a waiting welcome.
//   - Telegram delivers the bot's updates to POST /telegram (a webhook with a secret token) instead of long polling.
//   - Discord delivers its slash commands (/ask, /stats, /links) to POST /discord, signed by the application (src/discord-bot.js).
//   - An admin's private /announce (text, or a picture with a caption) is posted to ANNOUNCEMENTS and Discord #announcements.
//   - Every minute the Discord scam guard reads the server's new messages and removes scams (src/discord-guard.js, src/scam.js).
//   - Everything runs in one Durable Object, one request at a time, so the state is never written by two rounds at once.
//     The state files of the server version (state.json, gatekeeper.json, assistant.json) live in its storage
//     (src/fs-shim.js); the in-memory caches (recent messages for the assistant, members) stay while the object is warm.
//   - The snapshot is read from QUINVIUM_RPC when it is set, otherwise from a healthy community node listed in nodes.json,
//     so the bot does not need any server of ours either.
// Setup and moving the state from a server: packages/announcer/README.md, "Running as a Cloudflare Worker".
import process from 'node:process';
import { DurableObject } from 'cloudflare:workers';
import faq from '../assistant/FAQ.md';
// The project documentation for the assistant's system prompt (DOCS in src/assistant.js; a test keeps the two lists equal).
import readme from '../../../README.md';
import guide from '../../../docs/GUIDE.md';
import whitepaper from '../../../docs/WHITEPAPER.md';
import pools from '../../../docs/POOLS.md';
import cli from '../../../docs/CLI.md';
import publicNode from '../../../docs/RUNNING-A-PUBLIC-NODE.md';
import securityModel from '../../../docs/SECURITY-MODEL.md';
import governance from '../../../docs/GOVERNANCE.md';
import bridge from '../../../docs/BRIDGE.md';
import chainIntegrity from '../../../docs/CHAIN-INTEGRITY.md';
import capacity from '../../../docs/CAPACITY.md';
import specification from '../../../docs/SPECIFICATION.md';
import testnetMiner from '../../../docs/TESTNET-MINER.md';
import security from '../../../SECURITY.md';
import changelog from '../../../CHANGELOG.md';
// The picture of a completed P2P trade: resvg's WebAssembly and the fonts it draws with (wrangler.toml bundles both).
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import soraFont from '../assets/fonts/sora-latin-600-normal.ttf';
import plexSansFont from '../assets/fonts/ibm-plex-sans-latin-500-normal.ttf';
import plexMonoFont from '../assets/fonts/ibm-plex-mono-latin-500-normal.ttf';
import { pngRenderer } from './trade-png.js';
import { useBundledDocs } from './assistant.js';
import { mount, preload } from './fs-shim.js';
import { guardRound } from './discord-guard.js';
import { discordPost, discordWebhooks } from './discord.js';
import { askText, commandsHash, editReply, interactionResponse, NO_ASSISTANT_TEXT, QUIET_TEXT, registerCommands, statsText, verifyDiscord } from './discord-bot.js';

const DISCORD_FILE_MAX = 10 * 1024 * 1024;   // largest file a Discord webhook takes

const NODE_LISTS = ['https://explorer.quinvium.com/nodes.json', 'https://quinvium.com/nodes.json'];
const CHAIN_ID = 52401;
const STATE_DIR = '/state';
const FILES = ['state/state.json', 'state/gatekeeper.json', 'state/assistant.json'];

const log = (...a) => console.log(...a);

export const BUNDLED_DOCS = {
  'README.md': readme, 'docs/GUIDE.md': guide, 'docs/WHITEPAPER.md': whitepaper, 'docs/POOLS.md': pools, 'docs/CLI.md': cli,
  'docs/RUNNING-A-PUBLIC-NODE.md': publicNode, 'docs/SECURITY-MODEL.md': securityModel, 'docs/GOVERNANCE.md': governance,
  'docs/BRIDGE.md': bridge, 'docs/CHAIN-INTEGRITY.md': chainIntegrity, 'docs/CAPACITY.md': capacity,
  'docs/SPECIFICATION.md': specification, 'docs/TESTNET-MINER.md': testnetMiner, 'SECURITY.md': security, 'CHANGELOG.md': changelog,
};
useBundledDocs(BUNDLED_DOCS);

/** Constant-time comparison of two short secrets. */
function same(a, b) {
  const x = new TextEncoder().encode(String(a ?? ''));
  const y = new TextEncoder().encode(String(b ?? ''));
  if (!x.length || x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

async function rpc(url, method, params = []) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

/** Community nodes from the published lists, in their order (nodes.mjs puts the highest head first). */
async function listedNodes() {
  const found = [];
  for (const src of NODE_LISTS) {
    try {
      const d = await (await fetch(src, { signal: AbortSignal.timeout(8000), cf: { cacheTtl: 300 } })).json();
      for (const u of d?.[String(CHAIN_ID)] ?? []) if (/^https:\/\/[a-z0-9.-]+$/.test(u) && !found.includes(u)) found.push(u);
    } catch { /* the other list */ }
  }
  return found;
}

export class Announcer extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get(FILES);
      mount([...stored].filter(([, v]) => typeof v === 'string'), (name, data) => { if (FILES.includes(name)) ctx.storage.put(name, data); });
      preload('assistant/FAQ.md', faq);
      // The modules read process.env when they are first imported, so the Worker's variables and secrets go there first.
      for (const [k, v] of Object.entries(env)) if (typeof v === 'string') process.env[k] = v;
      process.env.ANNOUNCER_STATE = `${STATE_DIR}/state.json`;
      this.main = await import('./main.js');
      this.main.useTradeImage(pngRenderer({ wasm: resvgWasm, fonts: [soraFont, plexSansFont, plexMonoFont] }));
      this.gate = await import('./gatekeeper.js');
    });
    this.node = null;        // the community node the snapshot was last read from
    this.list = null;        // community nodes from nodes.json, read again every 5 minutes
    this.keeper = undefined;  // the gatekeeper, built on first use
    this.helper = undefined;  // the assistant, built on first use and shared by Telegram and Discord (one assistant.json)
  }

  /**
   * The node to read the snapshot from: the configured one, or the community node with the highest block on mainnet.
   * A node that is behind would make the bot announce a stall that is not there, so every round compares them again.
   */
  async pickNode() {
    if (this.env.QUINVIUM_RPC) return this.env.QUINVIUM_RPC;
    if (!this.list || Date.now() - this.list.at > 5 * 60_000) this.list = { at: Date.now(), nodes: await listedNodes() };
    const heads = await Promise.all(this.list.nodes.slice(0, 8).map(async (url) => {
      try {
        const [id, head] = await Promise.all([rpc(url, 'eth_chainId'), rpc(url, 'eth_blockNumber')]);
        return Number(id) === CHAIN_ID ? { url, head: Number(head) } : null;
      } catch { return null; }
    }));
    const best = heads.filter(Boolean).sort((a, b) => b.head - a.head)[0];
    this.node = best?.url ?? null;
    return this.node;
  }

  async assistantFor() {
    if (this.helper === undefined) this.helper = await this.main.assistantFromEnv().catch((e) => { log('assistant: could not start:', e.message); return null; });
    return this.helper;
  }

  async keeperFor() {
    if (this.keeper !== undefined) return this.keeper;
    const env = process.env;
    if (!env.COMMUNITY_CHAT_ID?.trim() || !env.TELEGRAM_BOT_TOKEN) { this.keeper = null; return null; }
    const call = this.gate.botApi({ token: env.TELEGRAM_BOT_TOKEN });
    const assistant = await this.assistantFor();
    const me = assistant ? await call('getMe').catch(() => null) : null;
    // An admin's /announce goes to Discord #announcements too, with its picture downloaded from Telegram.
    const hook = discordWebhooks(env).announcements;
    const mirror = hook ? async ({ text, image }) => {
      let file = null;
      // A Discord webhook takes files up to 10 MiB, and the bot may download at most 20 MB from Telegram: a bigger
      // video goes to Discord as text only, and the admin is told why.
      if (image && image.size != null && image.size > DISCORD_FILE_MAX) {
        await discordPost(hook, { text });
        return `text only, the ${image.kind} has ${(image.size / 1048576).toFixed(1)} MB and Discord takes at most 10 MB`;
      }
      if (image) {
        const info = await call('getFile', { file_id: image.id });
        const r = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${info.file_path}`, { signal: AbortSignal.timeout(20_000) });
        if (!r.ok) throw new Error(`picture download ${r.status}`);
        file = { data: await r.arrayBuffer(), name: image.name, type: image.type };
      }
      return discordPost(hook, { text, image: file });
    } : null;
    this.keeper = this.gate.gatekeeper({ call, chatId: env.COMMUNITY_CHAT_ID.trim(), stateFile: `${STATE_DIR}/gatekeeper.json`, log, assistant, me, mirror, ...this.gate.moderationFromEnv(env) });
    return this.keeper;
  }

  /** One announcer round, then a waiting welcome. */
  async tick() {
    await this.ready;
    const node = await this.pickNode();
    if (!node) { log('no node answers, staying silent'); return; }
    this.main.useRpc(node);
    await this.main.tick();
    await (await this.keeperFor())?.flushWelcome().catch((e) => log('welcome failed:', e.message));
    await this.registerDiscordCommands();
  }

  /** Registers the Discord slash commands once after they change (needs DISCORD_APPLICATION_ID and DISCORD_BOT_TOKEN). */
  async registerDiscordCommands() {
    const { DISCORD_APPLICATION_ID: applicationId, DISCORD_BOT_TOKEN: botToken } = this.env;
    if (!applicationId || !botToken) return;
    const want = `${applicationId}:${commandsHash()}`;
    if ((await this.ctx.storage.get('discord-commands')) === want) return;
    try {
      await registerCommands({ applicationId, botToken });
      await this.ctx.storage.put('discord-commands', want);
      log('discord: slash commands registered');
    } catch (e) { log('discord:', e.message); }
  }

  /**
   * The Discord scam guard (src/discord-guard.js), run as its own call every minute so it has its own request budget.
   * Needs DISCORD_BOT_TOKEN and DISCORD_GUILD_ID; without them it does nothing.
   */
  async guard() {
    const { DISCORD_BOT_TOKEN: botToken, DISCORD_GUILD_ID: guildId } = this.env;
    if (!botToken || !guildId?.trim()) return;
    const state = (await this.ctx.storage.get('discord-guard')) ?? {};
    try {
      const done = await guardRound({ botToken, guildId: guildId.trim(), state, log });
      if (done.deleted || done.banned) log(`discord guard: read ${done.read}, deleted ${done.deleted}, banned ${done.banned}, timed out ${done.timedOut}`);
    } catch (e) { log('discord guard:', e.message); }
    await this.ctx.storage.put('discord-guard', state);
  }

  /** Fills in a deferred Discord reply: /ask through the assistant, /stats from the last snapshot. */
  async discord({ command, user, question, token }) {
    await this.ready;
    const applicationId = this.env.DISCORD_APPLICATION_ID;
    let content;
    if (command === 'stats') {
      let snap = this.main.latestSnapshot();
      if (!snap) {
        // A cold object has no snapshot until the next round: read one now.
        const node = await this.pickNode().catch(() => null);
        if (node) { this.main.useRpc(node); snap = await this.main.snapshot().catch(() => null); }
      }
      content = statsText(snap);
    } else {
      const helper = await this.assistantFor();
      const reply = helper ? await helper.answer(`discord:${user?.id ?? 'unknown'}`, { question, repliedTo: null, where: 'discord' }) : NO_ASSISTANT_TEXT;
      content = askText(question, reply ?? QUIET_TEXT);
    }
    try { await editReply({ applicationId, token, content }); } catch (e) { log('discord: reply failed:', e.message); }
  }

  async update(u) {
    await this.ready;
    const keeper = await this.keeperFor();
    if (!keeper) return;
    try { await keeper.handle(u); } catch (e) { log(`gatekeeper: update ${u?.update_id} failed: ${e.message}`); }
    await keeper.flushWelcome().catch(() => {});
  }

  /** State moved from a server: { "state.json": "...", "gatekeeper.json": "...", "assistant.json": "..." }. */
  async import(files) {
    await this.ready;
    const done = [];
    for (const [name, text] of Object.entries(files ?? {})) {
      const k = `state/${name}`;
      if (!FILES.includes(k) || typeof text !== 'string') continue;
      JSON.parse(text);   // only valid JSON
      await this.ctx.storage.put(k, text);
      done.push(name);
    }
    // The gatekeeper and the assistant read their files when they are built: they are built again with the imported ones.
    const stored = await this.ctx.storage.get(FILES);
    mount([...stored].filter(([, v]) => typeof v === 'string'), (name, data) => { if (FILES.includes(name)) this.ctx.storage.put(name, data); });
    preload('assistant/FAQ.md', faq);
    this.keeper = undefined;
    this.helper = undefined;
    return done;
  }

  async status() {
    await this.ready;
    const stored = await this.ctx.storage.get(FILES);
    return { node: this.node, files: Object.fromEntries([...stored].map(([k, v]) => [k, String(v).length])) };
  }
}

const one = (env) => env.ANNOUNCER.get(env.ANNOUNCER.idFromName('announcer'));

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(one(env).tick());
    ctx.waitUntil(one(env).guard());
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/discord') {
      // Only Discord can sign with the application's key; anything else is refused (Discord checks that too).
      const body = await request.text();
      const ok = await verifyDiscord({ publicKey: env.DISCORD_PUBLIC_KEY, signature: request.headers.get('x-signature-ed25519'), timestamp: request.headers.get('x-signature-timestamp'), body });
      if (!ok || !env.DISCORD_APPLICATION_ID) return new Response('invalid request signature', { status: 401 });
      let i;
      try { i = JSON.parse(body); } catch { return new Response('bad request', { status: 400 }); }
      const { response, work } = interactionResponse(i);
      // Discord waits 3 seconds for this answer; the deferred reply is filled in afterwards.
      if (work) ctx.waitUntil(one(env).discord({ ...work, token: i.token }));
      return Response.json(response);
    }
    if (request.method === 'POST' && url.pathname === '/telegram') {
      // Only Telegram knows the secret (setWebhook with secret_token); anything else is refused.
      if (!same(request.headers.get('x-telegram-bot-api-secret-token'), env.TELEGRAM_WEBHOOK_SECRET)) return new Response('forbidden', { status: 403 });
      const update = await request.json().catch(() => null);
      if (update) await one(env).update(update);
      return new Response('ok');   // always 200, so Telegram does not resend an update that failed here
    }
    if (url.pathname === '/admin/import' || url.pathname === '/admin/status') {
      if (!same((request.headers.get('authorization') ?? '').replace(/^Bearer /, ''), env.ADMIN_TOKEN)) return new Response('forbidden', { status: 403 });
      if (url.pathname === '/admin/status') return Response.json(await one(env).status());
      if (request.method !== 'POST') return new Response('POST the state files as JSON', { status: 405 });
      return Response.json({ imported: await one(env).import(await request.json()) });
    }
    return new Response('Quinvium announcer', { status: url.pathname === '/' ? 200 : 404 });
  },
};

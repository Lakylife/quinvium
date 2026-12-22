#!/usr/bin/env node
// Quinvium announcer: reads the public RPC and posts important network events to Telegram, X and Discord.
// Usage: node packages/announcer/src/main.js [--once] [--dry-run]
// Keys come only from environment variables (see packages/announcer/README.md); without them the channel only prints.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { MERGEABLE, PRIORITY, TELEGRAM_PER_HOUR, TOPIC, allowed, batchSmall, count, detect, initialState } from './events.js';
import { telegramMessage, xMessage } from './format.js';
import { telegram, x } from './channels.js';
import { discord as makeDiscord, discordWebhooks } from './discord.js';
import { dirname, join } from 'node:path';
import { fromEnv as gatekeeperFromEnv, readTopics } from './gatekeeper.js';
import { DAILY_LIMIT, assistant as makeAssistant } from './assistant.js';
import { P2P_EXCHANGE, P2P_KINDS, batchP2P, detectP2P, readP2P, realTrade } from './p2p.js';

const env = process.env;
const args = new Set(process.argv.slice(2));
let RPC = env.QUINVIUM_RPC || 'https://rpc.quinvium.com';
/** The node the snapshot is read from; the Cloudflare Worker (src/worker.js) picks a healthy community node with it. */
export function useRpc(url) { RPC = url; }
/**
 * Makes the picture of a completed P2P trade (src/trade-png.js); null sends the text alone. The Worker passes its bundled
 * WebAssembly and fonts, a server loads them from disk at the start.
 */
let tradeImage = null;
export function useTradeImage(fn) { tradeImage = fn; }
/** The picture for an event, or null; a failure only costs the picture, never the message. */
async function imageFor(q) {
  if (q.kind !== 'p2p-trade' || !tradeImage) return null;
  try { return await tradeImage(q.data); } catch (e) { log(`p2p picture for ${q.key} failed, sending the text alone: ${e.message}`); return null; }
}
const STATE = env.ANNOUNCER_STATE || 'announcer-state.json';
const INTERVAL = Math.max(30, Number(env.ANNOUNCER_INTERVAL || 60)) * 1000;
const REPO = env.ANNOUNCER_GITHUB_REPO || 'Lakylife/quinvium';
const DRY = args.has('--dry-run');
// The community gatekeeper (src/gatekeeper.js) runs only when COMMUNITY_CHAT_ID is set; its offset lives next to the state file.
const GATE_STATE = env.GATEKEEPER_STATE || join(dirname(STATE), 'gatekeeper.json');
// Where Telegram posts go. With COMMUNITY_CHAT_ID they go to the forum group, each into its topic (TOPIC in events.js,
// linked by an admin with /topic), and the channel gets nothing. TELEGRAM_ANNOUNCE_TO=channel posts to TELEGRAM_CHAT again.
const COMMUNITY = env.COMMUNITY_CHAT_ID?.trim() || null;
const TO_COMMUNITY = !!COMMUNITY && (env.TELEGRAM_ANNOUNCE_TO || 'community') !== 'channel';
export const TELEGRAM_TARGET = TO_COMMUNITY ? COMMUNITY : env.TELEGRAM_CHAT || '@Quinvium';
/** The Telegram message for an event, with its topic in the community group. */
export function telegramFor(q) {
  const msg = telegramMessage(q);
  const p2p = P2P_KINDS.has(q.kind);
  if (!TO_COMMUNITY) return p2p ? null : msg;
  const thread = readTopics(GATE_STATE, env.COMMUNITY_TOPICS)[TOPIC[q.kind] ?? 'general'];
  if (p2p && !thread) return null;   // the P2P market goes only into its own topic, never into General chat
  return thread ? { ...msg, thread } : msg;
}
/** The P2P exchange whose offers and trades go to the P2P topic; P2P_EXCHANGE=off turns the feed off. */
const EXCHANGE = (env.P2P_EXCHANGE || P2P_EXCHANGE).trim();
const P2P_ON = !/^(off|no|0|false)$/i.test(EXCHANGE);
const log = (...a) => console.log(new Date().toISOString(), ...a);

/** How long an event may wait for a channel that fails. A late outage warning helps nobody. */
// Small events wait for the digest (every 6 hours), so they must not expire before it.
const MAX_WAIT = { stall: 1800, resume: 1800, summary: 6 * 3600, miner: 8 * 3600, node: 8 * 3600, 'hashrate-jump': 8 * 3600 };

async function rpc(method, params = []) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

/** The other chain of a P2P pair (BNB Chain), for the check of a completed trade. */
async function remoteRpc(pair, method, params = []) {
  const r = await fetch(pair.rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

let releaseCache = { at: 0, value: null };
async function latestRelease() {
  if (Date.now() - releaseCache.at < 30 * 60 * 1000) return releaseCache.value;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'quinvium-announcer' }, signal: AbortSignal.timeout(15000) });
    if (r.ok) { const j = await r.json(); releaseCache.value = { tag: j.tag_name, name: j.name, url: j.html_url }; }
  } catch { /* GitHub unavailable: keep the last known release */ }
  releaseCache.at = Date.now();
  return releaseCache.value;
}

export async function snapshot() {
  const [stats, activity, miners, head, pools, release, recent, peers, hour, watch] = await Promise.all([
    rpc('aether_stats'), rpc('aether_activity'), rpc('aether_minerList', [{ limit: 1 }]),
    rpc('eth_getBlockByNumber', ['latest', false]), rpc('aether_pools', [{ limit: 200, seconds: 0 }]).catch(() => null), latestRelease(),
    rpc('aether_minerList', [{ limit: 50, order: 'last' }]).catch(() => null), rpc('aether_peers').catch(() => null),
    rpc('aether_minerShares', [{ from: Math.floor(Date.now() / 1000) - 3600, to: Math.floor(Date.now() / 1000) }]).catch(() => null),
    rpc('aether_watch').catch(() => null),
  ]);
  if (stats.network !== 'mainnet' && !env.ANNOUNCER_ANY_NETWORK) throw new Error(`RPC is on ${stats.network}, not mainnet`);
  const p2p = P2P_ON ? await readP2P(rpc, EXCHANGE).catch(() => null) : null;
  return {
    p2p,
    height: stats.height, headTime: Number(BigInt(head.timestamp)), hashrate: Number(stats.hashrate), reward: stats.reward,
    halvingInterval: stats.halvingInterval, blockTime: stats.blockTimeTarget, supply: stats.supply,
    day: { blocks: activity.blocks, txs: activity.txs, miners: miners.active, avgBlockTime: activity.avgBlockTime },
    release, pools: pools ? pools.items.map((p) => ({ address: p.address, name: p.name, feeBps: p.feeBps })) : null,
    recentMiners: recent ? recent.items.map((m) => ({ address: m.address, first: m.first })) : null,
    // Only the node ID and version; the IP address never leaves this function.
    nodes: peers ? peers.filter((p) => p.id && p.verified).map((p) => ({ id: p.id, agent: p.agent })) : null,
    // The largest share of work in the last hour: over half means that one miner could rewrite recent blocks.
    // The node's watch: peers on another branch (by key, never by IP) and website or Explorer files that differ from GitHub.
    watch: watch ? {
      differ: watch.chain?.differ ?? 0, checked: watch.chain?.checked ?? 0, minority: !!watch.chain?.minority,
      incidents: (watch.chain?.incidents ?? []).map((i) => `${i.kind}:${i.at}`),
      // The block where a branch left ours, by incident key (a refused foreign branch is named with it).
      heights: Object.fromEntries((watch.chain?.incidents ?? []).filter((i) => i.height != null).map((i) => [`${i.kind}:${i.at}`, i.height])),
      sites: (watch.sites?.changed ?? []).map((c) => c.url),
    } : null,
    majority: hour?.work && hour.blocks >= 20 ? (() => { const top = [...hour.items].sort((a, b) => b.work - a.work)[0]; return top ? { address: top.address, share: top.work / hour.work, blocks: top.blocks, of: hour.blocks } : null; })() : null,
  };
}

function load() {
  try { return JSON.parse(readFileSync(STATE, 'utf8')); } catch { return null; }
}
function save(state) {
  writeFileSync(`${STATE}.tmp`, JSON.stringify(state, null, 1));
  renameSync(`${STATE}.tmp`, STATE);   // a crash in the middle never leaves a half-written state
}

const channels = DRY ? [telegram({}), x({})] : [
  telegram({ token: env.TELEGRAM_BOT_TOKEN, chat: TELEGRAM_TARGET }),
  x({ apiKey: env.X_API_KEY, apiSecret: env.X_API_SECRET, accessToken: env.X_ACCESS_TOKEN, accessSecret: env.X_ACCESS_SECRET }),
];

/** Discord channels mirror the Telegram topics (src/discord.js); only topics with a webhook URL get posts. */
const discord = makeDiscord({ webhooks: discordWebhooks(env), dry: DRY, log });
/** After a Telegram post: the same event into its Discord channel. Best effort, never retried, so never posted twice. */
export async function mirrorToDiscord(q, ch = discord, image = null) {
  const topic = TOPIC[q.kind] ?? 'general';
  if (!ch.has(topic)) return;
  try {
    await ch.send(topic, { ...telegramMessage(q), ...(image ? { image } : {}) });
    log(`discord${ch.dry ? ' (dry run)' : ''}: ${q.key} to ${topic}`);
  } catch (err) {
    log(`discord: ${q.key} failed: ${err.message}`);
  }
}

/** The last snapshot, for the assistant's live numbers (it never calls the RPC itself). */
let lastSnap = null;
/** The announcer's last snapshot (null until the first round), for Discord's /stats. */
export function latestSnapshot() { return lastSnap; }

/** The community assistant (src/assistant.js) runs only with ANTHROPIC_API_KEY; the SDK is loaded only then. */
export async function assistantFromEnv() {
  if (!env.ANTHROPIC_API_KEY || DRY) return null;
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  return makeAssistant({
    client: new Anthropic({ timeout: 30_000, maxRetries: 1 }),   // reads ANTHROPIC_API_KEY from the environment
    facts: () => lastSnap, stateFile: join(dirname(STATE), 'assistant.json'), log,
    dailyLimit: Math.max(0, Number(env.ASSISTANT_DAILY_LIMIT || DAILY_LIMIT)),
    auto: (env.ASSISTANT_AUTO || 'on').trim().toLowerCase() !== 'off',   // answer QU questions nobody addressed to the bot
  });
}

export async function tick() {
  const now = Math.floor(Date.now() / 1000);
  let snap;
  try { snap = await snapshot(); } catch (e) { log('RPC unavailable, staying silent:', e.message); return; }
  lastSnap = snap;
  let state = load();
  if (!state) { save(initialState(snap, now)); log(`first run at block ${snap.height}: history is not announced`); return; }
  const found = detect(state, snap, now);
  const market = detectP2P(found.state, snap.p2p);
  // A completed trade goes out only when its other coin really moved (src/p2p.js realTrade); one that cannot be checked
  // now (a chain does not answer) goes out as before.
  const checks = await Promise.all(market.events.map((e) => (e.kind === 'p2p-trade' ? realTrade(rpc, remoteRpc, EXCHANGE, e.data) : true)));
  market.events = market.events.filter((e, i) => {
    if (checks[i] === false) log(`P2P trade ${e.data.id} not posted: no matching lock on ${e.data.network}`);
    return checks[i] !== false;
  });
  state = market.state;
  state.queue ??= [];
  for (const e of [...found.events, ...market.events]) if (!state.queue.some((q) => q.key === e.key)) state.queue.push({ ...e, at: now, done: [] });
  // Telegram at most TELEGRAM_PER_HOUR messages an hour, and small events only as a digest every few hours.
  const hour = Math.floor(now / 3600);
  if (state.tgHour?.hour !== hour) state.tgHour = { hour, n: 0 };
  const left = () => TELEGRAM_PER_HOUR - state.tgHour.n;
  batchSmall(state, now);
  batchP2P(state, now);
  state.queue.sort((a, b) => (PRIORITY[a.kind] ?? 9) - (PRIORITY[b.kind] ?? 9));

  for (const q of state.queue) {
    for (const ch of channels) {
      if (!q.channels.includes(ch.name) || q.done.includes(ch.name)) continue;
      // The P2P market has its own budget (src/p2p.js): it waits for batchP2P and never uses the announcements' limits.
      if (ch.name === 'telegram' && P2P_KINDS.has(q.kind)) {
        if (!q.due) continue;
        const msg = telegramFor(q);
        // A completed trade gets its picture, made now in memory for both channels and gone after this round.
        const image = await imageFor(q);
        try {
          if (msg) await ch.send(image ? { ...msg, image } : msg);
          q.done.push(ch.name);
          await mirrorToDiscord(q, discord, image);
          log(`${ch.name}${ch.dry ? ' (dry run)' : ''}: ${q.key}${msg ? '' : ' (no P2P topic linked, not posted)'}`);
        } catch (err) {
          log(`${ch.name}: ${q.key} failed, will retry: ${err.message}`);
        }
        save(state);
        continue;
      }
      if (ch.name === 'telegram' && left() <= 0) continue;   // waits for the next hour
      if (ch.name === 'telegram' && MERGEABLE.has(q.kind) && !q.due) continue;   // waits for the next digest
      if (!allowed(state, ch.name, now)) { log(`${ch.name}: limit reached, ${q.key} skipped`); q.done.push(ch.name); continue; }
      try {
        await ch.send(ch.name === 'telegram' ? telegramFor(q) : xMessage(q));
        if (!ch.dry) count(state, ch.name, now);
        if (ch.name === 'telegram') state.tgHour.n += 1;
        q.done.push(ch.name);
        if (ch.name === 'telegram') await mirrorToDiscord(q);
        log(`${ch.name}${ch.dry ? ' (dry run)' : ''}: ${q.key}`);
      } catch (err) {
        log(`${ch.name}: ${q.key} failed, will retry: ${err.message}`);
      }
      save(state);
    }
  }
  const keep = [];
  for (const q of state.queue) {
    if (q.channels.every((c) => q.done.includes(c))) state.sent[q.key] = now;
    else if (now - q.at > (MAX_WAIT[q.kind] ?? 24 * 3600)) { state.sent[q.key] = now; log(`${q.key} expired`); }
    else keep.push(q);
  }
  state.queue = keep;
  save(state);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // On a server the picture of a completed trade is made with resvg's WebAssembly and the fonts in assets/fonts.
  try {
    const { pngRenderer } = await import('./trade-png.js');
    const { createRequire } = await import('node:module');
    const here = dirname(new URL(import.meta.url).pathname);
    const fonts = ['sora-latin-600-normal', 'ibm-plex-sans-latin-500-normal', 'ibm-plex-mono-latin-500-normal'].map((f) => readFileSync(join(here, '..', 'assets', 'fonts', `${f}.ttf`)));
    useTradeImage(pngRenderer({ wasm: readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm')), fonts }));
  } catch (e) { log('p2p pictures off:', e.message); }
  log(`announcer: ${RPC}, state ${STATE}, telegram ${channels[0].dry ? 'dry run' : 'live'} to ${TO_COMMUNITY ? 'the community group' : TELEGRAM_TARGET}, x ${channels[1].dry ? 'dry run' : 'live'}, discord ${discord.topics.length ? discord.topics.join('+') : 'off'}`);
  await tick();
  let busy = false;   // a slow round must not overlap with the next one
  // Its own long poll beside the announcement loop; its private messages do not use the channel limits.
  if (!args.has('--once')) {
    const helper = await assistantFromEnv().catch((e) => { log('assistant: could not start:', e.message); return null; });
    gatekeeperFromEnv(env, { dry: DRY, stateFile: GATE_STATE, log, assistant: helper })?.run().catch((e) => log('gatekeeper stopped:', e.message));
  }
  if (!args.has('--once')) setInterval(() => { if (busy) return; busy = true; tick().catch((e) => log('error:', e.message)).finally(() => { busy = false; }); }, INTERVAL);
}

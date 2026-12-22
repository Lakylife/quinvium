// Post texts for Telegram (HTML, bold headline, link preview) and X (plain text, at most 280 characters).
// Exact numbers with thousands separators and units, a few emoji, one link and two hashtags.

const EXPLORER = 'https://explorer.quinvium.com';
const WEBSITE = 'https://quinvium.com';
const TAGS = '#Quinvium #PoW';
const P2P_TAGS = '#Quinvium #P2P';
/** Offers are posted without a link: the P2P market is in the app and the mobile wallet, not on the website. */
const P2P_WHERE = 'Trade in the Quinvium app for macOS and Windows.';
/** Lines in a combined P2P message (P2P_LINES in p2p.js); the rest is counted. */
const P2P_DIGEST_LINES = 10;
const CAP = 64_000_000;

const n = (v) => Math.round(Number(v)).toLocaleString('en-US');
const qu = (v, digits = 2) => `${Number(v).toLocaleString('en-US', { maximumFractionDigits: digits })} QU`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const short = (a) => `${String(a).slice(0, 6)}…${String(a).slice(-4)}`;
const bare = (url) => url.replace(/^https:\/\//, '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const date = (unix) => { const d = new Date(unix * 1000); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export function hashrate(h) {
  const units = ['H/s', 'kH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s'];
  let v = Number(h); let i = 0;
  while (v >= 1000 && i < units.length - 1) { v /= 1000; i += 1; }
  return `${v.toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 0 : 1, minimumFractionDigits: v >= 100 ? 0 : 1 })} ${units[i]}`;
}

/** A token amount from its smallest units, with at most `digits` decimals. */
const amount = (v, decimals, digits) => {
  const cut = BigInt(Math.max(0, decimals - 8));
  return (Number(BigInt(v) / 10n ** cut) / 10 ** (decimals - Number(cut))).toLocaleString('en-US', { maximumFractionDigits: digits });
};
const p2pQu = (wei) => amount(wei, 18, 4);
/** Price of 1 QU in the other coin: from the offer (smallest units per 1 QU) or from a trade (both amounts). */
const p2pPrice = (d) => amount(d.price ?? (BigInt(d.other) * 10n ** 18n) / BigInt(d.qu || 1), d.decimals, 6);
const p2pTotal = (d) => amount((BigInt(d.qu) * BigInt(d.price)) / 10n ** 18n, d.decimals, 2);
const P2P_SAFE = 'Trades settle by atomic swap: never send coins to anyone directly.';
const p2pLine = (i) => (i.kind === 'p2p-trade'
  ? `🤝 Traded ${p2pQu(i.data.qu)} QU @ ${p2pPrice(i.data)} ${i.data.symbol}`
  : `${i.data.sells ? '🟢 Sell' : '🔵 Buy'} ${p2pQu(i.data.qu)} QU @ ${p2pPrice(i.data)} ${i.data.symbol}`);

const percent = (v) => `${(v * 100).toLocaleString('en-US', { maximumFractionDigits: v < 0.01 ? 3 : 2 })}%`;

/**
 * One event in a neutral form: an emoji, a headline, body lines and a link. The channels render it their own way.
 * @returns {{emoji: string, title: string, lines: string[], link: string}}
 */
export function compose(e) {
  const d = e.data;
  switch (e.kind) {
    case 'milestone':
      return { emoji: '🧱', title: `Block ${n(d.height)}`, link: `${EXPLORER}/block/${d.height}`, lines: [
        `Quinvium mainnet has reached block ${n(d.height)}.`,
        ...(d.supply != null ? [`Supply: ${qu(d.supply, 0)} of ${n(CAP)} QU`] : []),
        ...(d.hashrate ? [`Hashrate: ${hashrate(d.hashrate)}`] : []),
      ] };
    case 'hashrate':
      return { emoji: '⚡', title: 'New hashrate record', link: `${EXPLORER}/charts`, lines: [
        `The Quinvium network reached ${hashrate(d.hashrate)}, up from ${hashrate(d.previous)} (+${n((d.hashrate / d.previous - 1) * 100)}%).`,
        'More miners, more security.',
      ] };
    case 'halving-soon':
      return { emoji: '⏳', title: `Halving in ${d.days} day${d.days === 1 ? '' : 's'}`, link: `${EXPLORER}/block/${d.block}`, lines: [
        `At block ${n(d.block)} the block reward drops from ${qu(d.reward ?? 4 / 2 ** (d.number - 1))} to ${qu((d.reward ?? 4 / 2 ** (d.number - 1)) / 2)}.`,
        `${n(d.blocksLeft)} blocks to go${d.eta ? `, expected around ${date(d.eta)}` : ''}.`,
      ] };
    case 'halving':
      return { emoji: '✂️', title: `Halving #${d.number} complete`, link: `${EXPLORER}/block/${d.block}`, lines: [
        `At block ${n(d.block)} the Quinvium block reward dropped to ${qu(d.reward)}.`,
        `Next halving at block ${n(d.block + 8_000_000)}.`,
      ] };
    case 'summary':
      return { emoji: '📊', title: `Quinvium daily report · ${date(d.time)}`, link: EXPLORER, lines: [
        `⛏ Blocks: ${n(d.blocks)}${d.avgBlockTime ? ` (avg ${Number(d.avgBlockTime).toFixed(1)} s)` : ''}`,
        `🪙 Mined: ${qu(d.minted, 0)}`,
        `⚡ Hashrate: ${hashrate(d.hashrate)}`,
        `👷 Active miners: ${n(d.miners)}`,
        `🔁 Transactions: ${n(d.txs)}`,
        `📈 Supply: ${qu(d.supply, 0)} (${percent(Number(d.supply) / CAP)} of the 64M cap)`,
      ] };
    case 'release':
      return { emoji: '🚀', title: `Quinvium ${d.tag} released`, link: d.url, lines: [
        `New version of the node, desktop app and wallets${d.name && !d.name.includes(d.tag.replace(/^v/, '')) ? `: ${d.name}` : ''}.`,
        `Download: ${bare(WEBSITE)}/download`,
      ] };
    case 'stall':
      return { emoji: '⚠️', title: `No new block for ${n(d.minutes)} minutes`, link: `${EXPLORER}/network`, lines: [
        `Last block: ${n(d.height)}. Nothing is lost: nodes keep the chain and blocks continue as soon as a miner finds the next one.`,
      ] };
    case 'resume':
      return { emoji: '✅', title: 'Blocks are flowing again', link: `${EXPLORER}/block/${d.height}`, lines: [
        `Block ${n(d.height)} arrived after a pause of about ${n(d.minutes)} minutes.`,
      ] };
    case 'pool':
      return { emoji: '🏊', title: `New mining pool: ${d.name || 'unnamed'}`, link: `${EXPLORER}/pool/${d.address}`, lines: [
        `${d.feeBps != null ? `Fee ${(d.feeBps / 100).toLocaleString('en-US')}%. ` : ''}Rewards are split by a contract on chain; the operator cannot take miners' coins.`,
      ] };
    case 'miner':
      return { emoji: '⛏', title: 'New miner on Quinvium', link: `${EXPLORER}/address/${d.address}`, lines: [
        `${short(d.address)} mined its first block, #${n(d.block)}. Welcome to the network.`,
      ] };
    case 'node':
      return { emoji: '🛰', title: 'New node joined the network', link: `${EXPLORER}/network`, lines: [
        `Node ${String(d.id).slice(0, 8)}…${d.agent ? ` running ${String(d.agent).replace('quintium-node/', 'v')}` : ''}. More nodes, more resilience.`,
      ] };
    case 'node-count':
      return { emoji: '🛰', title: `${n(d.count)} nodes on the network`, link: `${EXPLORER}/network`, lines: [
        `The public node now sees ${n(d.seen)} verified Quinvium nodes. Every node checks every block itself; more nodes, more resilience.`,
      ] };
    case 'hashrate-jump':
      return { emoji: '📈', title: 'Hashrate rising fast', link: `${EXPLORER}/charts`, lines: [
        `The Quinvium network is at ${hashrate(d.hashrate)}, up ${n((d.hashrate / d.base - 1) * 100)}% on its recent average.`,
      ] };
    case 'week':
      return { emoji: '👷', title: `${n(d.miners)} new miner${d.miners === 1 ? '' : 's'} this week`, link: `${EXPLORER}/miners`, lines: [
        `${n(d.miners)} address${d.miners === 1 ? '' : 'es'} mined ${d.miners === 1 ? 'its' : 'their'} first Quinvium block in the last 7 days.`,
      ] };
    case 'majority':
      return { emoji: '⚠️', title: 'One miner has over half of the hashrate', link: `${EXPLORER}/pools`, lines: [
        `${short(d.address)} did ${Math.round(d.share * 100)}% of the work in the last hour (${n(d.blocks)} of ${n(d.of)} blocks).`,
        'A majority miner can rewrite recent blocks. Wait for more confirmations on large payments; more independent miners and pools make the network safer.',
      ] };
    case 'majority-end':
      return { emoji: '✅', title: 'No single miner has a majority now', link: `${EXPLORER}/pools`, lines: [
        `The largest miner did ${Math.round(d.share * 100)}% of the work in the last hour.`,
      ] };
    case 'watch-site':
      return { emoji: '🚨', title: 'Website or Explorer differs from the release', link: 'https://github.com/Lakylife/quinvium', lines: [
        `Nodes found ${n(d.urls.length)} file${d.urls.length === 1 ? '' : 's'} that match${d.urls.length === 1 ? 'es' : ''} neither GitHub nor the release: ${d.urls.slice(0, 3).join(', ')}${d.urls.length > 3 ? ' …' : ''}.`,
        'Do not enter keys or seed phrases on the site until this is resolved. The chain itself is not affected.',
      ] };
    case 'watch-site-ok':
      return { emoji: '✅', title: 'Website and Explorer match GitHub again', link: EXPLORER, lines: ['Every checked file matches the protected main branch.'] };
    case 'watch-chain':
      return { emoji: '⚠️', title: d.minority ? 'Most peers see a different chain than the public node' : 'A node follows another branch', link: `${EXPLORER}/network`, lines: [
        `${n(d.differ)} of ${n(d.checked)} checked peers have a different block at a settled height.`,
        d.minority ? 'The public node may be cut off. Wait for more confirmations before relying on new payments.' : 'Every node still verifies every block itself; this is a warning, not a change of the chain.',
        'The bot posts again once all checked nodes agree.',
      ] };
    case 'watch-chain-ok':
      return { emoji: '✅', title: 'All checked nodes follow the same chain again', link: `${EXPLORER}/network`, lines: [
        d.checked > 0 ? `${n(d.checked)} of ${n(d.checked)} checked peers have the same block at a settled height.` : 'No checked peer has a different block at a settled height now.',
        'Nothing changed on the chain; no action is needed.',
      ] };
    case 'watch-reorg':
      return { emoji: '⚠️', title: 'Deep chain reorganisation', link: `${EXPLORER}/network`, lines: [
        `The public node saw: ${d.kinds.join(', ')}. Wait for more confirmations on large payments.`,
      ] };
    case 'watch-fork-refused': {
      const at = d.heights?.length ? ` at block ${d.heights.map(n).join(', ')}` : '';
      return { emoji: '🛡', title: 'Foreign chain refused', link: `${EXPLORER}/network`, lines: [
        `A node offered a chain that splits from ours${at}, deeper than the 256-block limit.`,
        'The public node refused it and stays on the main chain. Nothing was rewritten; no action is needed.',
      ] };
    }
    case 'digest': {
      const count = (k) => d.items.filter((i) => i.kind === k).length;
      const parts = [count('miner') && `⛏ New miners: ${n(count('miner'))}`, count('node') && `🛰 New nodes: ${n(count('node'))}`, count('hashrate-jump') && '📈 Hashrate rising fast'].filter(Boolean);
      return { emoji: '🗞', title: 'Network update', link: `${EXPLORER}/network`, lines: parts };
    }
    case 'p2p-offer':
      return { emoji: d.sells ? '🟢' : '🔵', title: `${d.sells ? 'Sell' : 'Buy'} offer: ${p2pQu(d.qu)} QU`, tags: P2P_TAGS, lines: [
        d.sells
          ? `Someone is selling ${p2pQu(d.qu)} QU at ${p2pPrice(d)} ${d.symbol} per QU (${p2pTotal(d)} ${d.symbol} in total), paid in ${d.symbol} on ${d.network}.`
          : `Someone wants to buy ${p2pQu(d.qu)} QU at ${p2pPrice(d)} ${d.symbol} per QU (${p2pTotal(d)} ${d.symbol} in total), paying in ${d.symbol} on ${d.network}.`,
        `Offer #${d.id} by ${short(d.maker)}, open until ${date(d.expiresAt)}. ${P2P_WHERE}`,
        P2P_SAFE,
      ] };
    case 'p2p-trade':
      return { emoji: '🤝', title: 'P2P trade completed', link: d.hash ? `${EXPLORER}/tx/${d.hash}` : undefined, tags: P2P_TAGS, lines: [
        `${p2pQu(d.qu)} QU changed hands for ${amount(d.other, d.decimals, 2)} ${d.symbol} (${p2pPrice(d)} ${d.symbol} per QU) on ${d.network}.`,
      ] };
    case 'p2p-digest': {
      const shown = d.items.slice(0, P2P_DIGEST_LINES);
      const rest = d.items.length - shown.length;
      return { emoji: '💱', title: 'P2P market update', tags: P2P_TAGS, lines: [
        ...shown.map(p2pLine), ...(rest > 0 ? [`…and ${n(rest)} more`] : []), '', P2P_WHERE, P2P_SAFE,
      ] };
    }
    default:
      throw new Error(`unknown event ${e.kind}`);
  }
}

/** Telegram: HTML with a bold headline; the link gets a preview card. */
export function telegramMessage(e) {
  const c = compose(e);
  return {
    text: `${c.emoji} <b>${esc(c.title)}</b>\n\n${c.lines.map(esc).join('\n')}${c.link ? `\n\n🔗 <a href="${esc(c.link)}">${esc(bare(c.link))}</a>` : ''}\n\n${c.tags ?? TAGS}`,
    link: c.link,
  };
}

/** X: plain text, at most 280 characters (a link counts as 23). Body lines are dropped from the end if needed. */
export function xMessage(e) {
  const c = compose(e);
  const build = (lines) => `${c.emoji} ${c.title}\n\n${lines.join('\n')}\n\n${c.link ? `${c.link}\n\n` : ''}${TAGS}`;
  const weight = (t) => t.replace(/https:\/\/\S+/g, 'x'.repeat(23)).length;
  let lines = [...c.lines];
  while (lines.length > 1 && weight(build(lines)) > 280) lines = lines.slice(0, -1);
  return { text: build(lines) };
}

/** Plain text of either channel, for logs and the dry run. */
export function format(e, channel = 'x') {
  return channel === 'telegram' ? telegramMessage(e).text : xMessage(e).text;
}

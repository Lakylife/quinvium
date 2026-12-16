// Content of the quinvium.com website: the list of pages, the menus and the data the pages are built from.
// Facts come from packages/node/src/params.js, networks/mainnet.json and docs/. Do not invent numbers.
// The pages themselves are in pages/*.html; build.mjs fills their {{macros}} from here. The site is written in English;
// every other language is made from the finished pages with i18n/<lang>.json (translate.mjs).

export const SITE = 'https://quinvium.com';
export const EXPLORER = 'https://explorer.quinvium.com';
export const TESTNET_EXPLORER = 'https://testnet.quinvium.com';
export const GITHUB = 'https://github.com/Lakylife/quinvium';
// The Chrome wallet is installed from the Chrome Web Store (it updates itself there); the zip stays in the release for checking.
export const CHROME_STORE = 'https://chromewebstore.google.com/detail/quinvium-wallet/fdmdpddbhphlejnehmkkffaiheehiljd';
// The Q mark of the logo (logo.svg): the tail and the hexagonal ring.
const MARK_TAIL = 'M26.33 36.92L28.75 39.63L37.24 48.48L46.52 58.68L58.57 58.68L46.87 45.48L40.38 38.28L39.46 37.49L38.88 37.14L38.03 36.92L30.54 36.92L30.47 36.85L30.32 36.92L28.9 36.92L28.83 36.85L28.68 36.92Z';
const MARK_RING = 'M32.39 2.75L30.75 2.75L30.04 2.89L29.04 3.18L28.04 3.68L18.55 9.88L8.64 16.59L7.71 17.23L7.21 17.8L6.57 18.66L5.78 20.16L5.64 20.73L5.43 21.8L5.43 42.42L5.71 43.99L6.35 45.55L6.99 46.41L8.28 47.7L15.34 52.4L27.4 60.39L28.54 60.96L29.9 61.25L32.04 61.18L32.89 60.96L34.1 60.39L41.31 55.19L35.82 49.05L35.6 49.12L32.61 51.26L31.82 51.69L31.46 51.83L30.47 51.83L29.61 51.48L21.26 45.77L15.98 42.27L15.27 41.49L14.84 40.63L14.56 39.56L14.56 25.15L14.7 24.51L15.06 23.65L15.34 23.3L16.2 22.44L26.33 15.73L30.39 13.02L31.39 12.74L31.82 12.74L32.61 12.95L34.89 14.38L38.6 16.95L46.09 21.94L47.37 23.08L47.73 23.8L47.94 24.87L47.94 40.2L47.73 41.42L47.37 42.13L46.52 42.92L51.94 48.98L52.08 49.19L52.23 49.19L54.51 47.62L55.36 46.98L55.94 46.41L56.86 44.98L57.15 44.2L57.43 42.7L57.43 21.8L57.22 20.59L56.93 19.66L56.36 18.59L55.79 17.8L54.94 16.95L53.22 15.73L38.88 6.1L34.68 3.46L33.82 3.04Z';
export const GENESIS_HASH = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';

// Built-in contracts in genesis (packages/node/src/genesis/predeploys.json, upgrades.json): address, name, purpose, icon.
export const PREDEPLOYS = [
  ['0xae00000000000000000000000000000000000001', 'Notary', 'Proof that a document existed at a block time.', 'file'],
  ['0xae00000000000000000000000000000000000002', '.qu names', 'A readable name instead of an address.', 'at'],
  ['0xae00000000000000000000000000000000000003', 'Credentials', 'Issue and revoke credentials.', 'badge'],
  ['0xae00000000000000000000000000000000000004', 'Supply chain', 'Step-by-step history of a shipment.', 'truck'],
  ['0xae00000000000000000000000000000000000005', 'Escrow', 'Payment released when a condition is met.', 'lock'],
  ['0xae00000000000000000000000000000000000006', 'Polls', 'On-chain polls and votes.', 'vote'],
  ['0xae00000000000000000000000000000000000007', 'Token factory', 'Your own ERC-20 token without writing code.', 'coins'],
  ['0xae00000000000000000000000000000000000008', 'NFT collections', 'Your own ERC-721 collection.', 'image'],
  ['0xae00000000000000000000000000000000000009', 'Multisig', 'A wallet that needs several signatures.', 'users'],
  ['0xae0000000000000000000000000000000000000a', 'Wrapped QU', 'QU as an ERC-20 token (WQU).', 'swap'],
  ['0xae0000000000000000000000000000000000000b', 'Multicall', 'Several reads in one call.', 'layers'],
  ['0xae0000000000000000000000000000000000000c', 'Pool factory', 'Mining pools that pay out through a contract.', 'cube'],
];

/**
 * Every page: its file in pages/, the title and description for search engines and link previews, the menu label,
 * the colour of the browser bar, and how much live network data it shows: 'height' (the footer), 'stats'
 * (hashrate and block time too, refreshed every minute) or 'blocks' (the latest blocks as well, refreshed every block).
 * `en: true` marks a page that exists only in English (the blog); its body is made by build.mjs, not read from pages/.
 * `image` is the page's own link preview (1200 x 630, `imageAlt` describes it); without it the page shares og.png.
 */
export const PAGES = [
  { slug: '', file: 'home', title: 'Quinvium: the blockchain mined on graphics cards', desc: 'Quinvium (QU) is a programmable proof-of-work network with the EVM. No premine, 4 QU per block, capped at 64 million.', bar: '#ffcd02', live: 'blocks' },
  { slug: 'about', label: 'About', title: 'About Quinvium', desc: 'What Quinvium is, why proof-of-work and the EVM, and how the network launched.', bar: '#ffcd02' },
  { slug: 'whitepaper', label: 'Whitepaper', title: 'Quinvium whitepaper', desc: 'A programmable proof-of-work network for GPU miners: consensus, execution, monetary policy, built-in contracts, networking, security and roadmap.', bar: '#f3f3f4' },
  { slug: 'tokenomics', label: 'Tokenomics', title: 'QU tokenomics', desc: 'A 4 QU block reward, halving every 8 million blocks, capped at 64 million QU, no premine.', bar: '#f3f3f4' },
  { slug: 'security', label: 'Security', title: 'Security', desc: 'Quinvium security status, code reviews and vulnerability reports.', bar: '#000000' },
  { slug: 'roadmap', label: 'Roadmap', title: 'Quinvium roadmap', desc: 'What is done and what is planned.', bar: '#ffcd02' },
  { slug: 'blog', label: 'Blog', title: 'Quinvium blog', desc: 'News, releases and monthly reports from the Quinvium network.', bar: '#f3f3f4', en: true },
  { slug: 'faq', label: 'FAQ', title: 'Frequently asked questions', desc: 'Answers to common questions about Quinvium.', bar: '#ffcd02' },
  { slug: 'wallets', label: 'Quinvium Wallet', title: 'Quinvium Wallet', desc: 'Quinvium Wallet for the computer, the browser and the phone. Only you hold the keys.', bar: '#f3f3f4' },
  { slug: 'browser', label: 'Quinvium Browser', title: 'Quinvium Browser', desc: 'A web browser with the Quinvium wallet and .qu names built in, for macOS and Windows. Free, in beta.', bar: '#f3f3f4',
    image: '/img/blog/quinvium-browser.png', imageAlt: 'A web browser with the Quinvium wallet and .qu names built in, for macOS and Windows. Free, in beta.' },
  { slug: 'ecosystem', label: 'Ecosystem', title: 'The Quinvium ecosystem', desc: 'Built-in network apps, Swap, P2P, pools and tools.', bar: '#f3f3f4' },
  { slug: 'download', label: 'Download', title: 'Download Quinvium', desc: 'The Quinvium app for macOS and Windows, the node, the miner and the Chrome wallet.', bar: '#ffffff' },
  { slug: 'mining', label: 'Mining', title: 'Mining Quinvium', desc: 'How to mine QU on a graphics card: the Quinvium app, your own node and miner, pools that pay out through a contract.', bar: '#000000', live: 'stats' },
  { slug: 'developers', label: 'Developers', title: 'Quinvium for developers', desc: 'Network parameters, JSON-RPC, running a node and built-in contract addresses.', bar: '#141518' },
  { slug: 'contact', label: 'Contact', title: 'Contact', desc: 'The community around the Quinvium network.', bar: '#ffcd02' },
  { slug: 'legal', label: 'Disclaimer', title: 'Disclaimer', desc: 'Quinvium is experimental software without warranty.', bar: '#ffffff' },
  { slug: 'privacy', label: 'Privacy', title: 'Privacy', desc: 'What the Quinvium website, Explorer, public RPC and app see and keep.', bar: '#ffffff' },
];

// Main menu: a group opens a panel of pages, each with one line on what it holds. A string is a single link.
export const NAV = [
  ['Learn', [['about', 'What Quinvium is and how it launched'], ['whitepaper', 'Design, consensus and monetary policy'], ['tokenomics', 'Supply, rewards and fees'], ['security', 'Status, reviews and risks'], ['roadmap', 'What is done and what is next'], ['faq', 'Short answers to common questions'], ['blog', 'News, releases and monthly reports']]],
  ['Use', [['wallets', 'Phone, computer and browser'], ['browser', 'The web with the wallet built in'], ['ecosystem', 'Built-in apps, Swap and tools'], ['download', 'Apps for macOS, Windows and Chrome']]],
  ['Mine', 'mining'],
  ['Build', [['developers', 'Guide, RPC and contract addresses'], ['@parameters', 'Chain IDs, RPC and seeds'], ['@testnet', 'Test network with tQU']]],
];

const ICONS = {
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6zM14 3v6h6M9 15l2 2 4-4"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  badge: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
  truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7M5.5 19.5a2 2 0 1 0 0-.01M18.5 19.5a2 2 0 1 0 0-.01"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  vote: '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-6"/>',
  swap: '<path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/>',
  layers: '<path d="M12 2l10 5-10 5L2 7l10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
  cube: '<path d="M12 2l9 5v10l-9 5-9-5V7l9-5zM3 7l9 5 9-5M12 12v10"/>',
};
export const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const copy = (text, label = 'Copy') => `<button class="cp" type="button" data-copy="${esc(text)}" aria-label="${label}" data-copied="Copied">${icon('copy')}</button>`;

// Security: each attempt to cheat is an automated test in packages/node/test (integrity.test.js, attacks.test.js).
const TRIES = [
  ['Credit yourself 1,000 extra QU and mine a block on it.', 'The state hash no longer matches. Every other node rejects the block.'],
  ['Change the amount in someone else’s transaction.', 'The signature then points to a different sender, who does not have the coins.'],
  ['Send the same transaction twice.', 'Every transaction carries a nonce. The second copy makes the block invalid.'],
  ['Replay a transaction from another network.', 'The chain ID is part of the signature.'],
  ['Overwrite a balance in your own database.', 'You only fool yourself. The state no longer matches its hash, and quinvium audit finds it.'],
  ['Rewrite history with a chain from scratch.', 'A rewrite deeper than 256 blocks needs twice the work since the split.'],
  ['Fake block times to lower the difficulty.', 'Even with 49% of the hashrate, the block pace moves by no more than a quarter.'],
  ['Mine past the 64 million cap.', 'Issuance is a formula, and the sum of all coins is checked.'],
];

// Roadmap: one stop on the track per stage, in order. The scene for each stop is img/st<k>.webp, its track img/rl<k>.webp.
const STOPS = [
  ['Done', 'Before launch', 'The node, the EVM, GPU mining, contract pools, the Explorer in eight languages, the app for macOS and Windows, the Chrome wallet, the command line and a public testnet.'],
  ['Done', '14 November 2026', 'Mainnet starts, with the public node rpc.quinvium.com and the Explorer.'],
  ['Done', 'November 2026', 'A second seed run by the community and nodes shared from the app. The website, the Explorer and wallets switch to community nodes when the server is down. A Docker image of the node and contract source verification in the Explorer.'],
  ['Done', 'December 2026', 'P2P exchange of QU for USDT between people, by atomic swap with BNB Smart Chain. Community pools in the Explorer. Quinvium Wallet for iPhone and Android. Faster sync and a much smaller node in the app.'],
  ['Planned', 'Upgrade 1', `The first network upgrade. Ideas are collected until 31 December 2026 in <a href="${GITHUB}/discussions/114">GitHub Discussions</a>. Testnet around 1 March 2027, activation around block 1,500,000 in August 2027.`],
  ['Planned', 'Next', 'An independent security audit. The update-signing key off the development machine and remote updates back on. Signed Windows builds and the wallet in the Chrome Web Store.'],
  ['Planned', 'Later', 'Swap and a verified token list on mainnet under multisig governance. A bridge with independent validators. Compact blocks for heavy traffic.'],
];
const SHOTS = [['w_home', 'Your balance, your tokens and the latest blocks.'], ['w_send', 'Send with three fee levels.'], ['w_confirm', 'Check everything before you sign.'], ['w_receive', 'Receive with a QR code.'], ['w_tx', 'Every payment, step by step.'], ['w_nodes', 'Pick a node, or use your own.'], ['w_dark', 'Light or dark.']];
const WINS = [['app-wallet', 'Wallet and network overview'], ['app-mining', 'Mining in the app'], ['app-node', 'The node in the app'], ['app-explorer', 'The Explorer in the app']];
// Quinvium Browser: the buttons at the top of its page, then the pictures under the features (img/b_<name>.webp, 1600 x 1000,
// taken from the browser itself with data of the live network).
const BROWSER_OS = [[/macOS-arm64\.zip$/, 'macOS, Apple silicon'], [/macOS-x64\.zip$/, 'macOS, Intel'], [/Windows-x64\.zip$/, 'Windows']];
const BSHOTS = [['b_wallet', 'The wallet opens beside the page.'], ['b_settings', 'Connection, languages and updates in Settings.'], ['b_history', 'Bookmarks and history stay on your computer.']];

/**
 * The macros of pages/*.html: {{name}} or {{name:argument}}. `dl` is downloads.json, `br` browser.json (Quinvium Browser,
 * released under its own browser-v tags), `wp` the rendered whitepaper, `blog` the latest posts.
 */
export function macros({ dl, br, wp, blog = '' }) {
  const S = STOPS.map((_, k) => 3.5 + 9 * k);
  const base = `${GITHUB}/releases/download/v${dl.version}/`;
  const item = (re) => dl.items.find((x) => re.test(x.file));
  const mac = item(/macOS/), win = item(/Windows-x64\.exe$/), node = item(/Node-[\d.]+\.tar\.gz$/);
  const bbase = `${GITHUB}/releases/download/browser-v${br.version}/`;
  const bitem = (re) => br.items.find((x) => re.test(x.file)) ?? (() => { throw new Error(`browser.json has no file like ${re}`); })();
  const dlrow = (x, at) => (/Wallet-Chrome/.test(x.file)
    ? `<li><div><b>${x.title}</b><p>${x.platform}</p></div><p>A browser wallet for Quinvium apps. Install it from the Chrome Web Store.</p><span class="sha mono" translate="no"></span><a class="btn t" href="${CHROME_STORE}" rel="noopener">Chrome Web Store</a></li>`
    : `<li><div><b>${x.title}</b><p>${x.platform}</p></div><p>${x.desc}</p><span class="sha mono" translate="no">SHA-256 ${x.sha256.slice(0, 8)}…${copy(x.sha256)}</span><a class="btn t" href="${at}${x.file}">${x.size}</a></li>`);
  const plain = {
    ver: dl.version,
    blog,
    cpb: `<button class="cp" type="button" data-copy-pre aria-label="Copy" data-copied="Copied">${icon('copy')}</button>`,
    ring: MARK_RING, tail: MARK_TAIL,
    wplead: `A programmable proof-of-work network for GPU miners. Version ${wp.version}, ${wp.date}.`,
    toc: wp.toc.map(([id, t]) => `<a href="#${id}">${t}</a>`).join(''),
    paper: wp.html,
    tries: TRIES.map(([a, b]) => `<div class="try"><p><span>${a}</span></p><div><b>Rejected.</b> ${b}</div></div>`).join(''),
    ticks: '<i></i>'.repeat(TRIES.length),
    world: '<div class="r0"></div>'
      + S.map((x, k) => `<img class="rl" src="/img/rl${k}.webp" alt="" data-x="${x - 4.5}"><img class="st" src="/img/st${k}.webp" alt="" data-x="${x - 4.5}" data-at="${x}">`).join('')
      + `<img class="rl" src="/img/rl7.webp" alt="" data-x="${S[6] + 4.5}"><img class="st" src="/img/st7.webp" alt="" data-x="${S[6] + 4.5}" data-at="${S[6] + 9}">`
      + STOPS.map(([d, t, p], k) => `<div class="tx" data-at="${S[k]}"><p class="k">${d}</p><h2>${t}</h2><p>${p}</p></div>`).join(''),
    shots: SHOTS.map(([n, c]) => `<figure><div class="ph"><img src="/img/${n}.webp" alt="" loading="lazy"></div><figcaption>${c}</figcaption></figure>`).join(''),
    comb: PREDEPLOYS.map(([, n, , k], i) => `<button type="button" data-i="${i}">${icon(k)}<span>${n}</span></button>`).join(''),
    combdesc: PREDEPLOYS.map(([, , d], i) => `<p class="cd" data-i="${i}"${i ? ' hidden' : ''}>${d}</p>`).join(''),
    tools: PREDEPLOYS.map(([, n], i) => `<button type="button" data-i="${i}">${n}${i < PREDEPLOYS.length - 1 ? ',' : '.'}</button>`).join(' '),
    tooldesc: PREDEPLOYS.map(([, , d], i) => `<p class="dd" data-i="${i}"${i ? ' hidden' : ''}>${d}</p>`).join(''),
    wins: WINS.map(([n, c], i) => `<img src="/screens/${n}.jpg" alt="${c}"${i ? ' loading="lazy"' : ' class="on"'}>`).join(''),
    dlhero: `<div class="row"><a class="btn t" id="dl1" href="${base}${mac.file}">Download for macOS</a><a class="btn o" href="#all">All downloads</a></div>`
      + `<div class="req" id="dl2" data-mac="${base}${mac.file}" data-win="${base}${win.file}" data-node="${base}${node.file}"><p data-os="mac">Version ${dl.version} <span class="sz" translate="no">· ${mac.size} ·</span> macOS 13 or later</p>`
      + `<p data-os="win" hidden>Version ${dl.version} <span class="sz" translate="no">· ${win.size} ·</span> Windows 10 or 11, 64-bit</p>`
      + `<p data-os="node" hidden>Version ${dl.version} <span class="sz" translate="no">· ${node.size} ·</span> Any system with Node.js 24</p>`
      + '<p data-os="phone" hidden>The app is for macOS and Windows. The phone wallet is not in the stores yet.</p>'
      + '<p hidden data-label="win">Download for Windows</p><p hidden data-label="node">Download the node</p><p hidden data-label="phone">About the phone wallet</p></div>',
    dls: dl.items.map((x) => dlrow(x, base)).join(''),
    bver: br.version,
    bhero: `<div class="row">${BROWSER_OS.map(([re, t]) => `<a class="btn t" href="${bbase}${bitem(re).file}">${t}</a>`).join('')}</div>`
      + `<p class="req">Version ${br.version}, free. macOS 13 or later, Windows 10 or 11, 64-bit.</p>`
      + '<p class="req">Which Mac? Open About This Mac in the Apple menu: a Chip line means Apple silicon, a Processor line means Intel.</p>',
    bdls: br.items.map((x) => dlrow(x, bbase)).join(''),
    bshots: BSHOTS.map(([n, c]) => `<figure><div class="bw"><img src="/img/${n}.webp" alt="" width="1600" height="1000" loading="lazy"></div><figcaption>${c}</figcaption></figure>`).join(''),
    addr: PREDEPLOYS.map(([a, n]) => `<li><b>${n}</b><span class="mono">${a}</span>${copy(a)}</li>`).join('')
      + `<li><b>Proof-of-work check</b><span class="mono">0x0000000000000000000000000000000000000100</span>${copy('0x0000000000000000000000000000000000000100')}</li>`,
  };
  const net = (a) => {
    const [cid, cur, rpc, ws, ex, seed] = a.split('|');
    const row = (k, v, c = true) => `<div><b>${k}</b><span class="mono">${v}${c ? ` ${copy(v)}` : ''}</span></div>`;
    return row('Chain ID', cid) + `<div><b>Currency</b><span class="body">${cur}</span></div>` + row('RPC', rpc) + row('WebSocket', ws)
      + `<div><b>Explorer</b><span class="mono"><a class="u" href="https://${ex}">${ex}</a></span></div>` + row('P2P seed', seed);
  };
  return (name) => {
    if (name in plain) return plain[name];
    const [k, ...rest] = name.split(':');
    const arg = rest.join(':');
    if (k === 'cp') return copy(arg);
    if (k === 'ic') return icon(arg);
    if (k === 'net') return net(arg);
    if (k === 'q') { const [q, a] = arg.split('|'); return `<details><summary>${q}</summary><p>${a}</p></details>`; }
    if (k === 'next') { const [slug, kick, t] = arg.split(':'); return `<section class="cw nextsec"><div class="wrap"><a class="next" href="/${slug}/"><span>${kick}</span><b>${t}</b></a></div></section>`; }
    throw new Error(`unknown macro {{${name}}}`);
  };
}

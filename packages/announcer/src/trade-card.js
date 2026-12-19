// The picture of a completed P2P trade for Telegram and Discord: an SVG built here and turned into a PNG in memory
// (src/trade-png.js). Nothing is written anywhere; the bytes go out with the message and are gone after it.

export const CARD_W = 1200;
export const CARD_H = 630;

const LOGO = 'M26.33 36.92L28.75 39.63L37.24 48.48L46.52 58.68L58.57 58.68L46.87 45.48L40.38 38.28L39.46 37.49L38.88 37.14L38.03 36.92L30.54 36.92L30.47 36.85L30.32 36.92L28.9 36.92L28.83 36.85L28.68 36.92ZM32.39 2.75L30.75 2.75L30.04 2.89L29.04 3.18L28.04 3.68L18.55 9.88L8.64 16.59L7.71 17.23L7.21 17.8L6.57 18.66L5.78 20.16L5.64 20.73L5.43 21.8L5.43 42.42L5.71 43.99L6.35 45.55L6.99 46.41L8.28 47.7L15.34 52.4L27.4 60.39L28.54 60.96L29.9 61.25L32.04 61.18L32.89 60.96L34.1 60.39L41.31 55.19L35.82 49.05L35.6 49.12L32.61 51.26L31.82 51.69L31.46 51.83L30.47 51.83L29.61 51.48L21.26 45.77L15.98 42.27L15.27 41.49L14.84 40.63L14.56 39.56L14.56 25.15L14.7 24.51L15.06 23.65L15.34 23.3L16.2 22.44L26.33 15.73L30.39 13.02L31.39 12.74L31.82 12.74L32.61 12.95L34.89 14.38L38.6 16.95L46.09 21.94L47.37 23.08L47.73 23.8L47.94 24.87L47.94 40.2L47.73 41.42L47.37 42.13L46.52 42.92L51.94 48.98L52.08 49.19L52.23 49.19L54.51 47.62L55.36 46.98L55.94 46.41L56.86 44.98L57.15 44.2L57.43 42.7L57.43 21.8L57.22 20.59L56.93 19.66L56.36 18.59L55.79 17.8L54.94 16.95L53.22 15.73L38.88 6.1L34.68 3.46L33.82 3.04Z';
const HONEY = '#FFCD02';
const USDT = '#26A17B';
/** Width of the "Trade completed" label: room for the tick and the words with a margin on both sides. */
const PILL = 300;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** A token amount from its smallest units, with at most `digits` decimals. */
const amount = (v, decimals, digits) => {
  const cut = BigInt(Math.max(0, decimals - 8));
  return (Number(BigInt(v) / 10n ** cut) / 10 ** (decimals - Number(cut))).toLocaleString('en-US', { maximumFractionDigits: digits });
};
const when = (unix) => {
  const d = new Date(unix * 1000);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
};
/** Font size that keeps a line of `chars` characters within `width` (Sora is about 0.62 em a character). */
const fit = (chars, width, max) => Math.min(max, Math.floor(width / (chars * 0.62)));

/** A faint honeycomb over the whole right side that fades out towards the middle. */
function honeycomb() {
  const r = 34;
  const w = Math.sqrt(3) * r;
  const cells = [];
  for (let row = 0; row * r * 1.5 < CARD_H + r * 2; row++) {
    for (let col = 0; col * w < 720; col++) {
      const x = 520 + col * w + (row % 2 ? w / 2 : 0);
      const y = -10 + row * r * 1.5;
      const fade = Math.min(1, Math.max(0, (x - 560) / 600)) ** 1.6;
      if (fade <= 0.02) continue;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        return `${(x + (r - 3) * Math.cos(a)).toFixed(1)},${(y + (r - 3) * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
      cells.push(`<polygon points="${pts}" fill="none" stroke="${HONEY}" stroke-opacity="${(fade * 0.2).toFixed(3)}" stroke-width="2"/>`);
    }
  }
  return cells.join('');
}

/**
 * The SVG of one completed trade (the "p2p-trade" event of src/p2p.js plus the block time).
 * @param {{id:number, qu:string, other:string, symbol:string, decimals:number, network:string, hash?:string, time?:number}} d
 */
export function tradeCardSvg(d) {
  const qu = amount(d.qu, 18, 4);
  const other = amount(d.other, d.decimals, 4);
  const price = amount((BigInt(d.other) * 10n ** 18n) / BigInt(d.qu || 1), d.decimals, 6);
  const big = fit(Math.max(qu.length + 3, other.length + 1 + d.symbol.length), 400, 78);
  const hash = d.hash ? `${d.hash.slice(0, 12)}…${d.hash.slice(-10)}` : '';
  const stat = (x, label, value) => `<text x="${x}" y="470" class="label">${esc(label)}</text><text x="${x}" y="508" class="stat">${esc(value)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E1117"/><stop offset="1" stop-color="#05070A"/></linearGradient>
  <radialGradient id="glow" cx="0.22" cy="0.55" r="0.5"><stop offset="0" stop-color="${HONEY}" stop-opacity="0.10"/><stop offset="1" stop-color="${HONEY}" stop-opacity="0"/></radialGradient>
  <style>
    text { font-family: Sora, 'IBM Plex Sans', sans-serif; fill: #F4F5F7; }
    .label { font-family: 'IBM Plex Sans', sans-serif; font-size: 22px; fill: #8A93A3; letter-spacing: 0.5px; }
    .stat { font-size: 30px; font-weight: 600; }
    .mono { font-family: 'IBM Plex Mono', monospace; font-size: 22px; fill: #AEB6C4; }
  </style>
</defs>
<rect width="${CARD_W}" height="${CARD_H}" fill="url(#bg)"/>
<rect width="${CARD_W}" height="${CARD_H}" fill="url(#glow)"/>
${honeycomb()}

<path d="${LOGO}" fill="${HONEY}" transform="translate(64 52) scale(0.86)"/>
<text x="134" y="94" font-size="34" font-weight="600">Quinvium <tspan fill="${HONEY}">P2P</tspan></text>

<rect x="${CARD_W - 64 - PILL}" y="56" width="${PILL}" height="52" rx="26" fill="${USDT}" fill-opacity="0.18"/>
<path d="M${CARD_W - 64 - PILL + 26} 82 l9 9 l17 -19" fill="none" stroke="#3DDC97" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<text x="${CARD_W - 64 - PILL + 64}" y="90" font-size="23" font-weight="600" fill="#3DDC97" style="fill:#3DDC97">Trade completed</text>

<g transform="translate(64 196)">
  <rect width="480" height="190" rx="24" fill="#FFFFFF" fill-opacity="0.05"/>
  <circle cx="58" cy="58" r="26" fill="${HONEY}"/><path d="${LOGO}" fill="#0B0E14" transform="translate(40 40) scale(0.56)"/>
  <text x="100" y="67" class="label">Sold</text>
  <text x="32" y="${150}" font-size="${big}" font-weight="600">${esc(qu)} <tspan fill="${HONEY}">QU</tspan></text>
</g>
<g transform="translate(600 291)">
  <circle r="40" fill="#1A1E26"/>
  <path d="M-16 -8 h30 l-9 -9 M16 8 h-30 l9 9" fill="none" stroke="${HONEY}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</g>
<g transform="translate(656 196)">
  <rect width="480" height="190" rx="24" fill="#FFFFFF" fill-opacity="0.05"/>
  <circle cx="58" cy="58" r="26" fill="${USDT}"/>
  <path d="M46 47 h24 M58 47 v26 M47 56 q11 6 22 0" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>
  <text x="100" y="67" class="label">Paid on ${esc(d.network)}</text>
  <text x="32" y="${150}" font-size="${big}" font-weight="600">${esc(other)} <tspan fill="#3DDC97">${esc(d.symbol)}</tspan></text>
</g>

${stat(64, 'Price', `${price} ${d.symbol} / QU`)}
${stat(470, 'Trade', `#${d.id}`)}
${stat(640, 'Time', d.time ? when(d.time) : '—')}

<text x="64" y="594" class="mono">${hash ? `tx ${esc(hash)}` : ''}</text>
<text x="${CARD_W - 64}" y="594" text-anchor="end" font-size="22" fill="#AEB6C4" style="fill:#AEB6C4">explorer.quinvium.com/p2p</text>
</svg>`;
}

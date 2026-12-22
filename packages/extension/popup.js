// Wallet user interface and approval windows. The source language of texts is English; translations are in i18n.js.
const app = document.getElementById('app');
const _ = window.AetherI18n.t;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const call = (cmd, args = {}) => new Promise((resolve, reject) => {
  chrome.runtime.sendMessage({ cmd, ...args }, (r) => {
    if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
    else if (r?.error) reject(new Error(_(r.error)));
    else resolve(r?.result);
  });
});
const short = (a) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : '');
const decimal = (text) => window.AetherI18n.decimal(text);
const aet = (hex) => {
  const v = ethers.formatEther(hex ?? 0);
  const [w, f = ''] = v.split('.');
  return f === '0' ? w : decimal(`${w}.${f.slice(0, 6)}`);
};
const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="0" y="0" width="64" height="64" rx="14.4" fill="#0B1622"/><path transform="translate(7.13 7.13) scale(0.78)" d="M26.33 36.92L28.75 39.63L37.24 48.48L46.52 58.68L58.57 58.68L46.87 45.48L40.38 38.28L39.46 37.49L38.88 37.14L38.03 36.92L30.54 36.92L30.47 36.85L30.32 36.92L28.9 36.92L28.83 36.85L28.68 36.92ZM32.39 2.75L30.75 2.75L30.04 2.89L29.04 3.18L28.04 3.68L18.55 9.88L8.64 16.59L7.71 17.23L7.21 17.8L6.57 18.66L5.78 20.16L5.64 20.73L5.43 21.8L5.43 42.42L5.71 43.99L6.35 45.55L6.99 46.41L8.28 47.7L15.34 52.4L27.4 60.39L28.54 60.96L29.9 61.25L32.04 61.18L32.89 60.96L34.1 60.39L41.31 55.19L35.82 49.05L35.6 49.12L32.61 51.26L31.82 51.69L31.46 51.83L30.47 51.83L29.61 51.48L21.26 45.77L15.98 42.27L15.27 41.49L14.84 40.63L14.56 39.56L14.56 25.15L14.7 24.51L15.06 23.65L15.34 23.3L16.2 22.44L26.33 15.73L30.39 13.02L31.39 12.74L31.82 12.74L32.61 12.95L34.89 14.38L38.6 16.95L46.09 21.94L47.37 23.08L47.73 23.8L47.94 24.87L47.94 40.2L47.73 41.42L47.37 42.13L46.52 42.92L51.94 48.98L52.08 49.19L52.23 49.19L54.51 47.62L55.36 46.98L55.94 46.41L56.86 44.98L57.15 44.2L57.43 42.7L57.43 21.8L57.22 20.59L56.93 19.66L56.36 18.59L55.79 17.8L54.94 16.95L53.22 15.73L38.88 6.1L34.68 3.46L33.82 3.04Z" fill="#FFCD02"/></svg>';
const COIN = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#FFCD02"/><path fill="#0B1622" d="M28.19 35.31L29.82 37.13L35.52 43.07L41.75 49.92L49.85 49.92L41.99 41.06L37.63 36.22L37.01 35.69L36.62 35.45L36.05 35.31L31.02 35.31L30.97 35.26L30.87 35.31L29.92 35.31L29.87 35.26L29.77 35.31ZM32.26 12.35L31.16 12.35L30.68 12.45L30.01 12.64L29.34 12.97L22.97 17.14L16.3 21.65L15.68 22.08L15.35 22.46L14.91 23.04L14.39 24.04L14.29 24.43L14.15 25.15L14.15 39L14.34 40.05L14.77 41.11L15.2 41.68L16.06 42.54L20.81 45.71L28.91 51.07L29.68 51.46L30.59 51.65L32.02 51.6L32.6 51.46L33.41 51.07L38.25 47.58L34.56 43.45L34.42 43.5L32.41 44.94L31.88 45.23L31.64 45.32L30.97 45.32L30.39 45.08L24.79 41.25L21.24 38.9L20.76 38.37L20.47 37.8L20.28 37.08L20.28 27.4L20.38 26.97L20.62 26.39L20.81 26.15L21.38 25.58L28.19 21.07L30.92 19.25L31.59 19.06L31.88 19.06L32.41 19.2L33.94 20.16L36.43 21.89L41.47 25.24L42.33 26.01L42.57 26.49L42.71 27.21L42.71 37.51L42.57 38.33L42.33 38.81L41.75 39.33L45.4 43.41L45.49 43.55L45.59 43.55L47.12 42.5L47.7 42.06L48.08 41.68L48.7 40.72L48.89 40.2L49.09 39.19L49.09 25.15L48.94 24.33L48.75 23.71L48.37 22.99L47.98 22.46L47.41 21.89L46.26 21.07L36.62 14.6L33.8 12.83L33.22 12.54Z"/></svg>';
const brand = `<div class="brand"><div class="logo">${LOGO}</div><div><strong>Quinvium Wallet</strong></div></div>`;
const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2.500"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.1a2 2 0 1 1-2.900 2.900l-.1-.1a1.700 1.700 0 0 0-2.900 1.200V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-2.900-1.200l-.1.1a2 2 0 1 1-2.900-2.900l.1-.1a1.700 1.700 0 0 0-1.200-2.900H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.200-2.900l-.1-.1a2 2 0 1 1 2.900-2.900l.1.1a1.700 1.700 0 0 0 1.800.3h.1a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 2.900 1.200l.1-.1a2 2 0 1 1 2.900 2.900l-.1.1a1.700 1.700 0 0 0-.3 1.800v.1a1.700 1.700 0 0 0 1.500 1h.1a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/>'),
  send: svg('<path d="M7 17 17 7M8 7h9v9"/>'),
  deposit: svg('<path d="M17 7 7 17M16 17H7V8"/>'),
  chev: svg('<path d="m7 10 5 5 5-5"/>'),
  check: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  key: svg('<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4"/>'),
  coin: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v10M9 10h6"/>'),
  swap: svg('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
  bridge: svg('<path d="M3 17h18M5 17V9M19 17V9M5 11c3 0 5-3 7-3s4 3 7 3M12 8v9"/>'),
  news: svg('<path d="M4 5h12v14H6a2 2 0 0 1-2-2zM16 9h4v8a2 2 0 0 1-4 0M7 9h6M7 13h6"/>'),
  p2p: svg('<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20c0-3 2-5 5-5s5 2 5 5M12 20c0-3 2-5 5-5s5 2 5 5"/>'),
};

/** A coloured square derived from the address, so accounts can be told apart at first glance. */
const avatar = (a, cls = '') => {
  const h1 = parseInt(String(a).slice(2, 8), 16) % 360;
  const h2 = parseInt(String(a).slice(-6), 16) % 360;
  return `<i class="avatar ${cls}" style="background:linear-gradient(135deg, hsl(${h1} 55% 52%) 50%, hsl(${h2} 55% 40%) 50%)"></i>`;
};
const accountName = (a) => a?.name ?? _('Account {n}', { n: a?.number ?? 1 });
/** Subpage header: the back arrow is always in the same place. */
const screenHead = (title) => `<header class="screen-head"><button class="icon" id="back" aria-label="${_('Back')}" title="${_('Back')}">${ICONS.back}</button><h1>${title}</h1></header>`;
// Slow loading must not overwrite a screen the user has opened in the meantime.
let screenVersion = 0;
const render = (html) => { screenVersion += 1; app.innerHTML = html; };

/**
 * The currency can be shown as QU (tQU, dQU) or with the Quinvium symbol (U+E000 from quinvium-symbol.ttf), chosen in the
 * wallet settings. Only what is shown changes: amounts, transactions and the network stay as they are.
 */
const COIN_KEY = 'quinvium.coin';
let coinSymbol = (() => { try { return localStorage.getItem(COIN_KEY) === 'symbol'; } catch { return false; } })();
const COIN_RE = /(^|[^A-Za-z0-9])([td]?)QU(?![A-Za-z0-9])/g;
function showCoin(root) {
  if (!coinSymbol || !root) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest('input, textarea, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    COIN_RE.lastIndex = 0;
    if (COIN_RE.test(n.data)) n.data = n.data.replace(COIN_RE, '$1$2\uE000');
  }
}
if (typeof MutationObserver === 'function' && app) new MutationObserver(() => showCoin(app)).observe(app, { childList: true, subtree: true, characterData: true });
/** The Chrome extension itself; the Quinvium app and Quinvium Browser run the same screens in their own panes. */
const EXTENSION = !window.desktop && !window.browserWallet;
const $ = (s) => app.querySelector(s);
const on = (s, fn) => $(s)?.addEventListener('click', fn);
function bindForm(sel, fn) {
  $(sel).addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.err');
    if (err) err.textContent = '';
    const button = e.target.querySelector('button[type=submit]');
    if (button) button.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(e.target)));
    } catch (x) {
      const box = $('.err');
      if (box) box.textContent = x.message;
    } finally {
      if (button) button.disabled = false;
    }
  });
}

/** A secret must not stay in the clipboard. The clipboard is cleared after a minute. */
const CLIPBOARD_MS = 60_000;
// A new wallet password: typed, or generated here (20 characters from the crypto random source), shown with the eye
// and copied with the clipboard cleared after a while, like the phrase.
const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+?';
function strongPassword(length = 20) {
  // Rejection sampling keeps every character equally likely.
  const out = [];
  const limit = 256 - (256 % PASSWORD_CHARS.length);
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out.push(PASSWORD_CHARS[b % PASSWORD_CHARS.length]);
    }
  }
  return out.join('');
}
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const passwordFields = () => `<label>${_('Password (at least 10 characters)')}<span class="pw-field"><input type="password" name="p1" minlength="10" required autocomplete="new-password"><button type="button" class="pw-eye" title="${_('Show or hide the password')}" aria-label="${_('Show or hide the password')}">${EYE}</button></span></label>
    <div class="pw-tools"><button type="button" class="link" id="pw-generate">${_('Generate a strong password')}</button><button type="button" class="link" id="pw-copy" hidden>${_('Copy password')}</button></div>
    <label>${_('Repeat password')}<input type="password" name="p2" required autocomplete="new-password"></label>
    <p class="pw-note" hidden>${_('Save the password in your password manager or write it down. Without it you can restore the wallet only from the phrase.')}</p>`;
function bindPasswordFields() {
  const form = $('#f');
  const p1 = form.elements.p1;
  const p2 = form.elements.p2;
  const show = (visible) => { p1.type = visible ? 'text' : 'password'; p2.type = p1.type; };
  form.querySelector('.pw-eye').addEventListener('click', () => show(p1.type === 'password'));
  on('#pw-generate', () => {
    const pw = strongPassword();
    p1.value = pw;
    p2.value = pw;
    show(true);
    $('#pw-copy').hidden = false;
    $('#pw-copy').textContent = _('Copy password');
    form.querySelector('.pw-note').hidden = false;
  });
  on('#pw-copy', () => copySecret($('#pw-copy'), p1.value));
}

async function copySecret(button, text) {
  await navigator.clipboard.writeText(text);
  button.textContent = _('Copied, the clipboard clears in 60 s');
  setTimeout(() => navigator.clipboard.writeText('').catch(() => {}), CLIPBOARD_MS);
}

// ---- poplatky --------------------------------------------------------------------
const gweiText = (wei) => decimal(ethers.formatUnits(wei, 'gwei').replace(/\.0$/, ''));
const coinText = (wei) => decimal(ethers.formatEther(wei).slice(0, 10));
const waitText = (s) => (s < 90 ? _('about {n} s', { n: s }) : _('about {n} min', { n: Math.round(s / 60) }));
const FEE_TIERS = [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']];

/**
 * Fee choice as in Ethereum: three speeds by network state, or custom values in gwei.
 * @returns {{value: () => object|undefined}} the chosen fee, undefined for the page's proposal
 */
function feePicker(box, fees, gas, symbol, suggested, onChange = () => {}) {
  const base = BigInt(fees.baseFee);
  const typical = (tip) => BigInt(gas) * (base + BigInt(tip));
  let selected = suggested ? 'site' : 'normal';
  box.innerHTML = `<div class="fee-picker">
    <div class="row"><b>${_('Fee')}</b><span class="dim">${_('base {n} gwei', { n: gweiText(base) })}${fees.congested ? `, ${_('the network is busy')}` : ''}</span></div>
    <div class="fee-options">
      ${suggested ? `<button type="button" class="fee-option" data-tier="site"><strong>${_('From the site')}</strong><small>${_('suggested by the app')}</small></button>` : ''}
      ${FEE_TIERS.map(([id, label]) => `<button type="button" class="fee-option" data-tier="${id}"><strong>${_(label)}</strong><span>${coinText(typical(fees.tiers[id].tip))} ${esc(symbol)}</span><small>${waitText(fees.tiers[id].seconds)}</small></button>`).join('')}
      <button type="button" class="fee-option" data-tier="custom"><strong>${_('Custom')}</strong><small>${_('in gwei')}</small></button>
    </div>
    <div class="fee-custom hidden">
      <label>${_('Maximum fee (gwei)')}<input name="feeMax" inputmode="decimal" autocomplete="off" value="${gweiText(fees.tiers.normal.maxFee)}"></label>
      <label>${_('Miner tip (gwei)')}<input name="feeTip" inputmode="decimal" autocomplete="off" value="${gweiText(fees.tiers.normal.tip)}"></label>
    </div>
    <div class="warn fee-note"></div>
  </div>`;
  const q = (s) => box.querySelector(s);
  const parse = (name) => {
    const text = q(`[name=${name}]`).value.trim().replace(',', '.');
    if (!/^\d+(\.\d{1,9})?$/.test(text)) throw new Error(_('Enter the fee in gwei, for example 1.5'));
    return ethers.parseUnits(text, 'gwei');
  };
  const read = () => {
    if (selected === 'site') return undefined;
    if (selected !== 'custom') return { maxFeePerGas: fees.tiers[selected].maxFee, maxPriorityFeePerGas: fees.tiers[selected].tip };
    const maxFee = parse('feeMax');
    const tip = parse('feeTip');
    if (tip > maxFee) throw new Error(_('The tip cannot be higher than the maximum fee'));
    return { maxFeePerGas: maxFee.toString(), maxPriorityFeePerGas: tip.toString() };
  };
  const refresh = () => {
    box.querySelectorAll('.fee-option').forEach((b) => b.classList.toggle('selected', b.dataset.tier === selected));
    q('.fee-custom').classList.toggle('hidden', selected !== 'custom');
    let note = '';
    try {
      const fee = read();
      if (fee) {
        const maxFee = BigInt(fee.maxFeePerGas);
        if (maxFee < base) note = _('The maximum fee is below the base fee. The transaction waits until the fee drops.');
        else if (maxFee > base * 100n && maxFee > 100_000_000_000n) note = _('This fee is unusually high, please check it.');
        onChange(fee);
      } else onChange(null);
    } catch (e) { note = e.message; }
    q('.fee-note').textContent = note;
  };
  box.querySelectorAll('.fee-option').forEach((b) => b.addEventListener('click', () => { selected = b.dataset.tier; refresh(); }));
  box.querySelectorAll('input').forEach((i) => i.addEventListener('input', refresh));
  refresh();
  return { value: read };
}

/** After creating a wallet from the approval window, approval continues instead of the main screen. */
let afterSetup = null;

function welcome() {
  render(`${brand}<h1>${_('Your keys, your coins')}</h1><p>${_('The wallet lives only on this device. Nobody else can access it, and nobody can restore it without your phrase.')}</p>
    <button class="primary" id="new">${_('Create a new wallet')}</button><button id="imp">${_('Restore from phrase')}</button><button id="imp-key">${_('Use a private key')}</button>
    ${window.desktop ? `<p class="or-line">${_('Or use a wallet you already have')}</p><button id="ext-browser">MetaMask</button><button id="ext-wc">WalletConnect</button>` : ''}`);
  on('#new', async () => showSeed(await call('newMnemonic')));
  on('#imp', importSeed);
  on('#imp-key', importKeyFirst);
  if (window.desktop) {
    on('#ext-browser', () => window.signInBrowserWallet());
    on('#ext-wc', () => window.signInWalletConnect());
  }
}

/** A wallet from a key only: an account from another app, without a phrase. */
function importKeyFirst() {
  render(`${screenHead(_('Use a private key'))}<p>${_('Paste the private key of the account. It stays encrypted on this device.')}</p>
    <form id="f"><label>${_('Private key')}<input type="password" name="key" required autocomplete="off" spellcheck="false"></label>
    ${passwordFields()}
    <div class="err"></div><button class="primary" type="submit">${_('Finish')}</button></form>`);
  bindPasswordFields();
  bindForm('#f', async (v) => {
    if (v.p1 !== v.p2) throw new Error(_('The passwords do not match'));
    await call('createFromKey', { key: v.key, password: v.p1 });
    await window.onWalletChanged?.();
    (afterSetup ?? main)();
  });
  on('#back', welcome);
}

const seedGrid = (words) => `<div class="seed">${words.map((w, i) => `<span><i>${i + 1}</i>${esc(w)}</span>`).join('')}</div>`;

function showSeed(phrase) {
  render(`${screenHead(_('Recovery phrase'))}<p class="warn">${_('Write it down on paper and keep it safe. Anyone who knows it owns your coins. Never type it into a website or send it to anyone.')}</p>
    ${seedGrid(phrase.split(' '))}
    <button id="copy-seed">${_('Copy phrase')}</button>
    <button class="primary" id="next">${_('I have written it down')}</button>`);
  on('#copy-seed', () => copySecret($('#copy-seed'), phrase));
  on('#next', () => confirmSeed(phrase));
  on('#back', welcome);
}

/** Three random distinct positions from the phrase, different each time, sorted by order. */
function randomPositions(count, total) {
  const order = Array.from(crypto.getRandomValues(new Uint32Array(total)), (v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  return order.slice(0, count).map(([, i]) => i).sort((a, b) => a - b);
}

function confirmSeed(phrase) {
  const words = phrase.split(' ');
  const picks = randomPositions(3, words.length);
  render(`${screenHead(_('Check your phrase'))}<p>${_('Fill in these words to confirm you wrote the phrase down correctly.')}</p>
    <form id="f">${picks.map((i) => `<label>${_('Word no. {n}', { n: i + 1 })}<input name="w${i}" required autocomplete="off" spellcheck="false"></label>`).join('')}
    <div class="err"></div><button class="primary" type="submit">${_('Continue')}</button></form>`);
  bindForm('#f', async (v) => {
    for (const i of picks) if (v[`w${i}`].trim().toLowerCase() !== words[i]) throw new Error(_('Word no. {n} does not match', { n: i + 1 }));
    setPassword(phrase);
  });
  on('#back', () => showSeed(phrase));
}

function setPassword(phrase) {
  render(`<h1>${_('Password')}</h1><p>${_('The password encrypts the wallet on this device. Without the phrase nobody can recover it.')}</p>
    <form id="f">${passwordFields()}
    <div class="err"></div><button class="primary" type="submit">${_('Finish')}</button></form>`);
  bindPasswordFields();
  bindForm('#f', async (v) => {
    if (v.p1 !== v.p2) throw new Error(_('The passwords do not match'));
    await call('create', { phrase, password: v.p1 });
    await window.onWalletChanged?.();
    (afterSetup ?? main)();
  });
}

function importSeed() {
  render(`${screenHead(_('Restore wallet'))}<form id="f"><label>${_('Recovery phrase')}<textarea name="phrase" required autocomplete="off" spellcheck="false"></textarea></label>
    <div class="err"></div><button class="primary" type="submit">${_('Continue')}</button></form>`);
  bindForm('#f', async (v) => {
    const clean = v.phrase.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!ethers.Mnemonic.isValidMnemonic(clean)) throw new Error(_('Invalid recovery phrase'));
    setPassword(clean);
  });
  on('#back', welcome);
}

/**
 * Signing out deletes the encrypted wallet from the device. The coins stay at the address and only the phrase restores them,
 * hence the explicit confirmation. No password is asked, otherwise a forgotten password would block the wallet forever.
 */
async function logoutExternal(back) {
  render(`${screenHead(_('Log out of this wallet?'))}<p>${_('Your coins and keys stay in your wallet. The app only forgets the connection.')}</p><div class="err"></div><button class="danger" id="confirm-out">${_('Log out')}</button>`);
  on('#back', back);
  on('#confirm-out', async () => {
    await call('wipe');
    await window.onWalletRemoved?.();
    welcome();
  });
}

function logoutScreen(back) {
  const word = _('DELETE');
  render(`${screenHead(_('Log out of this wallet?'))}
    <p class="warn">${_('The wallet will be deleted from this device. Your coins stay on your address, but only the recovery phrase can reach them. Without it they are lost forever.')}</p>
    <p>${_('You can then create a new wallet or restore another one from its phrase.')}</p>
    <form id="f"><label>${_('To confirm, type {word}', { word })}<input name="confirm" required autocomplete="off" spellcheck="false"></label>
    <div class="err"></div><button class="danger" type="submit">${_('Log out')}</button></form>`);
  bindForm('#f', async (v) => {
    if (v.confirm.trim() !== word) throw new Error(_('Type {word} in capital letters', { word }));
    await call('wipe');
    await window.onWalletRemoved?.();
    welcome();
  });
  on('#back', back);
}

function unlockScreen(after, offerOther = true) {
  render(`${brand}<h1>${_('Unlock')}</h1><form id="f"><label>${_('Password')}<input type="password" name="password" required autofocus autocomplete="current-password"></label>
    <div class="err"></div><button class="primary" type="submit">${_('Unlock')}</button></form>
    ${offerOther ? `<div class="row quiet-links"><button class="link" id="other">${_('Use a different wallet')}</button></div>` : ''}`);
  bindForm('#f', async (v) => { await call('unlock', { password: v.password }); await window.onWalletChanged?.(); after(); });
  on('#other', () => logoutScreen(() => unlockScreen(after)));
}

/**
 * Balances show as many decimal places as the user chose in the settings (2 by default). The rest is cut off, never
 * rounded up, so the wallet never shows more than the account holds. Amounts of payments and fees keep their precision.
 */
const DECIMALS_KEY = 'quinvium.decimals';
const DECIMAL_CHOICES = [2, 4, 6, 0];   // 0 = all decimal places
let shownDecimals = (() => { try { const n = Number(localStorage.getItem(DECIMALS_KEY) ?? 2); return DECIMAL_CHOICES.includes(n) ? n : 2; } catch { return 2; } })();
/** On the other mainnets a hundredth of a coin can be worth a lot, so their balances always show the small part too. */
let fineBalances = false;
function balanceText(value, decimals = 18) {
  const v = BigInt(value ?? 0);
  const [whole, frac = ''] = ethers.formatUnits(v, decimals).split('.');
  if (!shownDecimals) {
    const rest = frac.replace(/0+$/, '');
    return decimal(rest ? `${whole}.${rest}` : whole);
  }
  if (fineBalances) {
    const rest = frac.slice(0, Number(decimals) === 8 ? 8 : 6).replace(/0+$/, '').padEnd(Math.min(shownDecimals, Number(decimals)), '0');
    if (/[1-9]/.test(whole + rest) || v === 0n) return decimal(rest ? `${whole}.${rest}` : whole);
  }
  const places = Math.min(fineBalances ? 6 : shownDecimals, Number(decimals));
  if (!places) return decimal(whole);
  const cut = frac.slice(0, places).padEnd(places, '0');
  // A small non-zero balance does not look like nothing.
  if (v > 0n && /^-?0$/.test(whole) && /^0+$/.test(cut)) return `< ${decimal(`0.${'0'.repeat(places - 1)}1`)}`;
  return decimal(`${whole}.${cut}`);
}
const coinAmount = (hex, net) => balanceText(hex ?? 0, net?.decimals ?? 18);
/** The main coin of a network: Quinvium has its own mark, the others a drawn letter badge. */
const coinName = (net) => (net.other ? net.coin : 'Quinvium');
const coinIcon = (net) => (net.other ? assetIcon({ token: 'main', symbol: net.symbol }) : COIN);
const unitsText = (value, decimals) => decimal(ethers.formatUnits(value, decimals).replace(decimals > 9 ? /(\.\d{1,6})\d*$/ : /(\.\d{1,9})\d*$/, '$1').replace(/\.0$/, ''));

// Kind of transaction by the called function. Selectors match the network's contracts; a test checks them against their ABI.
const CALL_KINDS = [
  ['transfer(address,uint256)', 'tokenPayment'], ['transferFrom(address,address,uint256)', 'tokenPayment'], ['approve(address,uint256)', 'approval'],
  ['swapExactTokensForTokens(uint256,uint256,address[],address,uint256)', 'swap'], ['swapExactNativeForTokens(uint256,address[],address,uint256)', 'swap'],
  ['swapExactTokensForNative(uint256,uint256,address[],address,uint256)', 'swap'],
  ['addLiquidity((address,address,uint256,uint256,uint256,uint256),address,uint256)', 'liqAdd'], ['addLiquidityNative(address,uint256,uint256,uint256,address,uint256)', 'liqAdd'],
  ['removeLiquidity(address,address,uint256,uint256,uint256,address,uint256)', 'liqRemove'], ['removeLiquidityNative(address,uint256,uint256,uint256,address,uint256)', 'liqRemove'],
  ['send(address,uint256,uint64,bytes)', 'bridge'], ['requestBitcoinDeposit(address)', 'bridge'], ['deposit()', 'wrap'], ['withdraw(uint256)', 'unwrap'],
];
let callKinds = null;
function txKind(a) {
  if (!a.to) return 'deploy';
  if (!a.data || a.data === '0x') return a.to.toLowerCase() === a.from?.toLowerCase() && BigInt(a.value ?? 0) === 0n ? 'cancel' : 'payment';
  callKinds ??= new Map(CALL_KINDS.map(([sig, kind]) => [ethers.id(sig).slice(0, 10), kind]));
  return callKinds.get(a.data.slice(0, 10)) ?? 'call';
}
function txLabel(a) {
  switch (txKind(a)) {
    case 'deploy': return _('Contract deployment');
    case 'payment': return _('Payment');
    case 'cancel': return _('Cancellation');
    case 'tokenPayment': return _('Token payment');
    case 'approval': return _('Token approval');
    case 'swap': return _('Swap');
    case 'liqAdd': return _('Add liquidity');
    case 'liqRemove': return _('Remove liquidity');
    case 'bridge': return _('Bridge transfer');
    case 'wrap': return _('Wrap coin');
    case 'unwrap': return _('Unwrap coin');
    default: return _('Contract call');
  }
}
/** What was sent: for a token its amount and symbol, nothing for a contract call without coins. */
const sentAmount = (a, symbol) => (a.token ? `−${unitsText(a.token.amount, a.token.decimals)} ${esc(a.token.symbol)}` : BigInt(a.value ?? 0) > 0n ? `−${aet(a.value)} ${esc(symbol)}` : '');
/** The app opens the Explorer in its own tab, the extension in a new browser tab. Paths are plain: /tx/…, /address/…, /token/…. */
const canOpenExplorer = (o) => !!window.openExplorer || !!o.network.explorer;
function openInExplorer(o, path) {
  if (window.openExplorer) return window.openExplorer(path);
  // Solana's Explorer shows a token on the same page as any other address.
  if (o.network.explorer) chrome.tabs.create({ url: `${o.network.explorer.replace(/\/$/, '')}${o.network.kind === 'solana' ? path.replace(/^\/token\//, '/address/') : path}` });
  return undefined;
}
const tokenAmount = (a) => balanceText(a.balance, a.decimals);
let walletView = 'assets';

async function main() {
  const version = screenVersion;
  const o = await call('overview');
  fineBalances = !!o.network.other;
  if (EXTENSION) loadNews().catch(() => {});
  if (window.approvalActive?.()) return;   // the app has shown the approval in the meantime; that takes precedence
  const symbol = o.network.symbol;
  const accounts = await call('accounts').catch(() => []);
  if (version !== screenVersion) return;
  const me = accounts[o.selected];
  render(`<header class="wallet-top">
      <button class="account-chip" id="accounts" title="${_('Accounts')}">${avatar(o.account ?? o.address)}<span><strong>${esc(accountName(me))}</strong><small id="addr" title="${esc(o.address ?? '')}">${esc(short(o.address))}</small></span>${ICONS.chev}</button>
      <div class="icon-row">
        <button class="icon" id="copy" title="${_('Copy address')}" aria-label="${_('Copy address')}">${ICONS.copy}</button>
        ${o.external ? '' : `<button class="icon" id="lock" title="${_('Lock wallet')}" aria-label="${_('Lock wallet')}">${ICONS.lock}</button>`}
        <button class="icon" id="settings" title="${_('Wallet settings')}" aria-label="${_('Wallet settings')}">${ICONS.gear}</button>
      </div>
    </header>
    <select id="net" aria-label="${_('Network')}">${networkOptions(o)}</select>
    ${o.online ? '' : window.nodeBusy?.() ? `<p class="warn">${esc(window.nodeBusy())}</p>` : `<p class="err">${_('Node {rpc} is not reachable.', { rpc: esc(o.network.rpc) })}</p>`}
    ${o.address ? '' : `<p class="warn">${_('An account imported from a private key works only on Quinvium and networks like Ethereum')}</p>`}
    <section class="card hero">
      <span class="dim">${_('Balance')}</span>
      <div class="balance" id="balance">${o.balance === null ? '—' : `${coinAmount(o.balance, o.network)} <small>${esc(symbol)}</small>`}</div>
      <div class="quick">
        <button class="quick-btn primary" id="send">${ICONS.send}<span>${_('Send')}</span></button>
        <button class="quick-btn" id="deposit">${ICONS.deposit}<span>${_('Deposit')}</span></button>
        ${window.desktop ? `<button class="quick-btn" id="go-swap">${ICONS.swap}<span>${_('Swap')}</span></button><button class="quick-btn" id="go-bridge">${ICONS.bridge}<span>${_('Bridge')}</span></button>` : ''}
        ${EXTENSION ? `<button class="quick-btn" id="go-news">${ICONS.news}<span>${_('Blog')}</span>${newsBadge()}</button>`
    : `<button class="quick-btn" id="go-p2p">${ICONS.p2p}<span>P2P</span>${!window.desktop && o.p2pTurn ? `<i class="p2p-badge" title="${_(o.p2pTurn === 1 ? 'P2P trade waiting for you' : 'P2P trades waiting for you')}">${o.p2pTurn > 9 ? '9+' : Number(o.p2pTurn)}</i>` : ''}</button>`}
      </div>
    </section>
    <div class="tabs" role="tablist"><button data-view="assets" class="${walletView === 'assets' ? 'active' : ''}">${_('Assets')}</button><button data-view="activity" class="${walletView === 'activity' ? 'active' : ''}">${_('Activity')}</button></div>
    <div id="view"></div><div class="err" id="tx-err"></div>`);
  $('#net').onchange = async (e) => {
    const n = o.networks.find((x) => String(x.chainId) === e.target.value);
    if (n.other && !n.enabled) { networkNotice(n); return; }
    await call('setNetwork', { chainId: n.chainId });
    main();
  };
  if (!o.address) for (const id of ['#send', '#deposit', '#copy']) $(id).disabled = true;
  on('#accounts', () => accountsScreen(o));
  if ($('#lock')) on('#lock', async () => { await call('lock'); start(); });
  on('#copy', async () => { await navigator.clipboard.writeText(o.address); $('#copy').innerHTML = ICONS.check; setTimeout(() => { if ($('#copy')) $('#copy').innerHTML = ICONS.copy; }, 1500); });
  on('#send', () => send(o).catch((e) => { $('#tx-err').textContent = e.message; }));
  on('#deposit', () => deposit(o));
  on('#go-swap', () => window.openAppTab?.('swap'));
  on('#go-bridge', () => window.openAppTab?.('bridge'));
  on('#go-p2p', () => window.openAppTab?.('p2p'));
  on('#go-news', () => newsScreen());
  on('#settings', () => settings(o));
  app.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { walletView = b.dataset.view; app.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('active', x === b)); showView(o); }));
  showView(o);
}

async function showView(o) {
  const box = $('#view');
  const symbol = o.network.symbol;
  if (walletView === 'activity') {
    // The last loaded activity shows immediately; the new one then quietly replaces it. A new block thus does not make the list flicker.
    const key = `${o.network.chainId}:${o.address}`;
    if (feedCache?.key === key) drawActivity(o, box, feedCache.items);
    else box.innerHTML = `<div class="card list"><p class="dim">${_('Loading…')}</p></div>`;
    const feed = await call('activityFeed').catch(() => null);
    if (!$('#view') || walletView !== 'activity' || box !== $('#view')) return;
    const items = feed?.items ?? o.activity.map(localRow);
    feedCache = { key, items };
    drawActivity(o, box, items);
    return;
  }
  const row = (index, icon, title, sub, value) => `<div class="asset asset-open" role="button" tabindex="0" data-asset="${index}" title="${_('Asset detail')}"><span class="asset-icon">${icon}</span><span class="asset-name"><b>${esc(title)}</b><small>${esc(sub)}</small></span><b class="asset-value">${value}</b></div>`;
  box.innerHTML = `<div class="card list">${row(0, coinIcon(o.network), coinName(o.network), symbol, o.balance === null ? '—' : coinAmount(o.balance, o.network))}</div>
    ${EXTENSION && o.network.kind !== 'bitcoin' ? `<button id="add-coin">${ICONS.plus}<span>${_('Add a coin')}</span></button>` : ''}`;
  on('#add-coin', () => addCoinPage(o));
  const bind = (tokens) => box.querySelectorAll('[data-asset]').forEach((el) => {
    const show = () => assetDetail(o, Number(el.dataset.asset), tokens);
    el.addEventListener('click', show);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  });
  bind([]);
  const tokens = await call('assets').catch(() => []);
  if (!tokens.length || !$('#view') || walletView !== 'assets') return;
  $('#view .list').insertAdjacentHTML('beforeend', tokens.map((a, i) => row(i + 1, o.network.other ? assetIcon(a) : ICONS.coin, a.symbol, `${a.verified ? _('Verified') : _('Not verified')} · ${short(a.token)}`, tokenAmount(a))).join(''));
  box.querySelectorAll('[data-asset]:not([data-asset="0"])').forEach((el) => {
    const show = () => assetDetail(o, Number(el.dataset.asset), tokens);
    el.addEventListener('click', show);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  });
}

/** The network's name stands out wherever the wallet names it, so it is always clear where coins go. */
const netName = (name) => `<strong class="net-name">${esc(name)}</strong>`;
/** Detail rows with values already prepared as HTML. */
const detailRows = (rows) => `<div class="kv">${rows.filter(Boolean).map(([k, v]) => `<b>${esc(k)}</b><span>${v}</span>`).join('')}</div>`;
const copyLink = (value, label) => `<button class="link copy-value" data-copy-value="${esc(value)}">${esc(label)}</button>`;
function bindCopies() {
  app.querySelectorAll('[data-copy-value]').forEach((b) => b.addEventListener('click', async () => {
    await navigator.clipboard.writeText(b.dataset.copyValue);
    const before = b.textContent;
    b.textContent = _('Copied');
    setTimeout(() => { b.textContent = before; }, 1500);
  }));
}
const when = (ms) => new Date(ms).toLocaleString(window.AetherI18n.locale?.() ?? undefined);

// ---- aktivita ---------------------------------------------------------------------
const ACT_ICONS = {
  out: ICONS.send, in: ICONS.deposit, swap: ICONS.swap, bridge: ICONS.bridge, approval: ICONS.check, payout: ICONS.coin,
  mining: svg('<path d="M4 20 14 10m-3-5 8 8M7 3c6 0 11 4 14 10-6-3-9-6-14-10Z"/>'),
  liquidity: svg('<path d="M12 3.500c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11Z"/>'),
  contract: svg('<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>'),
  cancel: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
};
const KIND_ICON = {
  payment: 'out', tokenPayment: 'out', received: 'in', swap: 'swap', wrap: 'swap', unwrap: 'swap', liqAdd: 'liquidity', liqRemove: 'liquidity',
  bridge: 'bridge', approval: 'approval', cancel: 'cancel', deploy: 'contract', call: 'contract', payout: 'payout', mining: 'mining',
};
let feedCache = null;
/** An item stored by the wallet in the same shape activityFeed returns. Only for a network without a node index. */
function localRow(a) {
  const value = BigInt(a.value ?? 0);
  return {
    id: a.hash, hash: a.hash, time: a.at, status: a.dropped ? 'dropped' : a.pending ? (a.replacedBy ? 'replaced' : 'pending') : 'ok', from: a.from, to: a.to ?? null,
    value: value.toString(), data: (a.data ?? '0x').slice(0, 10), out: true, nonce: a.nonce, tokenTo: a.token?.to ?? null, local: a,
    legs: a.token ? [{ value: a.token.amount, decimals: a.token.decimals, symbol: a.token.symbol, sign: -1, token: a.token.address }] : value > 0n ? [{ value: value.toString(), decimals: 18, symbol: null, sign: -1 }] : [],
  };
}
/** Kind of item: rewards and payouts by source, sent ones by the called function, the rest are incoming payments. */
const feedKind = (r) => {
  if (r.kind) return r.kind;
  if (r.out) return txKind({ to: r.to, from: r.from, data: r.data, value: r.value });
  // A token transfer without a transaction in the index (older, or sent by someone else): the direction of the transfer decides.
  return r.out === undefined && r.legs.length && r.legs.every((l) => l.sign < 0) ? 'tokenPayment' : 'received';
};
function feedTitle(r) {
  const kind = feedKind(r);
  if (kind === 'payout') return _('Pool payout');
  if (kind === 'mining') return _('Block rewards');
  if (kind === 'received') return _('Received');
  if (kind === 'swap') {
    const [paid, got] = [r.legs.find((l) => l.sign < 0), r.legs.find((l) => l.sign > 0)];
    if (paid && got) return _('Swap {a} → {b}', { a: paid.symbol, b: got.symbol });
  }
  return txLabel({ to: r.to, from: r.from, data: r.data, value: r.value });
}
const locale = () => window.AetherI18n.locale?.() ?? undefined;
const clock = (ms) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
/** Who is on the other side and when. For block rewards the number of blocks, for a payout the pool name. */
function feedSub(r) {
  const kind = feedKind(r);
  let who = '';
  if (kind === 'mining') who = _('{n} blocks', { n: decimal(String(r.blocks)) });
  else if (kind === 'payout') who = r.poolName ?? short(r.pool);
  else if (kind === 'received') who = `${_('From')} ${short(r.out ? r.tokenFrom : r.from ?? r.tokenFrom)}`;
  else if (kind === 'payment' || kind === 'tokenPayment') who = `${_('To')} ${short(r.tokenTo ?? r.to)}`;
  else if (r.to) who = short(r.to);
  return [who, kind === 'mining' ? '' : clock(r.time)].filter(Boolean).join(' · ');
}
const legText = (l, symbol) => `${l.sign > 0 ? '+' : '−'}${l.nft !== undefined ? `#${esc(l.nft)}` : unitsText(l.value, l.decimals)} ${esc(l.symbol ?? symbol)}`;
function dayLabel(ms) {
  const d = new Date(ms);
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 86_400_000);
  if (days === 0) return _('Today');
  if (days === 1) return _('Yesterday');
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}

/** Activity list by day. A pending sent transaction has speed-up and cancel right there. */
function drawActivity(o, box, items) {
  const symbol = o.network.symbol;
  const chip = (r) => (r.status === 'failed' ? `<span class="chip bad">${_('Failed')}</span>` : r.status === 'pending' ? `<span class="chip warn">${_('Waiting for confirmation')}</span>` : '');
  // A replaced transaction only offers the newer one; a failed one is struck through and says the coins stayed on the account.
  const state = (r) => {
    const a = r.local;
    if (r.status === 'dropped') return `<div class="tx-pending"><span class="dim">${_('Did not go through: another transaction with the same number replaced it. Nothing left your account because of it.')}</span></div>`;
    if (r.status !== 'pending' || !a) return r.status === 'replaced' ? `<div class="tx-pending"><span class="dim">${_('Replaced by a newer transaction')}</span></div>` : '';
    // A foreign wallet chooses the nonce itself; a replacement from it would be a second payment. Only it can speed up and cancel.
    if (!a.hash || o.network.sendOnly && a.maxFeePerGas === undefined) return '';
    if (a.external || o.external) return `<div class="tx-pending"><span class="dim">${_('Speed up or cancel this transaction in the wallet that signed it.')}</span></div>`;
    return `<div class="tx-pending"><span class="dim">${_('Waiting for confirmation')}</span><button class="link" data-speed="${esc(a.hash)}">${_('Speed up')}</button><button class="link" data-cancel="${esc(a.hash)}">${_('Cancel')}</button></div>`;
  };
  const rowHtml = (r) => {
    const icon = KIND_ICON[feedKind(r)] ?? 'contract';
    return `<div class="tx tx-open act${r.status === 'dropped' ? ' dropped' : ''}" role="button" tabindex="0" data-open="${esc(r.id)}" title="${_('Transaction detail')}">
      <span class="act-icon act-${icon}">${ACT_ICONS[icon]}</span>
      <div class="tx-main"><b>${esc(feedTitle(r))}</b><span>${esc(feedSub(r))}</span></div>
      <div class="act-legs">${r.legs.map((l) => `<b class="tx-amount${l.sign > 0 ? ' in' : ''}">${legText(l, symbol)}</b>`).join('')}${chip(r)}</div></div>${state(r)}`;
  };
  const groups = [];
  for (const r of items) {
    const label = dayLabel(r.day ?? r.time);
    if (groups.at(-1)?.[0] !== label) groups.push([label, []]);
    groups.at(-1)[1].push(r);
  }
  box.innerHTML = items.length ? groups.map(([label, list]) => `<h2 class="section-title act-day">${esc(label)}</h2><div class="card list">${list.map(rowHtml).join('')}</div>`).join('')
    : `<div class="card list"><p>${_('Nothing yet.')}</p></div>`;
  if (o.network.other && o.network.kind !== 'bitcoin' && o.network.explorer) {
    box.insertAdjacentHTML('beforeend', `<p class="dim">${o.network.kind === 'solana' ? _('Received tokens are not listed here, only in the balance and in the Explorer.') : _('Payments you received are not listed here, only in the balance and in the Explorer.')}</p><button id="feed-explorer">${_('View in Explorer')} ↗</button>`);
    on('#feed-explorer', () => openInExplorer(o, `/address/${o.address}`));
  }
  box.querySelectorAll('[data-open]').forEach((el) => {
    const show = () => activityDetail(o, items.find((r) => r.id === el.dataset.open));
    el.addEventListener('click', show);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  });
  const replace = (hash, cancel) => call('replaceTx', { hash, cancel }).then(main, (e) => { $('#tx-err').textContent = e.message; });
  box.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => replace(b.dataset.speed, false)));
  box.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => replace(b.dataset.cancel, true)));
}

/**
 * Activity item details: status, both sides of a swap, to and from, fee, transaction number and block.
 * For block rewards the day and the block range, for a payout the pool. The link goes to the Explorer: transaction, pool or address.
 */
async function activityDetail(o, item) {
  if (!item) return;
  const r = item.legs ? item : localRow(item);
  const symbol = o.network.symbol;
  const kind = feedKind(r);
  render(`${screenHead(esc(feedTitle(r)))}<div class="wallet-detail" id="detail"><p class="dim">${_('Loading…')}</p></div>`);
  on('#back', main);
  const d = r.hash && kind !== 'mining' ? await call('txDetail', { hash: r.hash }).catch(() => null) : null;
  if (!$('#detail')) return;
  const a = r.local ?? null;
  const status = ['pending', 'dropped', 'replaced'].includes(r.status) && d?.status !== 'ok' && d?.status !== 'failed' ? r.status : (d?.status ?? r.status ?? 'ok');
  const block = d?.blockNumber ?? r.block ?? null;
  const statusText = {
    ok: kind === 'mining' ? _('Confirmed') : block !== null ? _('Confirmed in block {n}', { n: decimal(String(block)) }) : _('Confirmed'),
    failed: _('Failed'),
    dropped: _('Did not go through'),
    pending: _('Waiting for confirmation'),
    replaced: _('Replaced by a newer transaction'),
  }[status];
  const legs = r.legs.length ? r.legs : (d?.token ? [{ value: d.token.amount, decimals: d.token.decimals, symbol: d.token.symbol, sign: -1 }] : []);
  const big = legs.length ? legs.map((l) => `<div class="balance${l.sign > 0 ? ' in' : ''}">${legText(l, symbol).replace(/ (\S+)$/, ' <small>$1</small>')}</div>`).join('') : `<div class="balance">0 <small>${esc(symbol)}</small></div>`;
  const maxFee = a ? BigInt(a.gasLimit ?? 0) * BigInt(a.maxFeePerGas ?? 0) : 0n;
  const paidFee = d?.fee ?? r.fee ?? null;
  const fee = paidFee ? `${o.network.decimals ? unitsText(paidFee, o.network.decimals) : aet(BigInt(paidFee))} ${esc(symbol)}` : maxFee > 0n ? _('at most {value}', { value: `${aet(maxFee)} ${esc(symbol)}` }) : null;
  const note = status === 'failed' ? _('The transaction failed in the block, so nothing was transferred. Only the fee for the gas used was paid.')
    : status === 'dropped' ? _('Did not go through: another transaction with the same number replaced it. Nothing left your account because of it.') : '';
  const pending = status === 'pending' && a && !a.replacedBy && !a.external && !o.external;
  const address = (x) => (x ? copyLink(x, short(x)) : null);
  const rows = kind === 'mining' ? [
    [_('Day'), esc(new Date(r.day).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }))],
    [_('Blocks found'), esc(decimal(String(r.blocks)))],
    [_('Blocks'), `#${esc(decimal(String(r.first)))} – #${esc(decimal(String(r.last)))}`],
    [_('Last block'), esc(when(r.time))],
  ] : [
    [_('Type'), esc(feedTitle(r))],
    kind === 'payout' && [_('Pool'), `${esc(r.poolName ?? '')} ${address(r.pool)}`],
    kind !== 'payout' && (r.tokenTo ?? r.to) && [_('To'), address(r.tokenTo ?? r.to)],
    kind !== 'payout' && r.from && [_('From'), address(r.from)],
    fee && [status === 'ok' || status === 'failed' ? _('Fee paid') : _('Maximum fee'), fee],
    (a?.nonce ?? r.nonce) !== undefined && (a?.nonce ?? r.nonce) !== null && r.out && [_('Transaction number'), esc(String(a?.nonce ?? r.nonce))],
    a?.at && [_('Sent'), esc(when(a.at))],
    (d?.timestamp || (status === 'ok' && r.time)) && [_('Confirmed'), esc(when(d?.timestamp ? d.timestamp * 1000 : r.time))],
    r.hash && [_('Transaction'), copyLink(r.hash, short(r.hash))],
  ];
  const explorerPath = kind === 'mining' ? `/address/${o.address}?tab=mined` : r.hash ? `/tx/${r.hash}` : null;
  $('#detail').innerHTML = `<div class="card hero"><span class="dim ${status === 'ok' ? 'ok' : status === 'pending' ? 'warn' : ''}">${esc(statusText)}</span>${big}</div>
    ${note ? `<p class="dim">${esc(note)}</p>` : ''}
    <div class="card">${detailRows(rows)}</div>
    <div class="err" id="tx-err"></div>
    <div class="stack">
      ${pending ? `<button id="d-speed">${_('Speed up')}</button><button id="d-cancel">${_('Cancel')}</button>` : ''}
      ${kind === 'payout' && canOpenExplorer(o) ? `<button id="d-pool">${_('Open pool in Explorer')}</button>` : ''}
      ${explorerPath && canOpenExplorer(o) ? `<button id="d-explorer">${_('View in Explorer')}</button>` : ''}
    </div>`;
  bindCopies();
  on('#d-explorer', () => openInExplorer(o, explorerPath));
  on('#d-pool', () => openInExplorer(o, `/pool/${r.pool}`));
  const replace = (cancel) => call('replaceTx', { hash: r.hash, cancel }).then(main, (e) => { $('#tx-err').textContent = e.message; });
  on('#d-speed', () => replace(false));
  on('#d-cancel', () => replace(true));
}

/** Asset detail: balance, send, deposit, latest movements and a link to the Explorer. Index 0 is the network coin. */
async function assetDetail(o, index, tokens) {
  const symbol = o.network.symbol;
  const asset = index === 0 ? null : tokens[index - 1];
  if (index !== 0 && !asset) return;
  const title = asset ? asset.symbol : coinName(o.network);
  const balance = asset ? `${tokenAmount(asset)} <small>${esc(asset.symbol)}</small>` : `${o.balance === null ? '—' : coinAmount(o.balance, o.network)} <small>${esc(symbol)}</small>`;
  render(`${screenHead(esc(title))}<div class="wallet-detail"><section class="card hero"><span class="dim">${_('Balance')}</span><div class="balance">${balance}</div>
      <div class="quick"><button class="quick-btn primary" id="a-send">${ICONS.send}<span>${_('Send')}</span></button><button class="quick-btn" id="a-deposit">${ICONS.deposit}<span>${_('Deposit')}</span></button>
      ${window.desktop ? `<button class="quick-btn" id="a-swap">${ICONS.swap}<span>${_('Swap')}</span></button>` : ''}</div></section>
    <div class="card">${detailRows([
      [_('Network'), netName(o.network.name)],
      asset ? [_('Token'), esc(asset.verified ? _('Verified') : _('Not verified'))] : [_('Type'), esc(_('Main coin of the network'))],
      asset?.name && [_('Name'), esc(asset.name)],
      asset && [_('Contract address'), copyLink(asset.token, short(asset.token))],
    ])}</div>
    <h2 class="section-title">${_('Recent movements')}</h2><div class="card list" id="a-history"><p class="dim">${_('Loading…')}</p></div>
    ${canOpenExplorer(o) ? `<button id="a-explorer">${_('View in Explorer')}</button>` : ''}
    ${EXTENSION && asset ? `<button class="danger" id="a-remove">${_('Remove from the list')}</button><p class="dim">${_('The coins stay on your address. You can add this coin again at any time.')}</p>` : ''}</div>`);
  on('#a-remove', async () => { await call('removeCoin', { chainId: o.network.chainId, token: asset.token }); main(); });
  on('#back', main);
  bindCopies();
  on('#a-send', () => send(o, { asset: index }).catch((e) => { $('.err')?.replaceChildren(e.message); }));
  on('#a-deposit', () => deposit(o));
  on('#a-swap', () => window.openAppTab?.('swap'));
  on('#a-explorer', () => openInExplorer(o, asset ? `/token/${asset.token}` : `/address/${o.address}`));
  const history = await call('assetHistory', { token: asset?.token ?? null }).catch(() => null);
  const box = $('#a-history');
  if (!box) return;
  if (!history) { box.innerHTML = `<p class="dim">${_('The history is in the Explorer.')}</p>`; return; }
  const decimals = asset ? asset.decimals : 18;
  const unit = asset ? asset.symbol : symbol;
  box.innerHTML = history.length ? history.map((h) => `<div class="tx tx-open" role="button" tabindex="0" data-hash="${esc(h.hash)}"><div class="tx-main"><b>${h.out ? _('Sent') : _('Received')}</b><span class="mono">${short(h.other)}</span></div><b class="tx-amount ${h.out ? '' : 'in'}">${h.out ? '−' : '+'}${unitsText(h.value, decimals)} ${esc(unit)}</b></div>`).join('') : `<p>${_('Nothing yet.')}</p>`;
  box.querySelectorAll('[data-hash]').forEach((el) => el.addEventListener('click', () => {
    const known = feedCache?.items?.find((r) => r.hash === el.dataset.hash) ?? (o.activity ?? []).find((a) => a.hash === el.dataset.hash);
    if (known) activityDetail(o, known);
    else if (canOpenExplorer(o)) openInExplorer(o, `/tx/${el.dataset.hash}`);
  }));
}

// ---- other networks, coins, public nodes and the blog: the Chrome extension only -------------------------------------
/** The picker: Quinvium networks, the other mainnets, then networks a site added. */
function networkOptions(o) {
  const option = (n) => `<option value="${esc(n.chainId)}" ${n.chainId === o.network.chainId ? 'selected' : ''}>${esc(n.name)}</option>`;
  const others = o.networks.filter((n) => n.other);
  if (!others.length) return o.networks.map(option).join('');
  return `<optgroup label="Quinvium">${o.networks.filter((n) => !n.other).map(option).join('')}</optgroup><optgroup label="${_('Other networks')}">${others.map(option).join('')}</optgroup>`;
}

/**
 * Before the first use of another network: what it can do and who will see the address. Until the user agrees, the
 * wallet asks that network's nodes nothing.
 */
function networkNotice(n) {
  const host = new URL(n.rpc).host;
  render(`${screenHead(esc(n.name))}<div class="card"><p>${_('In this wallet you can receive and send {coin} on {network}. Buying, selling and exchanging is not part of it.', { coin: esc(n.symbol), network: netName(n.name) })}</p>
      <p>${_('Your keys stay on this device. To show your balance and send payments, the wallet asks public nodes run by others ({host}). They see your address on this network and your IP address.', { host: esc(host) })}</p>
      <p class="dim">${_('You can set your own node in the settings.')} <button class="link" id="privacy">${_('Privacy')}</button></p></div>
    <p class="warn">${_('Payments cannot be taken back and the value of coins can fall. Nobody can restore the wallet without your phrase.')}</p>
    <div class="err"></div><button class="primary" id="enable">${_('Turn on {network}', { network: esc(n.name) })}</button>`);
  on('#back', main);
  on('#privacy', () => chrome.tabs.create({ url: 'https://quinvium.com/privacy/' }));
  on('#enable', async () => {
    try { await call('enableNetwork', { chainId: n.chainId }); main(); } catch (e) { $('.err').textContent = e.message; }
  });
}

/** A payment link of Bitcoin or Solana (`bitcoin:bc1…?amount=0.1`), or a plain address. */
function parseOtherPayment(text, chain) {
  const m = new RegExp(`^(?:${chain}:)?([A-Za-z0-9]{26,90})(?:\\?(.*))?$`, 'i').exec(String(text ?? '').trim());
  if (!m) return null;
  const q = new URLSearchParams(m[2] ?? '');
  // A Solana link for a token must not turn into a payment in SOL.
  if (q.get('spl-token')) return { to: m[1] };
  const amount = q.get('amount');
  return { to: /^BC1/.test(m[1]) ? m[1].toLowerCase() : m[1], ...(amount && /^\d+(\.\d+)?$/.test(amount) ? { amount } : {}) };
}

/** Adding a coin: an address (or the name of a known one) is looked up while the user types. */
function addCoinPage(o) {
  render(`${screenHead(_('Add a coin'))}<label>${_('Token address or name')}<input id="coin-q" type="search" autocomplete="off" spellcheck="false" placeholder="0x…"></label>
    <div id="coin-found"><p class="dim">${_('Paste the address of the token. The wallet looks it up on the networks you have turned on.')}</p></div><div class="err"></div>`);
  on('#back', main);
  const input = $('#coin-q');
  const box = $('#coin-found');
  let timer = null;
  let asked = 0;
  const search = async () => {
    const query = input.value.trim();
    asked += 1;
    const turn = asked;
    $('.err').textContent = '';
    if (query.length < 2) { box.innerHTML = ''; return; }
    box.innerHTML = `<p class="dim">${_('Searching…')}</p>`;
    const r = await call('findCoins', { query }).catch(() => ({ items: [], failed: 1, networks: [] }));
    if (turn !== asked || !box.isConnected) return;
    const names = r.networks.map(esc).join(', ');
    box.innerHTML = r.items.length ? `<div class="card list">${r.items.map((c, i) => `<div class="asset coin-row"><span class="asset-icon">${assetIcon(c)}</span><span class="asset-name"><b>${esc(c.symbol)}</b><small>${esc(c.name || short(c.token))}</small><small>${esc(c.network)} · ${esc(short(c.token))}</small></span><button data-coin="${i}">${c.listed ? _('Remove') : _('Add')}</button></div>
        ${c.imitates ? `<div class="alert">${_('This is not the official {symbol}. A token with the same name at another address is usually a fraud.', { symbol: esc(c.symbol) })}</div>` : ''}`).join('')}</div>
        ${r.items.every((c) => c.verified) ? '' : `<p class="dim">${_('Anyone can create a token with any name. Add only a token whose address you have from its own website.')}</p>`}`
      : `<p class="dim">${r.failed ? _('Some networks did not answer. Try again in a moment.') : _('No coin found.')} ${_('Searched: {networks}', { networks: names })}</p>`;
    box.querySelectorAll('[data-coin]').forEach((b) => b.addEventListener('click', async () => {
      const c = r.items[Number(b.dataset.coin)];
      b.disabled = true;
      try { await call(c.listed ? 'removeCoin' : 'addCoin', { chainId: c.chainId, token: c.token }); search(); } catch (e) { $('.err').textContent = e.message; b.disabled = false; }
    }));
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 350); });
  input.focus();
}

/** Every public node of the network, checked one by one, with the automatic choice first. */
async function publicNodePage(o) {
  const { chainId, name } = o.network;
  render(`${screenHead(_('Node for {name}', { name: netName(name) }))}<p class="dim">${_('Loading…')}</p>`);
  on('#back', () => settings(o));
  const version = screenVersion;
  const d = await call('publicNodes', { chainId }).catch(() => ({ own: [], items: [], current: o.network.rpc, automatic: true }));
  if (version !== screenVersion) return;
  const community = d.items.filter((u) => !d.own.includes(u));
  const row = (u) => `<button type="button" class="choice node-row${!d.automatic && u === d.current ? ' on' : ''}" data-node="${esc(u)}"><span><b class="mono">${esc(new URL(u).host)}</b><small data-state>${_('Checking…')}</small></span>${!d.automatic && u === d.current ? ICONS.check : ''}</button>`;
  render(`${screenHead(_('Node for {name}', { name: netName(name) }))}
    <div class="card list choice-list"><button type="button" class="choice${d.automatic ? ' on' : ''}" id="node-auto"><span><b>${_('Automatic (recommended)')}</b><small>${_('Another public node takes over when one does not answer.')}</small></span>${d.automatic ? ICONS.check : ''}</button></div>
    ${d.own.length ? `<h2 class="section-title">${_('Project nodes')}</h2><div class="card list choice-list">${d.own.map(row).join('')}</div>` : ''}
    <h2 class="section-title">${_('Community nodes')} (${community.length})</h2>
    ${community.length ? `<div class="card list choice-list">${community.map(row).join('')}</div>` : `<p class="dim">${_('None right now.')}</p>`}
    <p class="dim">${_('Community nodes are run by volunteers. They see your address and IP address, but they can never move your coins.')}</p>
    <button id="node-share">${_('Add my node to the list')} ↗</button>
    <h2 class="section-title">${_('Your own node')}</h2>
    <div class="card"><form id="r"><label>${_('RPC address')}<input name="rpc" value="${esc(d.automatic || d.items.includes(d.current) ? '' : d.current)}" placeholder="https://" required spellcheck="false"></label><div class="err"></div><button type="submit">${_('Save')}</button></form></div>`);
  on('#back', () => settings(o));
  on('#node-share', () => chrome.tabs.create({ url: 'https://github.com/Lakylife/quinvium/blob/main/docs/RUNNING-A-PUBLIC-NODE.md#get-your-node-listed' }));
  const use = async (rpc, asCommunity) => {
    $('.err').textContent = '';
    try {
      await call('setRpc', { chainId, rpc, community: asCommunity });
      publicNodePage((await call('overview')));
    } catch (e) { $('.err').textContent = e.message; $('.err').scrollIntoView({ block: 'center' }); }
  };
  on('#node-auto', () => use(d.own[0] ?? o.network.rpc, false));
  bindForm('#r', async (v) => { await call('setRpc', { chainId, rpc: v.rpc.trim() }); main(); });
  const rows = [...app.querySelectorAll('[data-node]')];
  for (const b of rows) b.addEventListener('click', () => use(b.dataset.node, true));
  const results = await Promise.all(rows.map(async (b) => {
    const r = await call('probeNode', { chainId, url: b.dataset.node }).catch(() => ({ ok: false }));
    b.querySelector('[data-state]').textContent = r.ok ? _('Block {n} · {ms} ms', { n: decimal(String(r.block)), ms: r.ms }) : _('Not answering');
    b.classList.toggle('off', !r.ok);
    return r;
  }));
  // A node far behind the others shows an old balance.
  const best = Math.max(0, ...results.map((r) => r.block ?? 0));
  results.forEach((r, i) => { if (r.ok && r.block + 20 < best) rows[i].querySelector('[data-state]').textContent = _('Behind by {n} blocks', { n: best - r.block }); });
}

async function explorerPage(o) {
  const { items, current } = await call('explorers');
  const options = items.map((u) => [u, esc(new URL(u).host)]);
  render(`${screenHead(_('Quinvium Explorer'))}<p class="dim">${_('Both addresses show the same Explorer. Links from the wallet open the one you choose.')}</p>${choiceList('explorer', options, current)}`);
  bindChoices('explorer', options, async (url) => { await call('setExplorer', { url }); explorerPage((await call('overview'))); });
  on('#back', () => settings(o));
}

// The blog of quinvium.com: titles and descriptions from its RSS feed, shown as plain text. An article opens on the website.
const NEWS_FEED = 'https://quinvium.com/blog/feed.xml';
const NEWS_KEY = 'quinvium.blog';
const NEWS_EVERY_MS = 30 * 60_000;
const newsStore = () => { try { return JSON.parse(localStorage.getItem(NEWS_KEY)) ?? {}; } catch { return {}; } };
const saveNews = (d) => { try { localStorage.setItem(NEWS_KEY, JSON.stringify(d)); } catch { /* read again next time */ } };
const newsCount = () => { const { items = [], seen = 0 } = newsStore(); return items.filter((x) => x.time > seen).length; };
const newsBadge = () => { const n = newsCount(); return n ? `<i class="p2p-badge" title="${_('New articles')}">${n > 9 ? '9+' : n}</i>` : ''; };
function parseNews(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('feed');
  return [...doc.querySelectorAll('item')].map((it) => {
    const read = (tag, max) => (it.querySelector(tag)?.textContent ?? '').trim().slice(0, max);
    return { title: read('title', 160), text: read('description', 400), link: read('link', 300), time: Date.parse(read('pubDate', 60)) || 0 };
  }).filter((x) => x.title && x.link.startsWith('https://quinvium.com/blog/')).slice(0, 30);
}
/** Reads the feed at most every half an hour, when the wallet is opened. */
async function loadNews() {
  const old = newsStore();
  if (old.items && Date.now() - old.at < NEWS_EVERY_MS) return old.items;
  const res = await fetch(NEWS_FEED, { signal: AbortSignal.timeout(8000), credentials: 'omit' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const items = parseNews(await res.text());
  // After installing, only articles published from then on count as new.
  saveNews({ at: Date.now(), items, seen: old.seen ?? Math.max(0, ...items.map((x) => x.time)) });
  const button = $('#go-news');
  if (button) { button.querySelector('.p2p-badge')?.remove(); button.insertAdjacentHTML('beforeend', newsBadge()); }
  return items;
}
async function newsScreen() {
  const draw = (items, seen) => {
    render(`${screenHead(_('Blog'))}<div class="news" id="news">${items === null ? `<p class="dim">${_('Loading…')}</p>` : items.length ? items.map((x, i) => `<button class="news-item" data-news="${i}"><small>${esc(new Date(x.time).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }))}${x.time > seen ? ` <em>${_('New')}</em>` : ''}</small><b>${esc(x.title)}</b><span>${esc(x.text)}</span></button>`).join('') : `<p class="dim">${_('The blog could not be loaded. Try again in a moment.')}</p>`}</div>
      <button id="news-all">quinvium.com/blog ↗</button>`);
    on('#back', main);
    on('#news-all', () => chrome.tabs.create({ url: 'https://quinvium.com/blog/' }));
    app.querySelectorAll('[data-news]').forEach((b) => b.addEventListener('click', () => chrome.tabs.create({ url: items[Number(b.dataset.news)].link })));
  };
  const before = newsStore();
  draw(before.items ?? null, before.seen ?? 0);
  const items = await loadNews().catch(() => before.items ?? []);
  if (!$('#news')) return;
  draw(items, newsStore().seen ?? 0);
  if (items.length) saveNews({ ...newsStore(), seen: Math.max(...items.map((x) => x.time)) });
}

function accountsScreen(o) {
  const draw = async () => {
    const list = await call('accounts');
    render(`${screenHead(_('Accounts'))}<div class="card list">${list.map((a) => `<div class="account-row ${a.index === o.selected ? 'selected' : ''}">
        <button class="account-pick" data-index="${a.index}">${avatar(a.address)}<span><b>${esc(accountName(a))}${a.imported ? ` <em>${_('Imported')}</em>` : ''}</b><small class="mono">${esc(short(a.shown === undefined ? a.address : a.shown))}</small></span><b class="asset-value">${a.balance === null ? '—' : coinAmount(a.balance, o.network)}</b>${a.index === o.selected ? ICONS.check : ''}</button>
        <button class="icon" data-rename="${esc(a.address)}" data-name="${esc(a.name ?? '')}" title="${_('Rename')}" aria-label="${_('Rename')}">${ICONS.edit}</button></div>`).join('')}</div>
      <div class="err"></div>
      <div class="stack" ${o.external ? 'hidden' : ''}><button id="more">${ICONS.plus}<span>${_('Add account')}</span></button><button id="add-key">${ICONS.key}<span>${_('Import private key')}</span></button></div>`);
    on('#back', main);
    app.querySelectorAll('[data-index]').forEach((b) => b.addEventListener('click', async () => { await call('selectAccount', { index: Number(b.dataset.index) }); main(); }));
    app.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => renameScreen(b.dataset.rename, b.dataset.name, draw)));
    on('#more', async () => {
      try {
        await call('addAccount');
        main();
      } catch (e) { $('.err').textContent = e.message; }
    });
    on('#add-key', () => importKeyScreen(draw));
  };
  draw();
}

function renameScreen(address, name, back) {
  render(`${screenHead(_('Rename'))}<form id="f"><label>${_('Account name')}<input name="name" maxlength="24" value="${esc(name)}" autocomplete="off"></label><div class="err"></div><button class="primary" type="submit">${_('Save')}</button></form>`);
  bindForm('#f', async (v) => { await call('renameAccount', { address, name: v.name }); back(); });
  on('#back', back);
}

function importKeyScreen(back) {
  render(`${screenHead(_('Import private key'))}<p>${_('Paste the private key of the account. It stays encrypted on this device.')}</p>
    <form id="f"><label>${_('Private key')}<input type="password" name="key" required autocomplete="off" spellcheck="false"></label>
    <label>${_('Wallet password')}<input type="password" name="password" required autocomplete="current-password"></label>
    <div class="err"></div><button class="primary" type="submit">${_('Import')}</button></form>`);
  bindForm('#f', async (v) => { await call('importKey', { key: v.key, password: v.password }); await window.onWalletChanged?.(); main(); });
  on('#back', back);
}

function deposit(o) {
  render(`${screenHead(_('Deposit'))}<div class="card qr-card"><div class="qr">${window.quinviumQr.svg(o.address)}</div>
      <span class="mono" id="deposit-address">${esc(o.address)}</span><button class="primary" id="deposit-copy">${ICONS.copy}<span>${_('Copy address')}</span></button></div>
    <p class="warn">${o.network.other && o.network.kind !== 'bitcoin'
    ? _('Send only coins on {network} to this address. Coins sent on another network can be lost.', { network: esc(o.network.name) })
    : _('Send only {coin} on {network} to this address. Coins sent from another network can be lost.', { coin: esc(o.network.symbol), network: esc(o.network.name) })}</p>
    ${o.path ? `<p class="dim">${_('The same recovery phrase opens this address in other wallets. Path: {path}', { path: esc(o.path) })}</p>` : ''}`);
  on('#back', main);
  on('#deposit-copy', async () => { await navigator.clipboard.writeText(o.address); $('#deposit-copy span').textContent = _('Copied'); });
}

/** A token's icon is drawn from its symbol; the main coin has its own. Foreign logos are not taken over. */
const assetIcon = (a) => (a.token ? `<i class="asset-ic tint-${[...String(a.symbol)].reduce((n, c) => n + c.charCodeAt(0), 0) % 6}">${esc(String(a.symbol).replace(/^t(?=[A-Z])/, '').slice(0, 3))}</i>` : `<i class="asset-ic coin">${COIN}</i>`);
const pickIcon = (a, net) => (a.token || !net.other ? assetIcon(a) : coinIcon(net));
const assetAmount = (a) => `${balanceText(a.balance, a.decimals)} ${a.symbol}`;

/** The first step of sending: what, to whom and how much. The fee and summary come in the next step. */
async function send(o, draft = {}) {
  const tokens = await call('assets').catch(() => []);
  const chain = ['bitcoin', 'solana'].includes(o.network.kind) ? o.network.kind : null;
  const assets = [{ symbol: o.network.symbol, name: o.network.name, decimals: o.network.decimals ?? 18, balance: BigInt(o.balance ?? 0).toString() }, ...tokens];
  let chosen = Math.min(Number(draft.asset ?? 0), assets.length - 1);
  let everything = !!draft.all;   // Max was used: the fee is taken from the amount exactly
  const camera = !!navigator.mediaDevices?.getUserMedia && !!window.desktop;
  render(`${screenHead(_('Send'))}<form id="f" class="send-form">
      <div class="field"><span class="field-label">${_('Asset')}</span><button type="button" class="asset-pick" id="asset-pick" aria-haspopup="listbox"></button></div>
      <div class="asset-sheet" id="asset-sheet" hidden>${assets.length > 5 ? `<input id="asset-search" type="search" autocomplete="off" spellcheck="false" placeholder="${_('Search assets')}">` : ''}<div class="asset-list" role="listbox"></div></div>
      <div class="field"><span class="field-label">${_('Recipient address')}</span><span class="to-row"><input name="to" required autocomplete="off" spellcheck="false" placeholder="${chain === 'bitcoin' ? 'bc1…' : chain ? '' : '0x…'}" value="${esc(draft.to ?? '')}">
        ${camera ? `<button type="button" class="icon" id="scan-camera" title="${_('Scan a QR code with the camera')}" aria-label="${_('Scan a QR code with the camera')}">${svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3.200"/>')}</button>` : ''}
        <button type="button" class="icon" id="scan-image" title="${_('Read a QR code from a photo')}" aria-label="${_('Read a QR code from a photo')}">${svg('<rect x="3" y="5" width="18" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.800"/><path d="m21 16-5-5-8 8"/>')}</button>
        <input type="file" id="scan-file" accept="image/*" hidden></span></div>
      <div class="scanner" id="scanner" hidden><video id="scan-video" playsinline muted></video><span class="scan-frame" aria-hidden="true"></span><button type="button" id="scan-stop">${_('Cancel')}</button></div>
      <div class="field"><span class="field-label">${_('Amount')}</span><span class="amount-row"><input name="value" required inputmode="decimal" autocomplete="off" placeholder="${decimal('0.0')}" value="${esc(draft.value ?? '')}"><span class="amount-unit" id="amount-unit"></span><button type="button" id="max">${_('Max')}</button></span></div>
      <small class="dim" id="available"></small>
      <div class="err"></div><button class="primary" type="submit">${_('Review')}</button></form>`);
  const asset = () => assets[chosen];
  const showAsset = () => {
    const a = asset();
    $('#asset-pick').innerHTML = `${pickIcon(a, o.network)}<span class="asset-txt"><b>${esc(a.symbol)}</b><small>${esc(a.name ?? (a.verified ? _('Verified token') : short(a.token)))}</small></span><span class="asset-bal">${esc(assetAmount(a))}</span>${ICONS.chev}`;
    $('#amount-unit').textContent = a.symbol;
    $('#available').textContent = _('Available: {value}', { value: assetAmount(a) });
  };
  const drawList = (q = '') => {
    const query = q.trim().toLowerCase();
    $('#asset-sheet .asset-list').innerHTML = assets.map((a, i) => ({ a, i }))
      .filter(({ a }) => !query || a.symbol.toLowerCase().includes(query) || (a.token ?? '').toLowerCase().startsWith(query))
      .map(({ a, i }) => `<button type="button" role="option" aria-selected="${i === chosen}" class="asset-row${i === chosen ? ' on' : ''}" data-i="${i}">${pickIcon(a, o.network)}<span class="asset-txt"><b>${esc(a.symbol)}</b><small>${esc(a.name ?? (a.verified ? _('Verified token') : short(a.token)))}</small></span><span class="asset-bal">${esc(balanceText(a.balance, a.decimals))}</span></button>`).join('')
      || `<p class="dim">${_('Nothing found')}</p>`;
  };
  const sheet = $('#asset-sheet');
  on('#asset-pick', () => { sheet.hidden = !sheet.hidden; if (!sheet.hidden) { drawList(); $('#asset-search')?.focus(); } });
  $('#asset-search')?.addEventListener('input', (e) => drawList(e.target.value));
  sheet.addEventListener('click', (e) => {
    const row = e.target.closest('[data-i]');
    if (!row) return;
    chosen = Number(row.dataset.i);
    sheet.hidden = true;
    showAsset();
  });
  showAsset();
  // A scanned code fills in the recipient, and the amount when the payment link carries one.
  const useScan = (text) => {
    const p = chain ? parseOtherPayment(text, chain) : window.quinviumQr.parsePayment(text);
    if (!p) { $('.err').textContent = o.network.other ? _('The QR code does not contain an address of this network.') : _('The QR code does not contain a Quinvium address.'); return; }
    if (p.chainId && BigInt(p.chainId) !== BigInt(o.network.chainId ?? p.chainId)) { $('.err').textContent = _('The QR code is for another network.'); return; }
    $('.err').textContent = '';
    $('[name=to]').value = p.to;
    if (p.wei && !asset().token) $('[name=value]').value = ethers.formatEther(p.wei);
    else if (p.amount) $('[name=value]').value = p.amount;
    $('[name=value]').focus();
  };
  on('#scan-image', () => $('#scan-file').click());
  $('#scan-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await window.quinviumQr.decodeFile(file).catch(() => null);
    if (text) useScan(text); else $('.err').textContent = _('No QR code found in the image.');
  });
  let scanning = null;
  const stopScan = () => { scanning?.stop(); scanning = null; $('#scanner').hidden = true; };
  on('#scan-stop', stopScan);
  on('#scan-camera', async () => {
    $('.err').textContent = '';
    $('#scanner').hidden = false;
    scanning = window.quinviumQr.scanCamera($('#scan-video'));
    try {
      const text = await scanning.result;
      if (text) useScan(text);
    } catch {
      $('.err').textContent = _('The camera is not available. Allow it in the system settings, or read the code from a photo.');
    } finally {
      stopScan();
    }
  });
  $('[name=value]').addEventListener('input', () => { everything = false; });
  on('#max', async () => {
    if (o.network.other && !asset().token) {
      const button = $('#max');
      button.disabled = true;
      try {
        const max = await call('maxAmount', { to: $('[name=to]').value.trim() });
        if ($('#max') !== button) return;
        $('[name=value]').value = max;
        everything = true;
        $('.err').textContent = Number(max) > 0 ? '' : _('There is not enough of the main coin for the network fee');
      } catch (e) { if ($('#max') === button) $('.err').textContent = e.message; } finally { button.disabled = false; }
      return;
    }
    // Enough of the main coin must remain for the fee, so a reserve for an ordinary transfer is subtracted.
    const a = asset();
    const reserve = a.token ? 0n : 21000n * 3n * 10n ** 9n * 3n;
    const left = BigInt(a.balance) - reserve;
    $('[name=value]').value = left > 0n ? ethers.formatUnits(left, a.decimals) : '0';
  });
  bindForm('#f', async (v) => {
    stopScan();
    const a = asset();
    v.asset = chosen;
    const to = v.to.trim();
    const value = v.value.trim().replace(',', '.');
    if (!chain && !ethers.isAddress(to)) throw new Error(_('Invalid recipient address'));
    if (!chain && BigInt(to) === 0n) throw new Error(_('This is the zero address. Anything sent there is lost for good.'));
    if (!chain && a.token && ethers.getAddress(to) === ethers.getAddress(a.token)) throw new Error(_('This is the address of the token contract itself. Tokens sent there are lost for good. Enter the recipient’s address.'));
    let units;
    try { units = ethers.parseUnits(value, a.decimals); } catch { throw new Error(_('Enter an amount')); }
    if (units <= 0n) throw new Error(_('Enter an amount'));
    if (units > BigInt(a.balance)) throw new Error(_('The amount is higher than your balance'));
    const draftNow = { ...v, to, value, all: everything && !a.token };
    await (chain ? reviewOther(o, draftNow, a) : reviewPayment(o, draftNow, a));
  });
  on('#back', main);
}

async function reviewPayment(o, draft, asset) {
  const { gas, fees, known, similar, l1Fee = '0' } = await call('quote', { to: draft.to, value: draft.value, token: asset.token, decimals: asset.decimals });
  const symbol = o.network.symbol;
  // The whole address, never a shortened one: look-alike addresses differ only in the middle.
  render(`${screenHead(_('Review payment'))}<div class="card hero"><span class="dim">${_('You are sending')}</span><div class="balance">${esc(decimal(draft.value))} <small>${esc(asset.symbol)}</small></div></div>
    ${kvRows([[_('From'), short(o.address)], [_('Network'), o.network.name, 'net']])}
    <div class="field"><span class="field-label">${_('To')}</span><div class="card mono">${esc(ethers.getAddress(draft.to))}</div></div>
    ${similar ? lookalikeWarning(similar) : known ? `<p class="ok">${_('You sent to this address before')}</p>` : `<p class="dim">${_('First payment to this address. Compare the whole address with the recipient.')}</p>`}
    <div id="fee-box"></div><div class="row"><span class="dim">${_('Maximum fee')}</span><span id="fee-max"></span></div>
    <div class="err"></div><button class="primary" id="confirm"${similar ? ' disabled' : ''}>${_('Confirm and send')}</button>`);
  $('#lookalike-ok')?.addEventListener('change', (e) => { $('#confirm').disabled = !e.target.checked; });
  const show = (fee) => { $('#fee-max').textContent = `${coinText(BigInt(gas) * BigInt(fee?.maxFeePerGas ?? fees.tiers.normal.maxFee) + BigInt(l1Fee))} ${symbol}`; };
  const picker = feePicker($('#fee-box'), fees, BigInt(gas), symbol, false, show);
  on('#back', () => send(o, draft));
  on('#confirm', async () => {
    const button = $('#confirm');
    button.disabled = true;
    try {
      if (o.external) button.textContent = _('Confirm in your wallet');
      const hash = await call('send', { to: draft.to, value: draft.value, fee: picker.value(), chainId: o.network.chainId, token: asset.token, decimals: asset.decimals, symbol: asset.symbol });
      sentScreen(o, hash);
    } catch (e) {
      $('.err').textContent = e.message;
      button.disabled = false;
    }
  });
}

/** Review on Bitcoin and Solana: the fee is a fixed amount for the whole payment, not a price of gas. */
async function reviewOther(o, draft, asset) {
  const q = await call('quote', { to: draft.to, value: draft.value, token: asset.token, decimals: asset.decimals, all: draft.all });
  const { symbol, decimals } = o.network;
  const shown = (v, d = decimals) => decimal(ethers.formatUnits(v, d).replace(/\.0$/, ''));
  const tiers = FEE_TIERS.filter(([id]) => q.tiers[id]);
  let tier = q.tiers.normal ? 'normal' : tiers[0][0];
  const rent = BigInt(q.rent ?? 0);
  render(`${screenHead(_('Review payment'))}<div class="card hero"><span class="dim">${_('You are sending')}</span><div class="balance" id="r-amount"></div></div>
    ${kvRows([[_('From'), short(o.address)], [_('Network'), o.network.name, 'net']])}
    <div class="field"><span class="field-label">${_('To')}</span><div class="card mono">${esc(draft.to)}</div></div>
    ${q.similar ? lookalikeWarning(q.similar) : q.known ? `<p class="ok">${_('You sent to this address before')}</p>` : `<p class="dim">${_('First payment to this address. Compare the whole address with the recipient.')}</p>`}
    ${tiers.length > 1 ? `<div class="fee-picker"><b>${_('Fee')}</b><div class="fee-options">${tiers.map(([id, label]) => `<button type="button" class="fee-option" data-tier="${id}"><strong>${_(label)}</strong><span>${shown(q.tiers[id].fee)} ${esc(symbol)}</span><small>${waitText(q.tiers[id].seconds)}</small></button>`).join('')}</div></div>` : ''}
    ${rent ? `<p class="dim">${_('The recipient does not have an account for this coin yet. Creating it costs {amount}, included in the fee.', { amount: `${shown(rent)} ${esc(symbol)}` })}</p>` : ''}
    <div class="row"><span class="dim">${_('Fee')}</span><span id="fee-max"></span></div>
    <p class="dim">${_('A sent payment cannot be taken back.')}</p>
    <div class="err"></div><button class="primary" id="confirm"${q.similar ? ' disabled' : ''}>${_('Confirm and send')}</button>`);
  const total = () => BigInt(q.tiers[tier].fee) + rent;
  const draw = () => {
    $('#r-amount').innerHTML = `${esc(shown(q.tiers[tier].value, asset.decimals))} <small>${esc(asset.symbol)}</small>`;
    $('#fee-max').textContent = `${shown(total())} ${symbol}`;
    app.querySelectorAll('.fee-option').forEach((b) => b.classList.toggle('selected', b.dataset.tier === tier));
  };
  draw();
  app.querySelectorAll('.fee-option').forEach((b) => b.addEventListener('click', () => { tier = b.dataset.tier; draw(); }));
  $('#lookalike-ok')?.addEventListener('change', (e) => { $('#confirm').disabled = !e.target.checked; });
  on('#back', () => send(o, draft));
  on('#confirm', async () => {
    const button = $('#confirm');
    button.disabled = true;
    try {
      const { rate, value } = q.tiers[tier];
      const hash = await call('send', { to: draft.to, value: ethers.formatUnits(value, asset.decimals), fee: { rate, max: total().toString() }, chainId: o.network.chainId, token: asset.token });
      sentScreen(o, hash);
    } catch (e) {
      $('.err').textContent = e.message;
      button.disabled = false;
    }
  });
}

/** After sending: the state of the payment instead of its hash. It follows the transaction until it is in a block or the screen is left. */
const SENT_POLL_MS = 3000;
const SENT_POLL_SLOW_MS = 20_000;   // Bitcoin blocks take minutes and its public servers limit requests
function sentScreen(o, hash) {
  render(`<div class="done-screen"><span class="done-mark">${ICONS.check}</span><h1>${_('Payment sent')}</h1><p>${_('It will appear on the receiving address once the network confirms it.')}</p>
    <span class="tx-state pending" id="tx-state" role="status"><i></i><span>${_('Waiting for confirmation')}</span></span><button class="primary" id="finish">${_('Done')}</button>${canOpenExplorer(o) ? `<button id="view-tx">${_('View in Explorer')}</button>` : ''}</div>`);
  const box = $('#tx-state');
  on('#finish', main);
  on('#view-tx', () => openInExplorer(o, `/tx/${hash}`));
  const watch = async () => {
    const d = await call('txDetail', { hash }).catch(() => null);
    if (!box.isConnected) return;
    const status = d?.status ?? 'pending';
    if (status === 'pending') { setTimeout(watch, o.network.kind === 'bitcoin' ? SENT_POLL_SLOW_MS : SENT_POLL_MS); return; }
    box.className = `tx-state ${status}`;
    box.lastElementChild.textContent = status === 'ok' ? (d.blockNumber !== null ? _('Confirmed in block {n}', { n: decimal(String(d.blockNumber)) }) : _('Confirmed'))
      : status === 'failed' ? _('Failed') : _('Did not go through');
    if (status !== 'ok') $('.done-mark')?.classList.add('bad');
  };
  setTimeout(watch, SENT_POLL_MS);
}

/** A secret is shown only after entering the password and disappears again by itself. */
const REVEAL_MS = 60_000;
function revealForm(selector, command, showValue) {
  bindForm(selector, async (v) => {
    const box = $(`${selector}-out`);
    const value = await call(command, { password: v.password });
    box.innerHTML = showValue(value);
    box.querySelector('[data-copy]')?.addEventListener('click', (e) => copySecret(e.target, value));
    $(selector).reset();
    setTimeout(() => { box.innerHTML = ''; }, REVEAL_MS);
  });
}

const LOCK_CHOICES = [15, 30, 60, 240, 720, 1440, 4320, 10080, 43200, 0];
const LOCK_NAMES = { 60: '1 hour', 240: '4 hours', 720: '12 hours', 1440: '1 day', 4320: '3 days', 10080: '7 days', 43200: '30 days' };
const lockText = (m) => (m === 0 ? _('Until I lock it') : LOCK_NAMES[m] ? _(LOCK_NAMES[m]) : _('{n} minutes', { n: m }));
const decimalsText = (n) => (n ? String(n) : _('All'));
const SYMBOL_CHIP = '<span class="coin-glyph" aria-hidden="true">\uE000</span>';

/** One choice per row, the chosen one marked. Rendered by the page, so the Quinvium symbol shows in its own font. */
function choiceList(name, options, current) {
  return `<div class="card list choice-list" role="radiogroup" id="${name}">${options.map(([value, label], i) => `<button type="button" class="choice${value === current ? ' on' : ''}" role="radio" aria-checked="${value === current}" data-i="${i}"><span>${label}</span>${value === current ? ICONS.check : ''}</button>`).join('')}</div>`;
}
function bindChoices(name, options, pick) {
  app.querySelectorAll(`#${name} [data-i]`).forEach((b) => b.addEventListener('click', () => pick(options[Number(b.dataset.i)][0])));
}

/**
 * Settings: a list where every setting has its own page, so each one is easy to find and nothing is mixed together.
 * A page returns to the list; the list returns to the wallet.
 */
async function settings(o) {
  if (o.external) {
    render(`${screenHead(_('Wallet settings'))}<div class="card"><p>${_('Connected through {name}. Keys stay in that wallet.', { name: esc(o.external.name) })}</p><p class="mono">${esc(o.external.address)}</p></div><div class="err"></div><button class="danger" id="logout">${_('Log out')}</button>`);
    on('#back', main);
    on('#logout', () => logoutExternal(() => settings(o)));
    return;
  }
  const version = screenVersion;
  const [sites, lock, explorers] = await Promise.all([call('sites').catch(() => []), window.desktop ? null : call('lockSettings').catch(() => null), EXTENSION ? call('explorers').catch(() => null) : null]);
  if (version !== screenVersion) return;
  const item = (id, title, value) => `<button type="button" class="settings-item" id="${id}"><span class="settings-text"><b>${title}</b>${value ? `<small>${value}</small>` : ''}</span><span class="settings-go" aria-hidden="true">${ICONS.back}</span></button>`;
  const host = (() => { try { return new URL(o.network.rpc).host; } catch { return o.network.rpc; } })();
  render(`${screenHead(_('Wallet settings'))}
    <div class="settings-group card list">
      ${window.desktop ? '' : item('set-language', _('Language'), esc(window.AetherI18n.languages[window.AetherI18n.lang()] ?? ''))}
      ${item('set-coin', _('Show the currency as'), coinSymbol ? SYMBOL_CHIP : 'QU')}
      ${item('set-decimals', _('Decimal places'), esc(decimalsText(shownDecimals)))}
      ${lock ? item('set-lock', _('Lock after inactivity'), esc(lockText(lock.minutes))) : ''}
    </div>
    <div class="settings-group card list">
      ${EXTENSION ? item('set-explorer', _('Quinvium Explorer'), esc(new URL(explorers?.current ?? 'https://explorer.quinvium.com').host)) : ''}
      ${item('set-node', _('Node for {name}', { name: netName(o.network.name) }), esc(host))}
      ${item('set-sites', _('Connected sites'), String(sites.length))}
    </div>
    <div class="settings-group card list">
      ${item('set-phrase', _('Recovery phrase'), '')}
      ${item('set-key', _('Private key'), '')}
    </div>
    <div class="err"></div><button class="danger" id="logout">${_('Log out')}</button>`);
  const back = () => settings(o);
  on('#back', main);
  on('#set-language', () => languagePage(o));
  on('#set-coin', () => coinPage(o));
  on('#set-decimals', () => decimalsPage(o));
  on('#set-lock', () => lockPage(o));
  on('#set-explorer', () => explorerPage(o));
  on('#set-node', () => (EXTENSION && [52401, 52402].includes(o.network.chainId) ? publicNodePage(o) : nodePage(o)));
  on('#set-sites', () => sitesPage(o));
  on('#set-phrase', () => phrasePage(o));
  on('#set-key', () => keyPage(o));
  on('#logout', () => logoutScreen(back));
}

function languagePage(o) {
  const options = Object.entries(window.AetherI18n.languages).map(([code, name]) => [code, esc(name)]);
  render(`${screenHead(_('Language'))}${choiceList('lang', options, window.AetherI18n.lang())}`);
  bindChoices('lang', options, (code) => { window.AetherI18n.setLang(code); languagePage(o); });
  on('#back', () => settings(o));
}

function coinPage(o) {
  const options = [['text', '<b class="coin-choice">QU</b>'], ['symbol', `<b class="coin-choice">${SYMBOL_CHIP}</b><small>${_('Quinvium symbol')}</small>`]];
  render(`${screenHead(_('Show the currency as'))}${choiceList('coin-style', options, coinSymbol ? 'symbol' : 'text')}`);
  bindChoices('coin-style', options, (value) => {
    coinSymbol = value === 'symbol';
    try { localStorage.setItem(COIN_KEY, coinSymbol ? 'symbol' : 'text'); } catch { /* the choice lasts until the window closes */ }
    coinPage(o);
  });
  on('#back', () => settings(o));
}

function decimalsPage(o) {
  const sample = 10759537353688443102140n;   // 10759.53735368844310214, so every choice shows a difference
  const options = DECIMAL_CHOICES.map((n) => { const was = shownDecimals; shownDecimals = n; const text = `${esc(decimalsText(n))}<small class="mono">${esc(balanceText(sample))} ${esc(o.network.symbol)}</small>`; shownDecimals = was; return [n, text]; });
  render(`${screenHead(_('Decimal places'))}<p class="dim">${_('Balances are shortened to this many decimal places. Amounts you send are never rounded.')}</p>${choiceList('decimals', options, shownDecimals)}`);
  bindChoices('decimals', options, (n) => {
    shownDecimals = n;
    try { localStorage.setItem(DECIMALS_KEY, String(n)); } catch { /* the choice lasts until the window closes */ }
    decimalsPage(o);
  });
  on('#back', () => settings(o));
}

async function lockPage(o) {
  const lock = await call('lockSettings');
  const choices = LOCK_CHOICES.includes(lock.minutes) ? LOCK_CHOICES : [...LOCK_CHOICES, lock.minutes].sort((a, b) => (a || Infinity) - (b || Infinity));
  const options = choices.map((m) => [m, esc(lockText(m))]);
  render(`${screenHead(_('Lock after inactivity'))}<p class="dim">${_('Counted from the last time you use the wallet. Lock it yourself any time with the lock button.')}</p>
    ${choiceList('auto-lock', options, lock.minutes)}
    ${lock.canKeep ? `<div class="card"><label class="check"><input type="checkbox" id="keep-restart" ${lock.keepAfterRestart ? 'checked' : ''}><span>${_('Stay unlocked after the browser restarts')}</span></label>
      <p class="warn">${_('Anyone who opens this browser can then use the wallet without the password. Payments and connections still need your approval.')}</p></div>` : ''}
    <div class="err"></div>`);
  bindChoices('auto-lock', options, async (minutes) => { await call('setAutoLock', { minutes }); lockPage(o); });
  $('#keep-restart')?.addEventListener('change', async (e) => {
    try { await call('setKeepAfterRestart', { on: e.target.checked }); } catch (x) { $('.err').textContent = x.message; e.target.checked = !e.target.checked; }
  });
  on('#back', () => settings(o));
}

function nodePage(o) {
  render(`${screenHead(_('Node for {name}', { name: netName(o.network.name) }))}<div class="card"><form id="r"><label>${_('RPC address')}<input name="rpc" value="${esc(o.network.rpc)}" required spellcheck="false"></label><div class="err"></div><button type="submit">${_('Save')}</button></form>${o.network.kind === 'bitcoin' ? `<p class="dim">${_('Bitcoin needs the address of an Esplora server, for example https://mempool.space/api')}</p>` : ''}</div>`);
  bindForm('#r', async (v) => { await call('setRpc', { chainId: o.network.chainId, rpc: v.rpc.trim() }); main(); });
  on('#back', () => settings(o));
}

async function sitesPage(o) {
  const sites = await call('sites').catch(() => []);
  render(`${screenHead(_('Connected sites'))}<div class="card">${sites.length ? sites.map((s) => `<div class="row"><span class="mono">${esc(s)}</span><button class="link" data-site="${esc(s)}">${_('Disconnect')}</button></div>`).join('') : `<p>${_('None.')}</p>`}</div>`);
  app.querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', async () => { await call('disconnectSite', { origin: b.dataset.site }); sitesPage(o); }));
  on('#back', () => settings(o));
}

function phrasePage(o) {
  render(`${screenHead(_('Recovery phrase'))}<div class="card"><p class="warn">${_('Anyone who sees the phrase owns all your accounts. Show it only when you are alone.')}</p>
      <form id="s"><label>${_('Password')}<input type="password" name="password" required autocomplete="current-password"></label><div class="err"></div><button type="submit">${_('Show phrase')}</button></form><div id="s-out"></div></div>`);
  revealForm('#s', 'revealSeed', (phrase) => (phrase ? `${seedGrid(phrase.split(' '))}<button type="button" data-copy>${_('Copy')}</button>` : `<p>${_('This wallet was created from a private key, so it has no recovery phrase.')}</p>`));
  on('#back', () => settings(o));
}

function keyPage(o) {
  render(`${screenHead(_('Private key'))}<div class="card"><p class="warn">${_('The private key controls the selected account. Nobody from Quinvium will ever ask you for it.')}</p>${o.network.other ? `<p class="dim">${_('Key for {network}', { network: netName(o.network.name) })}</p>` : ''}
      <form id="k"><label>${_('Password')}<input type="password" name="password" required autocomplete="current-password"></label><div class="err"></div><button type="submit">${_('Show private key')}</button></form><div id="k-out"></div></div>`);
  revealForm('#k', 'revealKey', (key) => `<div class="card mono" style="word-break:break-all">${esc(key)}</div><button type="button" data-copy>${_('Copy')}</button>`);
  on('#back', () => settings(o));
}

// ---- approval windows ------------------------------------------------------------
function kvRows(rows) { return `<div class="kv">${rows.map(([k, v, cls]) => `<b>${esc(k)}</b><span${cls ? ` class="${cls}"` : ''}>${cls === 'net' ? netName(v) : esc(v)}</span>`).join('')}</div>`; }

/** The extension window closes after handling; the app continues in the same window instead. */
const approvalDone = () => (window.onApprovalDone ? window.onApprovalDone() : window.close());

async function approval(id) {
  let a = await call('approvalGet', { id });
  if (!a) { approvalDone(); return; }
  const keepAlive = setInterval(() => call('approvalGet', { id }).catch(() => {}), 5000); // keeps the extension core awake
  const answer = async (ok, fee) => { clearInterval(keepAlive); await call('approvalAnswer', { id, ok, fee }); approvalDone(); };
  // The window opens before the node has answered (nonce, gas, fees); until then it says what it is waiting for.
  if (!a.data && !a.error) {
    render(`${brand}<p>${_('Request from')}</p><div class="origin">${esc(a.origin)}</div><p class="dim">${_('Preparing…')}</p><div class="actions"><button id="no">${_('Reject')}</button></div>`);
    on('#no', () => answer(false));
    while (a && !a.data && !a.error) {
      await new Promise((r) => setTimeout(r, 200));
      a = await call('approvalGet', { id }).catch(() => null);
    }
    if (!a) { clearInterval(keepAlive); approvalDone(); return; }
  }
  if (a.error) {
    render(`${brand}<p>${_('Request from')}</p><div class="origin">${esc(a.origin)}</div><div class="alert">${esc(a.error)}</div><div class="actions"><button id="no" class="primary">${_('Close')}</button></div>`);
    on('#no', () => answer(false));
    return;
  }
  const status = await call('status');
  // A page wants to connect a wallet that does not exist yet: first creation, then the usual approval.
  if (!status.initialized) {
    afterSetup = () => renderApproval(a, answer);
    welcome();
    return;
  }
  if (!status.unlocked && window.desktop && window.onWalletLocked) { if (!window.appLocked?.()) window.onWalletLocked(); return; }   // resumeApproval continues after it
  if (!status.unlocked) {
    unlockScreen(async () => { if (a.kind === 'unlock') answer(true); else renderApproval(a, answer); }, false);
    return;
  }
  if (a.kind === 'unlock') { answer(true); return; }
  renderApproval(a, answer);
}

/** What the wallet knows about the site asking: the project's own domain, a look-alike of it, or an unencrypted page. */
function trustNote(trust) {
  if (trust === 'official') return `<p class="ok">${_('Official Quinvium site')}</p>`;
  if (trust === 'lookalike') return `<div class="alert">${_('This site is not quinvium.com, but its name looks like it. It may be a scam that wants your coins. Reject the request unless you are sure.')}</div>`;
  if (trust === 'insecure') return `<p class="warn">${_('This site does not use a secure connection (https). Someone on the network could change what it asks you to sign.')}</p>`;
  return '';
}

/**
 * The recipient only imitates an address the wallet paid before: same start and end, different middle. Scammers
 * send zero-value transfers from such addresses so that the user copies one from the history.
 */
function lookalikeWarning(similar, withCheck = true) {
  return `<div class="alert"><b>${_('Careful: this address only looks like one you paid before.')}</b>
    <p>${_('Scammers create addresses with the same beginning and end. Compare every character with the recipient.')}</p>
    <span class="dim">${_('You paid before:')}</span><div class="mono">${esc(similar)}</div>
    ${withCheck ? `<label class="check-row"><input type="checkbox" id="lookalike-ok"> ${_('I checked the whole address with the recipient')}</label>` : ''}</div>`;
}

function renderApproval(a, answer) {
  const n = a.data.network;
  const body = {
    connect: () => `<h1>${_('Connect this site?')}</h1><p>${_('The site will see your address and may ask for signatures. You approve every signature separately.')}</p>`,
    switch: () => `<h1>${_('Switch network?')}</h1>${kvRows([[_('Network'), n.name, 'net'], ['Chain ID', n.chainId]])}`,
    addNetwork: () => `<h1>${_('Add network?')}</h1><p class="warn">${_('Only add networks you trust.')}</p>${kvRows([[_('Name'), n.name], ['Chain ID', n.chainId], [_('Node'), n.rpc], [_('Coin'), n.symbol]])}`,
    sign: () => `<h1>${_('Sign message?')}</h1>${a.data.typed ? `<p>${_('Type: {name}', { name: esc(a.data.typed) })}</p>` : ''}<div class="card mono" style="white-space:pre-wrap">${esc(a.data.message)}</div>`,
    transaction: () => {
      const t = a.data.tx;
      const fee = BigInt(t.gasLimit) * BigInt(t.maxFeePerGas);
      const isCall = t.data && t.data !== '0x';
      return `<h1>${t.to ? (isCall ? _('Contract call') : _('Send payment')) : _('Contract deployment')}</h1>
        ${kvRows([[_('Network'), n.name, 'net'], [_('From'), short(a.data.from)], [_('To'), t.to ? ethers.getAddress(t.to) : _('new contract')], [_('Amount'), `${aet(t.value)} ${n.symbol}`]])}
        ${a.data.similar ? lookalikeWarning(a.data.similar, false) : ''}
        <div id="fee-box"></div><div class="row"><span class="dim">${_('Maximum fee')}</span><span id="fee-max">${coinText(fee)} ${esc(n.symbol)}</span></div><div class="err"></div>
        ${isCall ? `<p class="warn">${_('This transaction calls a contract. Approve only what you understand.')}</p><div class="card mono">${esc(t.data.slice(0, 74))}${t.data.length > 74 ? '…' : ''}</div>` : ''}`;
    },
  }[a.kind]();
  const trust = a.data.trust;
  const risky = trust === 'lookalike';
  render(`${brand}<p>${_('Request from')}</p><div class="origin">${esc(a.origin)}</div>${trustNote(trust)}${body}<div class="actions"><button id="no"${risky ? ' class="primary"' : ''}>${_('Reject')}</button><button${risky ? ' class="danger"' : ' class="primary"'} id="yes">${_('Approve')}</button></div>`);
  let picker = null;
  if (a.kind === 'transaction') {
    const t = a.data.tx;
    const show = (fee) => { $('#fee-max').textContent = `${coinText(BigInt(t.gasLimit) * BigInt(fee?.maxFeePerGas ?? t.maxFeePerGas))} ${n.symbol}`; };
    picker = feePicker($('#fee-box'), a.data.fees, BigInt(t.gasLimit), n.symbol, a.data.suggested, show);
  }
  on('#no', () => answer(false));
  on('#yes', () => {
    try {
      answer(true, picker?.value());
    } catch (e) {
      $('.err').textContent = e.message;
    }
  });
}

async function start() {
  const m = /approval=(\d+)/.exec(location.hash);
  if (m) { await approval(Number(m[1])); return; }
  const s = await call('status');
  if (!s.initialized) welcome();
  // In the app the password is asked only on its own lock screen, never by a second form in the wallet pane.
  // The app's script may not have run yet: then it shows the lock screen as soon as it does (walletLockPending).
  else if (!s.unlocked && window.desktop) {
    render('');
    if (window.onWalletLocked) { if (!window.appLocked?.()) window.onWalletLocked(); } else window.walletLockPending = true;
  }
  else if (!s.unlocked) unlockScreen(main);
  else main();
}

start().catch((e) => render(`<p class="err">${esc(e.message)}</p>`));

// App pages: mining, Explorer, network, settings and About. The wallet has its own code in wallet/popup.js.
(() => {
  const el = (id) => document.getElementById(id);
  const d = window.desktop;
  const { catchingUp, headUpdates, explorerPages } = window.NodeRefresh;
  const i18n = window.AetherI18n;
  const tr = i18n.t;
  // The same rule as packages/desktop/src/pool-url.cjs: a pool's server address from the chain must be a plain address.
  const POOL_URL = /^https?:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]*:[0-9a-f:.]*\])(?::(\d{1,5}))?(?:\/[a-z0-9/._~-]*)?$/i;
  const safePoolUrl = (url) => {
    if (typeof url !== 'string' || url.length > 128) return null;
    const full = url.includes('://') ? url : `http://${url}`;
    const m = POOL_URL.exec(full);
    return m && (m[1] === undefined || Number(m[1]) <= 65535) ? full : null;
  };
  // The wallet is always on screen in its own pane on the left; these are the pages on the right.
  const TABS = ['mining', 'explorer', 'node', 'settings', 'about'];
  const CHART_MS = 10_000;
  const number = (n) => Number(n).toLocaleString(i18n.locale());
  const coin = (wei) => (Number(BigInt(wei) / 10n ** 14n) / 10000).toLocaleString(i18n.locale());
  const hashRate = (h) => {
    if (h >= 1e9) return `${(h / 1e9).toFixed(2)} GH/s`;
    if (h >= 1e6) return `${(h / 1e6).toFixed(2)} MH/s`;
    if (h >= 1e3) return `${(h / 1e3).toFixed(1)} kH/s`;
    return `${Math.round(h)} H/s`;
  };
  const wallet = (cmd) => new Promise((r) => chrome.runtime.sendMessage({ cmd }, r));
  let seedShown = false;
  let seedSet = false;
  let last = null;
  let lastStats = null;
  let explorer = null;

  // Returning to the tab shows what matches the wallet state, not an old screen.
  const refreshWallet = () => { if (!el('tab-wallet').hidden && !window.approvalActive()) start(); };
  let current = 'mining';
  window.currentTab = () => current;
  window.openAppTab = (name) => window.showTab(name);

  // Swap and bridge are Explorer pages. In the app they look like its tabs, hence without the Explorer header.
  // The Explorer tab always opens its home page. Only a link leads to a specific page, for example "View in Explorer".
  const EXPLORER_PAGES = { swap: '/swap', bridge: '/bridge', p2p: '/p2p', explorer: '/' };

  // Pools belong under mining and About under settings. Swap and bridge open from the wallet's buttons, so no tab is marked.
  const NAV_PARENT = { about: 'settings', swap: null, bridge: null, p2p: null };

  window.showTab = (name, { path } = {}) => {
    // The wallet pane never hides. Asking for it brings the wallet back to its overview and leaves the page on the right as it is.
    if (name === 'wallet') {
      const pane = el('tab-wallet');
      if (pane.classList.contains('flash')) return;     // already flashing: repeated requests do not keep the frame on
      pane.classList.add('flash');
      pane.addEventListener('animationend', () => pane.classList.remove('flash'), { once: true });
      return;
    }
    // Pools are part of the Mining page: asking for them shows Mining and scrolls to "Where you mine".
    const pools = name === 'pools';
    if (pools) name = 'mining';
    current = name;
    const section = EXPLORER_PAGES[name] ? 'explorer' : name;
    const mark = name in NAV_PARENT ? NAV_PARENT[name] : name;
    document.querySelectorAll('.page-tabs button[data-tab]').forEach((x) => x.classList.toggle('active', x.dataset.tab === mark));
    for (const s of TABS) el(`tab-${s}`).hidden = s !== section;
    if (name === 'mining') { fillAddress(); drawCharts(); showPoolEarnings(); if (lastStats) drawPools(); updateDistribution(); showRunPool(); }
    if (pools) el('m-pools').scrollIntoView({ block: 'start' });
    if (section === 'explorer') showExplorerPage(path ?? EXPLORER_PAGES[name], name !== 'explorer');
    if (name === 'about') showAbout();
    if (name === 'settings') { showUpdate(); showNotify(); }
  };
  document.querySelectorAll('nav button[data-tab]').forEach((b) => {
    b.onclick = () => {
      window.showTab(b.dataset.tab);
      if (b.dataset.tab === 'wallet') refreshWallet();
    };
  });

  // ---- app lock: after inactivity a password for the whole app; mining and the node keep running ------------------
  const ACTIVITY_MS = 30_000;
  const LOCK_TIMES = [5, 15, 30, 60, 0];   // 0: the password only when the app starts
  const walletStatus = async () => (await wallet('status').catch(() => null))?.result ?? {};

  function showLock() {
    el('lock-password').value = '';
    el('lock-password').type = 'password';
    el('lock-eye').setAttribute('aria-pressed', 'false');
    el('lock-error').textContent = '';
    el('lock-caps').hidden = true;
    showLockStatus();
    el('app-lock').hidden = false;
    drawLockComb();
    el('lock-password').focus();
  }
  /** The honeycomb behind the lock screen's brand panel: a few cells lit honey, one block cell. */
  function drawLockComb(id = 'lock-comb') {
    const c = el(id);
    const box = c.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(box.width * dpr));
    c.height = Math.max(1, Math.round(box.height * dpr));
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, box.width, box.height);
    const r = 26, w = Math.sqrt(3) * r, h = 1.5 * r;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let row = -1, y = -r; y < box.height + r; row++, y += h) {
      for (let x = (row & 1 ? w / 2 : 0) - w; x < box.width + w; x += w) {
        const v = rnd();
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 180 * (60 * k - 30);
          g.lineTo(x + (r - 2) * Math.cos(a), y + (r - 2) * Math.sin(a));
        }
        g.closePath();
        const fade = Math.max(0, 1 - y / box.height) * (x < box.width * .72 && y > box.height * .38 && y < box.height * .66 ? .25 : 1);     // quieter behind the claim
        g.fillStyle = v > .965 ? `rgba(255,205,2,${.7 * fade})` : v > .92 ? `rgba(255,205,2,${.16 * fade})` : 'rgba(255,255,255,.03)';
        g.fill();
      }
    }
  }
  window.addEventListener('resize', () => { if (!el('app-lock').hidden) drawLockComb(); if (!el('ob').hidden) drawLockComb('ob-comb'); });

  // ---- start and first run: "Starting your node", then setting up the wallet on the whole window ------------------------
  const BOOT_MS = 20_000;     // the start screen never stays longer, even when the node is slow or alone
  let booted = false;
  let bootStep = -1;
  let walletReady = true;
  function showBoot(step) {
    if (booted || step <= bootStep) return;
    bootStep = step;
    for (let i = 0; i < 4; i++) {
      el(`ob-s${i}`).classList.toggle('done', i < step);
      el(`ob-s${i}`).classList.toggle('now', i === step);
    }
    el('ob-bar').style.width = `${Math.round(((step + 1) / 4) * 100)}%`;
    if (step >= 3) setTimeout(finishBoot, 600);
  }
  function finishBoot() {
    if (booted) return;
    booted = true;
    el('ob-boot').hidden = true;
    showOnboard(walletReady);
  }
  /** Without a wallet the wallet's own set-up fills the window, as in the design; with one it lives in the black pane. */
  function showOnboard(ready) {
    walletReady = ready;
    if (!booted) return;
    const app = el('app');
    if (!ready) {
      if (app.parentElement !== el('ob-wallet')) el('ob-wallet').append(app);
      el('ob-wallet').hidden = false;
      if (el('ob').hidden) { el('ob').hidden = false; requestAnimationFrame(() => drawLockComb('ob-comb')); }
    } else {
      if (app.parentElement !== el('tab-wallet')) el('tab-wallet').append(app);
      el('ob-wallet').hidden = true;
      el('ob').hidden = true;
    }
  }
  el('ob').hidden = false;
  el('ob-boot').hidden = false;
  requestAnimationFrame(() => drawLockComb('ob-comb'));
  showBoot(0);
  setTimeout(finishBoot, BOOT_MS);
  /** What keeps running while the app is locked: the node and mining are in the main process. */
  function showLockStatus() {
    const parts = [];
    if (last?.miner.running) parts.push(tr('Mining continues in the background'));
    if (lastStats?.height !== undefined) parts.push(tr('Block {n}', { n: number(lastStats.height) }));
    el('lock-status').textContent = parts.join(' · ');
  }
  const eyeLabel = () => tr(el('lock-password').type === 'password' ? 'Show password' : 'Hide password');
  el('lock-eye').setAttribute('aria-label', eyeLabel());
  el('lock-eye').title = eyeLabel();
  el('lock-eye').onclick = () => {
    const show = el('lock-password').type === 'password';
    el('lock-password').type = show ? 'text' : 'password';
    el('lock-eye').setAttribute('aria-pressed', String(show));
    el('lock-eye').setAttribute('aria-label', eyeLabel());
    el('lock-eye').title = eyeLabel();
    el('lock-password').focus();
  };
  const capsCheck = (e) => { if (e.getModifierState) el('lock-caps').hidden = !e.getModifierState('CapsLock'); };
  el('lock-password').addEventListener('keydown', capsCheck);
  el('lock-password').addEventListener('keyup', capsCheck);
  window.onWalletLocked = showLock;
  if (window.walletLockPending) { window.walletLockPending = false; showLock(); }
  // Until the startup check knows whether the wallet is locked, requests from the Explorer wait like behind the lock.
  let lockKnown = false;
  window.appLocked = () => !lockKnown || !el('app-lock').hidden;
  // One password for the whole app: the wallet pane is always on screen, so its own unlock form would ask a second time.
  // The app's lock screen takes its place; what the wallet wanted to do after unlocking runs once the app is unlocked.
  let afterUnlock = null;
  window.unlockScreen = (after) => { afterUnlock = after; showLock(); };
  // The wallet may have drawn its own form before this script ran: the lock screen covers it at once.
  if (document.querySelector('#app input[name=password]')) showLock();

  el('lock-form').onsubmit = async (e) => {
    e.preventDefault();
    el('lock-submit').disabled = true;
    try {
      await call('unlock', { password: el('lock-password').value });
    } catch {
      el('lock-error').textContent = tr('Wrong password');
      el('lock-form').classList.remove('shake');
      void el('lock-form').offsetWidth;
      el('lock-form').classList.add('shake');
      el('lock-password').select();
      return;
    } finally {
      el('lock-submit').disabled = false;
    }
    // The password is right. Until the node answers, the lock screen shows that the wallet is being prepared, so the wallet
    // never opens half-loaded or with an old balance; the old form in the wallet pane is replaced by a loading line at once.
    const loading = document.createElement('div');
    loading.className = 'wallet-loading';
    loading.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
    loading.append(tr('Preparing your wallet…'));
    el('app').replaceChildren(loading);
    await untilNodeAnswers();
    el('app-lock').hidden = true;
    await window.onWalletChanged?.();
    const after = afterUnlock;
    afterUnlock = null;
    if (after) await after();
    else if (window.approvalActive()) window.resumeApproval();
    else start();
    fillAddress();
    followWallet();
  };
  /** Waits (at most a minute) until the node's RPC answers. Meanwhile the unlock button says what is happening. */
  async function untilNodeAnswers() {
    const button = el('lock-submit');
    const label = button.querySelector('span') ?? button;
    const before = label.textContent;
    const until = Date.now() + 60_000;
    let shown = false;
    while (Date.now() < until && last?.node?.running !== false) {
      // The port is known only once the main process has said which network runs.
      const answered = last ? await fetch(nodeUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}', signal: AbortSignal.timeout(3000) })
        .then((r) => r.ok, () => false) : false;
      if (answered) break;
      if (!shown) {
        shown = true;
        button.disabled = true;
        button.classList.add('busy');
        label.textContent = tr('Preparing your wallet…');
        el('lock-status').textContent = tr('Waiting for your node to start. Your password is correct.');
      }
      await new Promise((r) => { setTimeout(r, 400); });
    }
    if (shown) {
      button.disabled = false;
      button.classList.remove('busy');
      label.textContent = before;
      showLockStatus();
    }
  }
  el('lock-forgot').onclick = () => {
    afterUnlock = null;
    el('app-lock').hidden = true;
    window.showTab('wallet');
    logoutScreen(showLock);
  };

  let touched = 0;
  const activity = () => {
    if (Date.now() - touched < ACTIVITY_MS || !el('app-lock').hidden) return;
    touched = Date.now();
    wallet('touch');
  };
  for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, activity, { capture: true, passive: true });

  /** Password before a change that decides where coins go. Without a wallet there is nothing to protect. */
  async function askPassword(title) {
    const status = await walletStatus();
    if (!status.initialized || status.external) return true;     // the keys are held by a wallet outside the app; there is no password here
    return new Promise((resolve) => {
      const done = (ok) => { el('pw-box').hidden = true; resolve(ok); };
      el('pw-title').textContent = title;
      el('pw-error').textContent = '';
      el('pw-input').value = '';
      el('pw-box').hidden = false;
      el('pw-input').focus();
      el('pw-cancel').onclick = () => done(false);
      el('pw-form').onsubmit = async (e) => {
        e.preventDefault();
        try {
          await call('checkPassword', { password: el('pw-input').value });
          done(true);
        } catch { el('pw-error').textContent = tr('Wrong password'); }
      };
    });
  }

  /** The app found that this card is a small part of the network (pool-offer.cjs). One click switches to the pool; nothing happens without it. */
  function offerPool({ pool, share, rate }) {
    if (!el('offer-box').hidden) return;
    const blockTime = lastStats?.blockTimeTarget ?? 15;
    const hours = blockTime / share / 3600;
    const time = hours < 48 ? tr('about {n} hours', { n: number(Math.max(1, Math.round(hours))) }) : tr('about {n} days', { n: number(Math.round(hours / 24)) });
    const percent = share * 100;
    el('offer-text').textContent = tr('Your card does {rate}, about {share} % of the whole network. Mining solo, you would find a block about once every {time}.', {
      rate: hashRate(rate), share: percent.toLocaleString(i18n.locale(), { maximumSignificantDigits: 2 }), time,
    });
    el('offer-detail').textContent = tr('In the pool {name} you get a small payout from every block the pool finds, by your share of the work. On average it pays the same over time, just regularly. Fee {fee} %, the rewards are held by a contract on the chain.', {
      name: pool.name, fee: number(pool.fee),
    });
    const close = () => { el('offer-box').hidden = true; };
    el('offer-solo').onclick = close;
    el('offer-never').onclick = async () => { close(); await d.poolOfferOff(); };
    el('offer-pool').onclick = async () => {
      close();
      if (!(await askPassword(tr('Change mining pool')))) return;
      try {
        await d.setPool({ address: pool.address, url: pool.url, name: pool.name });
        await refresh();
      } catch (err) {
        window.showTab('pools');
        el('p-error').textContent = errorText(err);
      }
    };
    el('offer-box').hidden = false;
  }

  // ---- signing in with a wallet outside the app ------------------------------------------------------------
  const nodePort = () => last?.node.rpc ?? d.testRpcPort ?? (last?.node.network === 'mainnet' ? 8545 : 8546);
  const chainInfo = () => ({
    chainId: lastStats?.chainId ?? (last?.node.network === 'mainnet' ? 52401 : 52402),
    name: last?.node.network === 'mainnet' ? 'Quinvium' : 'Quinvium Testnet',
    rpc: `http://127.0.0.1:${nodePort()}`,
    symbol: lastStats?.currency ?? 'tQU',
  });
  const signedIn = async () => {
    await window.onWalletChanged?.();
    fillAddress();
    start();
  };

  /** MetaMask lives in the browser: a page there handles sign-in and later signatures. */
  window.signInBrowserWallet = async () => {
    const ask = async () => { await d.walletLinkOpen({ lang: i18n.lang(), chain: chainInfo() }); };
    render(`${screenHead('MetaMask')}<p>${tr('We opened your browser. Confirm the connection in MetaMask there and keep that tab open.')}</p>
      <div class="err" id="ext-error"></div><button id="ext-again">${tr('Open the browser again')}</button>`);
    on('#back', welcome);
    on('#ext-again', ask);
    await ask();
  };
  async function browserWalletHello({ address, signature, message, name, rdns }) {
    const box = el('ext-error');
    try {
      // The signature proves the address really belongs to this wallet. Without it one could mine to a typo.
      if (ethers.verifyMessage(message, signature).toLowerCase() !== address.toLowerCase()) throw new Error('Invalid signature');
      await call('setExternal', { kind: 'browser', name, address, rdns });
      await signedIn();
    } catch (e) { if (box) box.textContent = errorText(e); }
  }

  let wc = null;
  async function walletConnect() {
    if (wc) return wc;
    if (!window.AetherWalletConnect) {
      await new Promise((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = 'wallet/walletconnect.js';
        tag.onload = resolve;
        tag.onerror = () => reject(new Error('WalletConnect could not be loaded'));
        document.head.appendChild(tag);
      });
    }
    const projectId = window.AETHER_CONFIG?.walletConnectProjectId || store.get('aether.wcProject');
    const chain = chainInfo();
    wc = await window.AetherWalletConnect.init({
      projectId, chainId: chain.chainId, rpcUrl: chain.rpc, metadata: { name: 'Quinvium', description: 'Quinvium app', url: 'https://aether.invalid', icons: [] },
    });
    wc.on('disconnect', () => { wc = null; });
    return wc;
  }
  /** A phone connects through a QR code. dashboard.reown.com issues a Project ID for free; without it the relay does not connect. */
  window.signInWalletConnect = async () => {
    if (!window.AETHER_CONFIG?.walletConnectProjectId && !store.get('aether.wcProject')) {
      render(`${screenHead('WalletConnect')}<p>${tr('WalletConnect needs a free Project ID from dashboard.reown.com.')}</p>
        <form id="f"><label>Project ID<input name="project" required autocomplete="off" spellcheck="false"></label><div class="err"></div><button class="primary" type="submit">${tr('Continue')}</button></form>`);
      on('#back', welcome);
      bindForm('#f', async (v) => { store.set('aether.wcProject', v.project.trim()); window.signInWalletConnect(); });
      return;
    }
    render(`${screenHead('WalletConnect')}<p>${tr('Waiting for the wallet…')}</p><div class="err" id="ext-error"></div>`);
    on('#back', welcome);
    try {
      const provider = await walletConnect();
      provider.on('display_uri', (uri) => {
        const code = window.qrcode(0, 'M');
        code.addData(uri);
        code.make();
        render(`${screenHead('WalletConnect')}<p>${tr('Scan this code with your phone wallet.')}</p><div class="card qr-card"><div class="qr" id="wc-qr">${code.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div></div><div class="err" id="ext-error"></div>`);
        on('#back', welcome);
      });
      await provider.connect();
      await call('setExternal', { kind: 'walletconnect', name: provider.session?.peer?.metadata?.name ?? 'WalletConnect', address: provider.accounts[0] });
      await signedIn();
    } catch (e) {
      wc = null;
      if (el('ext-error')) el('ext-error').textContent = errorText(e);
    }
  };

  /** Signatures from the app go to the wallet the user signed in with. The app never sees the keys. */
  globalThis.externalRequest = async (external, method, params) => {
    if (external.kind === 'walletconnect') return (await walletConnect()).request({ method, params });
    return d.walletLinkRequest(method, params, { chain: chainInfo(), signedIn: true, rdns: external.rdns });
  };

  const errorText = (e) => tr(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
  /** Until the miner has the DAG, progress is shown in percent, then the real hashrate. */
  const LOAD_TEXT = { start: 'Starting the graphics card', sync: 'Waiting for the node to download the chain', dag: 'Loading mining data', check: 'Checking the card' };
  function showLoading(m) {
    const running = m.running ?? true;
    const loading = running && m.progress !== null && m.progress !== undefined && m.progress < 100;
    el('m-load').hidden = !loading;
    el('m-rate').hidden = !running || loading;
    if (loading) {
      el('m-load-text').textContent = tr(LOAD_TEXT[m.stage] ?? LOAD_TEXT.start);
      el('m-load-pct').textContent = `${m.progress} %`;
      el('m-load-bar').style.width = `${m.progress}%`;
    } else if (running) {
      // The number big, the unit small next to it.
      const [value, ...unit] = i18n.decimal(m.rate ?? '0 H/s').split(' ');
      const small = document.createElement('small');
      small.textContent = unit.join(' ');
      el('m-rate').replaceChildren(value, small);
    }
    el('tab-live').hidden = !running;
  }
  const showTemperature = (gpu) => {
    const known = Number.isFinite(gpu?.temp);
    el('m-temp-box').hidden = !known;
    if (known) el('m-temp').textContent = `${gpu.temp} °C`;
  };
  const setState = (id, on, text) => {
    el(id).classList.toggle('on', on);
    el(id).querySelector('span').textContent = text;
  };
  const tail = (id, lines) => { const p = el(id); p.textContent = lines.join('\n'); p.scrollTop = p.scrollHeight; };
  const append = (id, line) => { const p = el(id); p.textContent += `${line}\n`; p.scrollTop = p.scrollHeight; };


  /** The full address stays in #m-address (the tape compares with it); on screen it is shortened, whole on hover and on copy. */
  function showPayout(address) {
    el('m-address').textContent = address ?? '—';
    el('m-address-short').textContent = address ? `${address.slice(0, 8)}…${address.slice(-6)}` : '—';
    el('m-address-short').title = address ?? '';
    el('m-address-copy').disabled = !address;
  }
  el('m-address-copy').onclick = async () => {
    const address = el('m-address').textContent.trim();
    if (!address.startsWith('0x')) return;
    await navigator.clipboard.writeText(address).catch(() => {});
    el('m-address-copy').querySelector('span').textContent = tr('Copied');
    setTimeout(() => { el('m-address-copy').querySelector('span').textContent = tr('Copy'); }, 1500);
  };
  /** The payout always goes to the signed-in wallet; no other address can be set. */
  const payoutAddress = async () => (await wallet('address').catch(() => null))?.result ?? null;
  async function fillAddress() {
    const wallet = await payoutAddress();
    const address = wallet ?? (await d.state()).miner.address;
    showPayout(address);
    // The main process uses it for notifications of incoming payments and for its texts.
    d.setContext({ lang: i18n.lang(), ...(wallet ? { address: wallet } : {}) });
  }

  /** A different account means a different payout: running mining switches to the new account immediately, not after a restart. */
  let followingWallet = false;
  async function followWallet() {
    if (followingWallet || !last?.miner.running) return;
    const address = await payoutAddress();
    if (!address || address.toLowerCase() === last.miner.address?.toLowerCase()) return;
    followingWallet = true;
    try {
      await d.stopMiner();
      await d.startMiner({ address, device: el('m-device').value });
    } finally {
      followingWallet = false;
    }
    fillAddress();
  }

  /** Mining is not possible without a wallet: rewards would have nowhere to go. */
  async function requireWallet() {
    const status = (await wallet('status').catch(() => null))?.result;
    const ready = !!status?.initialized;
    el('m-need').hidden = ready;
    el('m-hero').hidden = !ready;
    if (status) showOnboard(ready);
    return ready;
  }

  /** A chart without a library: just a line, scaled to the displayed values. */
  function chart(box, values) {
    box.closest('.panel').hidden = values.length < 2;     // an empty chart is not shown; it comes with the first data
    if (values.length < 2) return;
    const [w, h] = [480, 92];
    const max = Math.max(...values) || 1;
    const min = Math.min(...values, 0);
    const span = max - min || 1;
    const x = (i) => (i / (values.length - 1)) * w;
    const y = (v) => h - 4 - ((v - min) / span) * (h - 10);
    const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img"><path class="line" d="${path}"/></svg>`;
  }

  async function rpc(method, params = [], signal = AbortSignal.timeout(10_000)) {
    const r = await fetch(`http://127.0.0.1:${nodePort()}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    return (await r.json()).result;
  }

  // ---- pools: the list is read directly from the factory contract, so it cannot contain foreign code ---------------------
  const nodeUrl = () => `http://127.0.0.1:${nodePort()}`;
  let abi = null;
  async function chain() {
    abi ??= await (await fetch(`${nodeUrl()}/contracts.json`)).json();
    return new ethers.JsonRpcProvider(nodeUrl(), undefined, { staticNetwork: true });
  }
  const factory = (provider) => new ethers.Contract(abi.PoolFactory.address, abi.PoolFactory.abi, provider);
  // Version 2 pools have every function of the first version too.
  const poolAt = (address, provider) => new ethers.Contract(address, (abi.AetherPool2 ?? abi.AetherPool).abi, provider);

  const TOP_POOLS = 10;
  let poolQuery = '';
  let poolDraw = 0;
  const poolRow = (p) => ({ address: ethers.getAddress(p.address), name: p.name, url: p.url, fee: p.feeBps / 100, share: p.share, blocks: p.blocks, miners: p.miners });
  const IDLE_S = 48 * 3600;
  const choice = window.PoolChoice;
  const percent = (value) => value.toLocaleString(i18n.locale(), { style: 'percent', maximumFractionDigits: value > 0 && value < 0.001 ? 3 : 1 });
  let distributionTicket = 0;
  let distributionTime = 0;

  // Refresh from the local node only, independently of pool search and server checks.
  async function updateDistribution() {
    const stats = lastStats;
    const box = el('p-distribution');
    if (!last?.node.running || !stats || stats.syncing || stats.behind > 3 || stats.tipAge > 300) {
      distributionTicket++;
      distributionTime = 0;
      box.hidden = true;
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    if (current !== 'mining' || document.hidden || now - distributionTime < 60) return;
    distributionTime = now;
    const ticket = ++distributionTicket;
    const periods = await choice.distribution(rpc, now);
    if (ticket !== distributionTicket) return;
    box.hidden = !periods.some(Boolean);
    for (const [id, field] of [['p-largest', 'largest'], ['p-three', 'three']]) {
      el(id).querySelectorAll('td').forEach((cell, i) => {
        cell.textContent = periods[i] ? percent(periods[i][field]) : '—';
      });
    }
    const note = el('p-concentration');
    const leader = choice.advisory(periods);
    note.hidden = !leader;
    if (leader) {
      const { address, largest, index } = leader;
      note.classList.toggle('majority', largest > 0.5);
      note.textContent = tr('{address} accounted for {share} of network work in {period}. Consider a smaller pool or solo mining.', {
        address: address.slice(0, 6) + '…' + address.slice(-4), share: percent(largest), period: index ? tr('24 h') : tr('1 h'),
      });
    }
  }

  async function loadPools(query, sort) {
    const [day, recent] = await Promise.all([
      rpc('aether_pools', [{ limit: 100, query }]),
      rpc('aether_pools', [{ limit: 100, query, seconds: IDLE_S }]),
    ].map((x) => x.catch(() => null)));
    if (!day) return { items: [], unavailable: true };
    try {
      const pools = await choice.candidates({ day, recent, query, sort, safeUrl: safePoolUrl, check: (items) => d.checkPools(items) });
      return { items: pools.slice(0, TOP_POOLS).map(poolRow), more: pools.length > TOP_POOLS || day.matched > day.items.length };
    } catch { return { items: [], unavailable: true }; }
  }

  /** Sorting and filtering never change where the miner sends work. The current pool stays visible. */
  async function drawPools() {
    const ticket = ++poolDraw;
    const box = el('p-list');
    const saved = last?.miner.pool;
    const chosen = saved?.address ?? '';
    const query = poolQuery.trim();
    const found = await loadPools(query, el('p-sort').value);
    if (ticket !== poolDraw) return;     // a newer search arrived in the meantime
    const pools = found.items;
    if (chosen && !query && !pools.some((p) => p.address.toLowerCase() === chosen.toLowerCase())) {
      const response = await rpc('aether_pools', [{ query: chosen.toLowerCase(), limit: 1 }]).catch(() => null);
      const mine = response?.items?.find((p) => p.address.toLowerCase() === chosen.toLowerCase());
      if (ticket !== poolDraw) return;
      pools.unshift(mine ? poolRow(mine) : { address: chosen, name: saved.name || chosen.slice(0, 10), url: saved.url });
    }
    const span = (cls, text) => { const x = document.createElement('span'); x.className = cls; x.textContent = text; return x; };
    const card = ({ id, title, note, meta, right, on, off }) => {
      const b = document.createElement('button');
      b.className = `choice${on ? ' selected' : ''}`;
      b.dataset.pool = id;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(!!on));
      b.disabled = !!off || !!on;
      const main = document.createElement('span');
      main.className = 'main';
      const name = document.createElement('b');
      name.textContent = title;
      main.append(name, span('small', off ?? note));
      if (meta) main.append(span('choice-meta', meta));
      b.append(main);
      // Fee and strength on the right, as in the design.
      if (right) { const side = span('choice-side', ''); side.append(span('big', right[0]), span('small', right[1])); b.append(side); }
      b.append(span('mark', on ? tr('Selected') : ''));
      return b;
    };
    const locale = i18n.locale();
    const share = (p) => p.blocks ? tr('{share} of work in 24 h', { share: percent(p.share) }) : tr('No blocks in 24 h');
    const items = pools.map((p) => card({
      id: p.address, title: p.name, on: p.address.toLowerCase() === chosen.toLowerCase(),
      note: [p.miners != null && tr('{n} miners', { n: number(p.miners) }), `${p.address.slice(0, 6)}…${p.address.slice(-4)}`].filter(Boolean).join(' · '),
      right: p.fee == null ? null : [tr('Fee {fee} %', { fee: p.fee.toLocaleString(locale) }), share(p)],
      off: !p.url ? tr('The operator has not published a server address.')
        : !safePoolUrl(p.url) ? tr('The server address of this pool contains unusual characters. Check the operator before you mine.') : null,
    }));
    box.replaceChildren(...(query ? [] : [card({ id: '', title: tr('Solo'), note: tr('You keep every block you find'), right: [tr('Fee {fee} %', { fee: 0 }), tr('You alone')], on: !chosen && !!last?.miner.solo })]), ...items);
    if (found.unavailable) box.append(span('dim choice-empty', tr('Pool checks unavailable. Try again later.')));
    else if (query && !items.length) box.append(span('dim choice-empty', tr('No pool matches the search.')));
    el('p-count').textContent = found.more ? tr('Search by name or address to find more pools.') : '';
    box.querySelectorAll('[data-pool]').forEach((b) => {
      b.onclick = async () => {
        el('p-error').textContent = '';
        const pool = pools.find((p) => p.address === b.dataset.pool);
        if (ticket !== poolDraw || (b.dataset.pool && !pool)) return;
        if (!(await askPassword(tr('Change mining pool'))) || ticket !== poolDraw) return;
        try {
          await d.setPool(pool ? { address: pool.address, url: pool.url, name: pool.name } : null);
          await refresh();
          drawPools();
        } catch (e) { el('p-error').textContent = errorText(e); }
      };
    });
    el('p-open').hidden = !chosen;
  }
  let poolTimer = null;
  el('p-sort').onchange = () => {
    clearTimeout(poolTimer);
    drawPools();
  };
  el('p-search').addEventListener('input', () => {
    poolDraw++;
    poolQuery = el('p-search').value;
    clearTimeout(poolTimer);
    poolTimer = setTimeout(drawPools, 250);
  });
  el('p-all').onclick = () => window.openExplorer('/pools');

  el('p-open').onclick = () => window.openExplorer(`/pool/${last.miner.pool.address}`);
  el('p-create').onclick = () => window.openExplorer('/pools/new');

  async function showPoolEarnings() {
    const pool = last?.miner.pool;
    if (!pool || document.hidden || current !== 'mining' || catchingUp(lastStats)) return;
    const address = await payoutAddress();
    if (!address) return;
    const pending = await poolAt(pool.address, await chain()).pendingOf(address).catch(() => null);
    if (pending !== null) el('m-pending').textContent = `${coin(pending)} ${lastStats?.currency ?? ''}`;
  }

  /** Status of one's own pool: the gas account must have coins, otherwise shares are not submitted. */
  async function showRunPool() {
    if (!last?.node.running) return;
    const running = last.node.runPool?.address ?? '';
    if (document.activeElement !== el('s-pool')) el('s-pool').value = running;
    const info = running ? await rpc('aether_poolInfo').catch(() => null) : null;
    el('s-pool-state').textContent = !info ? '' : `${tr('Pool server is running, devices connected: {n}.', { n: info.workers })} ${tr('The gas account {address} holds {amount} {coin}. It pays for submitting shares, so keep a small balance on it.', {
      address: info.payer, amount: coin(info.payerBalance), coin: lastStats?.currency ?? '',
    })}${info.lastError ? ` ${info.lastError}` : ''}`;
    showPoolOperator(running, info).catch(() => { el('s-pool-op').hidden = true; });
  }

  /**
   * The operator's two jobs right in the app, without the Explorer: withdraw the fee, and let a version 2 pool pay back the
   * gas of this server's account (by default it pays the operator's own address, so the server's account ran dry and had to
   * be topped up by hand; tester report of 18 December 2026). Shown only to the wallet that operates the pool.
   */
  async function showPoolOperator(address, info) {
    const box = el('s-pool-op');
    const me = await payoutAddress();
    if (!address || !me) { box.hidden = true; return; }
    const provider = await chain();
    const version = Number(await rpc('aether_poolVersion', [address]).catch(() => 0)) || 1;
    const pool = new ethers.Contract(address, (version >= 2 ? abi.AetherPool2 ?? abi.AetherPool : abi.AetherPool).abi, provider);
    const [operator, owed, relayer] = await Promise.all([pool.operator(), pool.operatorOwed(), version >= 2 ? pool.relayer().catch(() => null) : null]);
    if (operator.toLowerCase() !== me.toLowerCase()) { box.hidden = true; return; }
    box.hidden = false;
    el('s-pool-fee').textContent = tr('Your pool fee ready to withdraw: {amount} {coin}', { amount: coin(owed), coin: lastStats?.currency ?? '' });
    el('s-pool-withdraw').disabled = owed === 0n;
    const payer = info?.payer && /^0x[0-9a-f]{40}$/i.test(info.payer) ? info.payer : null;
    const wrongRelayer = !!(relayer && payer && relayer.toLowerCase() !== payer.toLowerCase());
    el('s-pool-relayer').hidden = !wrongRelayer;
    el('s-pool-relayer-note').textContent = wrongRelayer ? tr("The pool pays gas back to {relayer}, not to this server's gas account. Until you change it, the gas account has to be topped up by hand.", { relayer }) : '';
    el('s-pool-withdraw').onclick = () => poolOperatorTx(el('s-pool-withdraw'), pool.interface.encodeFunctionData('withdrawFee'), address, me);
    el('s-pool-relayer-set').onclick = () => poolOperatorTx(el('s-pool-relayer-set'), pool.interface.encodeFunctionData('setRelayer', [payer]), address, me);
  }

  /** One operator transaction: approved in the wallet pane, then followed until it is in a block. */
  async function poolOperatorTx(button, data, to, from) {
    const out = el('s-pool-op-out');
    button.disabled = true;
    out.textContent = tr('Confirm in your wallet');
    try {
      const { origin } = await d.explorerInfo();
      const { sites = {} } = await chrome.storage.local.get('sites');
      if (!sites[origin]) await chrome.storage.local.set({ sites: { ...sites, [origin]: { at: Date.now() } } });
      const hash = await window.appWalletRequest(origin, 'eth_sendTransaction', [{ from, to, data }]);
      out.textContent = tr('Waiting for confirmation');
      const receipt = await (await chain()).waitForTransaction(hash, 1, 600_000);
      out.textContent = receipt?.status === 1 ? tr('Confirmed in block {n}', { n: number(receipt.blockNumber) }) : tr('Failed');
    } catch (e) {
      out.textContent = errorText(e);
    } finally {
      button.disabled = false;
      showRunPool();
    }
  }

  el('s-pool-save').onclick = async () => {
    if (!(await askPassword(tr('Change pool server')))) return;
    el('s-pool-error').textContent = '';
    const address = el('s-pool').value.trim();
    try {
      // The node knows the built-in factory and version 2 factories with verified code; an older node knows only the first.
      const trusted = !address || (await rpc('aether_poolVersion', [address]).catch(() => null)) > 0 || (await factory(await chain()).isPool(address).catch(() => false));
      if (!trusted) throw new Error('This address is not a pool from the network factory.');
      await d.runPool(address);
      await refresh();
      // Starting a pool can change the access mode from local to LAN.
      if (address) {
        el('n-access').value = last.node.access;
        el('n-outbound').checked = last.node.p2pOutboundOnly;
        showAccessOptions();
      }
      showRunPool();
    } catch (e) {
      el('s-pool-error').textContent = errorText(e);
    }
  };

  async function drawCharts() {
    if (document.hidden || el('tab-mining').hidden) return;
    const s = await d.state();
    chart(el('c-rate'), s.miner.history);
    // The chart is history, the number next to it is for now: a stopped miner has no hashrate.
    el('c-rate-now').textContent = s.miner.running && s.miner.history.length ? hashRate(s.miner.history.at(-1)) : '';
    if (!s.node.running || !lastStats || catchingUp(lastStats)) return;
    const series = await rpc('aether_charts', [120]).catch(() => null);
    if (series) {
      chart(el('c-diff'), series.map((p) => Number(p.difficulty)));
      el('c-diff-now').textContent = series.length ? `${(Number(series.at(-1).difficulty) / 1e6).toFixed(1)} M` : '';
    }
  }

  /** RPC addresses entered into a wallet on a phone or in a browser. */
  function showEndpoints(s) {
    const e = s.node.running ? s.node.endpoints : null;
    const rows = [];
    if (e) {
      rows.push([tr('RPC on this computer'), e.local]);
      for (const url of e.lan) rows.push([tr('RPC on the home network'), url]);
      if (e.public) rows.push([tr(e.access?.nat === 'double' ? 'RPC from the internet (after forwarding)' : 'RPC from the internet'), e.public]);
    }
    el('n-endpoints').replaceChildren(...rows.map(([label, url]) => {
      const row = document.createElement('div');
      row.className = 'endpoint';
      const name = document.createElement('span');
      name.textContent = label;
      const code = document.createElement('code');
      code.textContent = url;
      const copy = document.createElement('button');
      copy.className = 'small';
      copy.textContent = tr('Copy');
      copy.onclick = () => { navigator.clipboard.writeText(url); copy.textContent = tr('Copied'); };
      row.append(name, code, copy);
      return row;
    }));
    const a = e?.access;
    let hint = '';
    if (s.node.access === 'internet' && s.node.running) {
      if (!a?.checked) hint = tr('Looking for the router and the public address…');
      else if (a.nat === 'double') hint = tr("The router is behind another router or the provider's modem. On that modem, forward TCP ports {ports} to the home router, or switch the modem to bridge mode.", { ports: a.ports.join(', ') });
      else if (a.behindNat) hint = tr('The internet provider shares one public address between customers, so this computer cannot be reached from the internet. Ask the provider for a public IP address.');
      else if (a.upnp) hint = tr('The router opened ports {ports} automatically. Wallets on mobile data can connect.', { ports: a.ports.join(', ') });
      else hint = tr('The router did not open the ports automatically. In the router settings, forward TCP ports {ports} to {ip}.', { ports: a.ports.join(', '), ip: a.internal ?? s.node.lan ?? '' });
    }
    el('n-access-hint').textContent = hint;
    const open = e?.p2pOpen;
    el('n-upnp-state').textContent = !s.node.running || s.node.access === 'internet' || !s.node.upnp ? ''
      : open === true ? tr('Port {port} is open in the router, other nodes can connect.', { port: e?.p2pPort ?? '' })
      : open === false ? tr('The router did not open port {port} (UPnP is off or not supported). The node still connects out; to accept connections, forward TCP port {port} in the router.', { port: e?.p2pPort ?? '' }) : '';
    // Share node publicly: switch state and what the tunnel is doing.
    const sh = s.share ?? {};
    if (document.activeElement !== el('n-share-public')) el('n-share-public').checked = !!sh.on;
    el('n-share-public-state').textContent = !sh.on ? '' : sh.status === 'on' ? tr('Shared at {url}. Other nodes check it and list it.', { url: sh.url ?? '' })
      : sh.status === 'error' ? tr('Sharing does not work: {reason}', { reason: sh.error ?? '' }) : tr('Starting the tunnel…');
    showAccessOptions();
  }

  function showAccessOptions() {
    const access = el('n-access').value;
    const outbound = access === 'off' && el('n-outbound').checked;
    el('n-outbound-row').hidden = access !== 'off';
    el('n-discovery').hidden = outbound;
    el('n-upnp').disabled = outbound;
    if (outbound) el('n-upnp').checked = false;
    el('n-upnp-state').hidden = outbound;
    el('n-public-row').hidden = access !== 'internet';
    el('n-public-note').hidden = access !== 'internet';
    el('n-upnp-row').hidden = access === 'internet';
    el('n-lan-note').hidden = access !== 'lan';
  }

  /** The Explorer and the wallet follow the node that runs now: after switching networks the node has another port. */
  let networkShown = false;
  async function followNode(s) {
    if (!s.node.running) return;
    const chainId = s.node.network === 'mainnet' ? 52401 : 52402;
    const { chainId: walletChain } = await chrome.storage.local.get('chainId');
    if (walletChain !== chainId) await chrome.storage.local.set({ chainId });
    if (explorer && explorer.origin !== `http://127.0.0.1:${s.node.rpc}`) {
      explorer = await d.explorerInfo();
      reloadExplorer();
      await trustExplorer();
    }
  }

  /** The brand panel on the lock and start screens names the chain the node runs. Without data-t a language switch does not put the default 52401 back. */
  function showChainFacts(id) {
    document.querySelectorAll('.lock-facts').forEach((x) => { x.removeAttribute('data-t'); x.textContent = tr('No premine · Chain ID {id} · Open source', { id }); });
  }

  let savingPow = false;
  function showPowOptions() {
    const saved = String(last?.node?.powThreads ?? 'auto');
    const select = el('n-pow-threads');
    select.disabled = savingPow;
    el('n-pow-save').disabled = savingPow || !last?.node || select.value === saved;
    el('n-pow-save').textContent = last?.node?.running ? tr('Save and restart the node') : tr('Save');
  }

  let syncRateTimer;
  function showSyncRate(active, rate) {
    clearTimeout(syncRateTimer);
    el('n-sync').hidden = !active;
    el('n-sync-rate').textContent = Number.isFinite(rate)
      ? tr('{n} blocks/s', { n: rate.toLocaleString(i18n.locale(), { maximumFractionDigits: 2 }) }) : '—';
    if (active) syncRateTimer = setTimeout(() => { el('n-sync-rate').textContent = '—'; }, 15000);
  }

  async function refresh() {
    const s = await d.state();
    if (last?.node.network !== s.node.network || !s.node.running) {
      lastStats = null;
      minedTotal = null;
      heads.reset();
      showSyncRate(false);
      updateDistribution();
      poolDraw++;
    }
    if (last?.node?.powThreads !== s.node.powThreads) el('n-pow-threads').value = String(s.node.powThreads ?? 'auto');
    last = s;
    showPowOptions();
    seedSet = !!s.node.seed;
    if (!seedShown) {
      el('n-seed').value = s.node.seed;
      el('n-access').value = s.node.access ?? (s.node.share ? 'lan' : 'off');
      el('n-public-host').value = s.node.publicHost ?? '';
      el('n-outbound').checked = s.node.p2pOutboundOnly === true;
      el('n-upnp').checked = s.node.upnp === true;
      el('m-power').value = s.miner.power;
      seedShown = true;
    }
    el('m-proofs').checked = s.hashrateProofs !== false;
    el('m-power-value').textContent = `${el('m-power').value} %`;
    el('version').textContent = tr('Version {v}', { v: s.version });
    el('ob-version').textContent = tr('Starting Quinvium {v}', { v: s.version });
    if (s.node.running) showBoot(1);
    el('n-lan').textContent = s.node.lan ? tr('This computer has the address {ip} on the local network.', { ip: s.node.lan }) : '';
    el('n-share-url').textContent = s.node.share && s.node.lan ? tr('Explorer from another computer: {url}', { url: `http://${s.node.lan}:${nodePort()}` }) : '';
    showEndpoints(s);
    el('n-start').disabled = s.node.running;
    el('n-stop').disabled = !s.node.running;
    el('n-network').disabled = s.node.running;
    if (s.node.network) { el('n-network').value = s.node.network; el('net-name').textContent = s.node.network; }
    else if (s.node.preferred && !networkShown) el('n-network').value = s.node.preferred;
    networkShown = true;
    if (s.node.network) showChainFacts(s.node.network === 'mainnet' ? 52401 : 52402);
    followNode(s);
    el('m-start').hidden = s.miner.running;
    el('m-warning').hidden = !s.miner.warning && !(s.miner.blocked && !s.miner.running);
    el('m-warning').textContent = s.miner.warning ?? (!s.miner.running ? s.miner.blocked : '') ?? '';
    el('m-stop').hidden = !s.miner.running;
    setState('m-state', s.miner.running, tr(s.miner.running ? 'Mining is running' : 'Mining is off'));
    setState('n-state', s.node.running, tr(s.node.running ? 'Node is running' : 'Node is not running'));
    el('dot').classList.toggle('on', s.node.running);
    if (!s.node.running) el('status').textContent = tr('Node is not running');
    // Running but not answering yet (start-up, a busy sync): the top bar must not keep saying it is not running.
    else if (el('status').textContent === tr('Node is not running')) el('status').textContent = tr('Starting the node…');
    showLoading(s.miner);
    showMined();
    el('m-shares').textContent = number(s.miner.shares);
    showTemperature(s.miner.gpu);
    document.querySelectorAll('.pool-only').forEach((x) => { x.hidden = !s.miner.pool; });
    // Only what the user really chose is shown as chosen. Without a choice mining runs solo, and the line says so.
    const place = s.miner.pool ? tr('Mining in the pool {name}', { name: s.miner.pool.name || s.miner.pool.address.slice(0, 10) })
      : s.miner.solo ? tr('Solo: you keep every block you find') : tr('No pool chosen: mining runs solo');
    el('m-mode-name').textContent = place;
    showComb(s.miner);
    showMined();
    el('s-about-version').textContent = tr('Version {v}', { v: s.version });
    tail('n-log', s.node.log);
    pruning = false;
    for (const l of s.node.log ?? []) watchPrune(l);
    tail('m-log', s.miner.log);
    requireWallet();
  }

  // The node's one-off database cleanup (--prune) takes minutes before its RPC starts: say so instead of "not reachable".
  const PRUNE_START = /Pruning old state|Úklid starého stavu/;
  const PRUNE_END = /Pruning done|Úklid hotový/;
  let pruning = false;
  const watchPrune = (line) => {
    if (PRUNE_START.test(line)) pruning = true;
    else if (pruning && PRUNE_END.test(line)) pruning = false;
  };
  window.nodeBusy = () => {
    if (!last?.node?.running) return '';
    if (pruning) return tr('The node is cleaning up its database once after the update (about 20 minutes). Balances appear when it finishes.');
    return last.node.stats ? '' : tr('Starting the node…');
  };

  d.onEvent((e) => {
    if (e.type === 'activity') activity();
    if (e.type === 'wallet-link') browserWalletHello(e);
    if (e.type === 'state') refresh();
    if (e.type === 'node-log') { append('n-log', e.line); watchPrune(e.line); }
    if (e.type === 'miner-log') {
      append('m-log', e.line);
      showLoading(e);
      if (last) last.miner.blocks = e.blocks;
      showMined();
      if (e.shares !== undefined) el('m-shares').textContent = number(e.shares);
      showComb({ shares: e.shares ?? last?.miner.shares, blocks: e.blocks });
    }
    if (e.type === 'pool-offer') offerPool(e);
    if (e.type === 'stats') {
      showTemperature(e.gpu);
      if (e.mined) showMined(e.mined);
      const s = e.stats;
      const firstStats = !lastStats;
      const caughtUp = catchingUp(lastStats) && !catchingUp(s);
      lastStats = s;
      if (!document.hidden && !el('tab-explorer').hidden) pages.onNodeAnswer();
      if (firstStats && current === 'mining') drawPools();
      if (caughtUp && current === 'mining') { drawCharts(); showPoolEarnings(); }
      updateDistribution();
      if (!booted) { showBoot(s.peers ? 2 : 1); setTimeout(() => showBoot(3), 1200); }
      el('n-height').textContent = number(s.height);
      showSyncRate(s.syncing || s.behind > 3, e.syncRate);
      el('n-peers').textContent = s.peers;
      el('n-diff').textContent = number(s.difficulty);
      el('n-pool').textContent = s.mempool;
      el('n-chain').textContent = s.chainId ?? '—';
      if (s.chainId) showChainFacts(s.chainId);
      el('m-reward').textContent = `${coin(s.reward)} ${s.currency}`;
      el('m-network').textContent = hashRate(Number(s.hashrate));
      el('n-hint').textContent = !s.peers && last?.node?.p2pOutboundOnly ? tr('Waiting for an outgoing connection to a peer.')
        : tr(s.peers ? 'Your computer verifies the whole chain itself. Your data stays with you.'
        : seedSet ? 'Connecting to the other computer. It needs the Quinvium app open on the same network.'
          : 'Looking for other computers on the local network. For now the chain is only on this one.');
      // While catching up, how many blocks are left: the user sees it moving instead of a bare "syncing".
      const catching = s.behind > 0 ? tr('catching up, {n} blocks left', { n: number(s.behind) }) : tr('syncing');
      el('status').textContent = `${s.network} · ${tr('block {n}', { n: number(s.height) })}${s.syncing || s.behind > 3 ? ` · ${catching}` : ''}`;
      heads.update(s, !document.hidden);
    }
  });

  el('n-start').onclick = async () => {
    const network = el('n-network').value;
    await d.startNode(network);
    await chrome.storage.local.set({ chainId: network === 'mainnet' ? 52401 : 52402 });
    refresh();
  };
  el('n-stop').onclick = async () => { await d.stopNode(); refresh(); };
  el('n-pow-threads').onchange = showPowOptions;
  el('n-pow-save').onclick = async () => {
    const value = el('n-pow-threads').value;
    el('n-pow-error').textContent = '';
    savingPow = true;
    showPowOptions();
    try {
      await d.setNetworkOptions({ powThreads: value === 'auto' ? null : Number(value) });
      await refresh();
    } catch (e) {
      el('n-pow-error').textContent = errorText(e);
    } finally {
      savingPow = false;
      showPowOptions();
    }
  };
  el('n-share-public').onchange = async (e) => {
    e.target.disabled = true;
    try { await window.desktop.setSharePublic(e.target.checked); } finally { e.target.disabled = false; }
  };
  el('n-access').onchange = showAccessOptions;
  el('n-outbound').onchange = showAccessOptions;
  el('n-seed-save').onclick = async () => {
    el('n-seed-error').textContent = '';
    try {
      const access = el('n-access').value;
      await d.setNetworkOptions({
        seed: el('n-seed').value, access, publicHost: el('n-public-host').value,
        p2pOutboundOnly: access === 'off' && el('n-outbound').checked,
        upnp: access === 'internet' ? undefined : el('n-upnp').checked,
      });
      if (access !== 'off') el('n-outbound').checked = false;
      if (access === 'internet') el('n-upnp').checked = last?.node?.upnp === true;
    } catch (e) {
      el('n-seed-error').textContent = errorText(e);
    }
    refresh();
  };
  async function startMining() {
    el('m-error').textContent = '';
    try {
      await d.startMiner({ address: await payoutAddress(), device: el('m-device').value });
      offerSharing();
    } catch (e) {
      el('m-error').textContent = errorText(e);
    }
    refresh();
  }
  /** Asked once, at the first mining start: community nodes keep the Explorer, the website and wallets working when the servers are down. */
  async function offerSharing() {
    const s = await d.state();
    if (s.share?.on || s.share?.asked || !el('share-box').hidden) return;
    const close = () => { el('share-box').hidden = true; };
    el('share-no').onclick = async () => { close(); await d.shareAsked(); };
    el('share-yes').onclick = async () => { close(); try { await d.setSharePublic(true); } finally { refresh(); } };
    el('share-box').hidden = false;
  }
  const stopMining = async () => { await d.stopMiner(); refresh(); };
  el('m-start').onclick = startMining;
  el('m-stop').onclick = stopMining;
  el('a-back').onclick = () => window.showTab('settings');
  el('s-about').onclick = () => window.showTab('about');
  el('m-power').oninput = () => { el('m-power-value').textContent = `${el('m-power').value} %`; };
  el('m-power').onchange = async () => { await d.setPower(el('m-power').value); refresh(); };
  el('m-proofs').onchange = async () => { await d.setProofs(el('m-proofs').checked); refresh(); };
  el('m-wallet').onclick = () => window.showTab('wallet');
  el('s-wallet').onclick = () => window.showTab('wallet');

  // ---- Explorer inside the app, signed in with the app's wallet ---------------------------------
  async function trustExplorer() {
    if (!explorer || !(await requireWallet())) return;
    const { sites = {} } = await chrome.storage.local.get('sites');
    if (!sites[explorer.origin]) await chrome.storage.local.set({ sites: { ...sites, [explorer.origin]: { at: Date.now() } } });
  }
  const explorerUrl = (hash = '') => `${explorer.url}?embedded=1&lang=${i18n.lang()}&theme=${shownTheme()}${hash}`;
  /**
   * A blank Explorer tab told nobody why (tester report of 18 December 2026, Windows pool server after 2.19.1). The tab now says
   * when the page did not load or crashed, shows the page's last errors so they can be reported, and offers a retry and the
   * system browser. A node busy with a slow disk or a pool can take long to answer, so a slow load only gets a note.
   */
  const explorerErrors = [];
  let explorerTimer = null;
  function explorerProblem(text) {
    clearTimeout(explorerTimer);
    if (!text) { el('explorer-fail').hidden = true; return; }
    el('explorer-fail-text').textContent = text;
    el('explorer-fail-log').textContent = explorerErrors.slice(-8).join('\n');
    el('explorer-fail-log').hidden = !explorerErrors.length;
    el('explorer-fail').hidden = false;
  }
  function watchExplorer() {
    clearTimeout(explorerTimer);
    explorerTimer = setTimeout(() => explorerProblem(tr('The Explorer is still loading. A node on a slow disk or a busy pool server can take a while to answer.')), 20_000);
  }
  const view = el('explorer-view');
  function explorerError(message) {
    explorerErrors.push(message);
    if (explorerErrors.length > 40) explorerErrors.splice(0, explorerErrors.length - 40);
    if (!el('explorer-fail').hidden) el('explorer-fail-log').textContent = explorerErrors.slice(-8).join('\n');
  }
  view.addEventListener('console-message', (e) => {
    if (e.level !== 3 && e.level !== 'error') return;
    explorerError(`${e.message} (${String(e.sourceId ?? '').split('/').pop()}:${e.line ?? ''})`);
  });
  const pages = explorerPages({
    view,
    loading() { explorerProblem(null); watchExplorer(); },
    ready() { explorerProblem(null); },
    failed(message) {
      explorerError(message);
      explorerProblem(tr('The Explorer did not load.'));
    },
    navigate({ path, solo }) {
      // Swap and bridge have no Explorer header, as if they were app tabs.
      const target = JSON.stringify(String(path).replace(/^#/, '') || '/');
      view.executeJavaScript(`document.body.classList.toggle('solo', ${!!solo}); window.explorerGo ? window.explorerGo(${target}) : (location.hash = '#' + ${target});`).catch(() => {});
    },
  });
  let openingExplorer;
  async function showExplorerPage(path, solo) {
    // All clicks during startup share the same local origin lookup. Wallet trust
    // remains independent of page loading, so a slow wallet cannot block navigation.
    if (!explorer) {
      openingExplorer ??= d.explorerInfo().catch((e) => {
        explorerError(e.message);
        explorerProblem(tr('The Explorer did not load.'));
        return null;
      }).finally(() => { openingExplorer = null; });
      const info = await openingExplorer;
      if (!info) return;
      if (!explorer) {
        explorer = info;
        trustExplorer().catch(() => {});
      }
    }
    pages.show(explorerUrl(), { path, solo });
  }
  el('explorer-retry').onclick = () => { if (explorer) pages.reload(explorerUrl()); else window.showTab('explorer'); };
  el('explorer-browser').onclick = () => { if (explorer) window.open(explorer.url); };
  window.openExplorer = (path) => window.showTab('explorer', { path: String(path).replace(/^#/, '') });
  const reloadExplorer = () => { if (explorer) pages.reload(explorerUrl()); };
  el('a-docs').onclick = () => window.openExplorer('/api');
  el('a-explorer').onclick = () => window.showTab('explorer');
  el('side-lock').onclick = async () => {
    const status = await walletStatus();
    if (status.initialized && !status.external) await call('lock');
  };
  el('a-update').onclick = () => window.showTab('settings');

  // After signing out, rewards must not keep going to the old address: mining stops and the payout is filled from the new wallet.
  window.onWalletRemoved = async () => {
    showPayout(null);
    await d.stopMiner();
    refresh();
    reloadExplorer();
  };
  window.onWalletChanged = async () => {
    await requireWallet();
    await trustExplorer();
    reloadExplorer();
  };

  // ---- the block tape at the top: the latest blocks as hexagons; a block found by this wallet is black ----------------
  const TAPE = 16;
  const heads = headUpdates({
    limit: TAPE,
    read: (signal, count) => rpc('aether_recentBlocks', [count], AbortSignal.any([signal, AbortSignal.timeout(8000)])),
    wallet() {
      // Only refresh the real overview, never a transfer, approval, lock screen or the copy behind the Send dialog.
      if (!window.appLocked() && el('app').querySelector('#balance')) refreshWallet();
    },
    clear() {
      tapeTop = null;
      el('tape').replaceChildren();
      el('n-blocks').replaceChildren();
    },
    draw: drawTape,
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) heads.update(lastStats, true); });
  let tapeTop = null;
  function drawTape(rows) {
    // A fast sync can advance while this request is in flight. Use the actual
    // heights returned by the node, never the older poll's height as a label.
    const tapeBlocks = new Map(rows.map((b) => [b.number, {
      txs: b.txCount, miner: String(b.miner).toLowerCase(), time: b.timestamp,
    }]));
    const want = [...tapeBlocks.keys()];
    const top = want[0];
    const fresh = tapeTop === null ? null : top;
    tapeTop = top;
    const me = el('m-address').textContent.trim().toLowerCase();
    el('tape').replaceChildren(...want.map((n) => {
      const b = tapeBlocks.get(n);
      const x = document.createElement('button');
      x.className = `blk${n === top ? ' fresh' : ''}${n === fresh ? ' in' : ''}${b && b.miner === me ? ' mine' : ''}`;     // the newest block is honey, a just-arrived one slides in
      x.setAttribute('role', 'listitem');
      x.title = tr('Block {n}', { n: number(n) });
      const num = document.createElement('b');
      num.textContent = number(n);
      const txs = document.createElement('small');
      txs.textContent = b ? tr('{n} tx', { n: b.txs }) : '…';
      x.append(num, txs);
      x.onclick = () => window.openExplorer(`/block/${n}`);
      return x;
    }));
    drawLatest(want, me, tapeBlocks);
  }
  /** Latest blocks on the Network page: the same blocks as the tape, read from this computer's own node. */
  function drawLatest(numbers, me, tapeBlocks) {
    const now = Date.now() / 1000;
    const age = (t) => {
      const s = Math.max(0, Math.round(now - t));
      return s < 90 ? tr('{n} s ago', { n: s }) : s < 5400 ? tr('{n} min ago', { n: Math.round(s / 60) }) : tr('{n} h ago', { n: Math.round(s / 3600) });
    };
    el('n-blocks').replaceChildren(...numbers.slice(0, 8).map((n) => {
      const b = tapeBlocks.get(n);
      const row = document.createElement('tr');
      row.tabIndex = 0;
      row.title = tr('Block {n}', { n: number(n) });
      const cell = (text, cls) => { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; return td; };
      row.append(
        cell(number(n), 'n'),
        cell(b?.time ? age(b.time) : '…'),
        cell(!b ? '…' : b.miner === me ? tr('You') : `${b.miner.slice(0, 6)}…${b.miner.slice(-4)}`, `n${b?.miner === me ? ' you' : ''}`),
        cell(b ? String(b.txs) : '…', 'n'),
      );
      row.onclick = () => window.openExplorer(`/block/${n}`);
      row.onkeydown = (e) => { if (e.key === 'Enter') row.onclick(); };
      return row;
    }));
  }
  el('n-join-open').onclick = () => { el('n-join').open = true; el('n-join').scrollIntoView({ block: 'start', behavior: 'smooth' }); };

  // ---- the honeycomb on the Mining page: a yellow cell per share accepted by the pool, a black one per block found -----
  const COMB = [];
  (() => {
    const r = 21;
    const w = Math.sqrt(3) * r;
    const ns = 'http://www.w3.org/2000/svg';
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 11; x++) {
        const cx = 24 + x * w + (y % 2) * (w / 2);
        const cy = 26 + y * r * 1.5;
        const p = document.createElementNS(ns, 'polygon');
        p.setAttribute('points', Array.from({ length: 6 }, (_, k) => {
          const a = (Math.PI / 180) * (60 * k - 30);
          return `${(cx + (r - 2) * Math.cos(a)).toFixed(1)},${(cy + (r - 2) * Math.sin(a)).toFixed(1)}`;
        }).join(' '));
        el('m-comb').append(p);
        COMB.push(p);
      }
    }
    // Cells fill in a scattered but fixed order, so the comb does not jump between refreshes.
    for (let i = COMB.length - 1, seed = 7; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      const j = seed % (i + 1);
      [COMB[i], COMB[j]] = [COMB[j], COMB[i]];
    }
  })();
  function showComb(m) {
    const n = COMB.length;
    const shares = Number(m?.shares ?? 0) % n;
    const blocks = Math.min(Number(m?.blocks ?? 0), n);
    COMB.forEach((c, i) => {
      c.classList.toggle('lit', i < shares);
      c.classList.toggle('found', i >= n - blocks);
    });
  }

  /** Blocks found: all of them by the payout address on this chain, and how many in this mining session. */
  let minedTotal = null;
  function showMined(m) {
    if (m) minedTotal = m;
    const session = last?.miner.blocks ?? 0;
    const text = minedTotal ? number(minedTotal.blocks) : String(session);
    for (const id of ['m-blocks']) {
      el(id).textContent = text;
      el(id).title = minedTotal ? tr('All blocks of this address; {n} in this session', { n: number(session) }) : '';
    }
  }

  // ---- settings and About ----------------------------------------------------------------------
  /**
   * Updates: a new version is looked up on GitHub; the app downloads it on request and opens it only when its checksum
   * matches both GitHub and quinvium.com. Installing is the user's step. (Signed remote updates exist only on testnet.)
   */
  function showUpdate() {
    if (!last) return;
    const u = last.update;
    const r = last.release ?? {};
    el('s-version').textContent = tr('Version {v}', { v: last.version });
    const latest = r.latest;
    el('s-release').hidden = !latest;
    if (latest) {
      el('s-release-title').textContent = tr('Version {v} is available', { v: latest.version });
      el('s-release-notes').textContent = latest.notes || '';
      el('s-release-notes').hidden = !latest.notes;
      el('s-release-get').disabled = !!r.downloading;
      el('s-release-state').textContent = r.downloading ? tr('Downloading… {p} %', { p: Math.floor((r.downloading.got / Math.max(1, r.downloading.total)) * 100) })
        : r.file ? tr('Downloaded and verified: {file}. Close Quinvium and run the installer.', { file: r.file.split(/[\\/]/).pop() })
          : r.error ? tr('Update failed: {reason}', { reason: r.error }) : '';
    }
    el('s-update').textContent = latest ? ''
      : r.error ? tr('Update failed: {reason}', { reason: r.error })
        : u.downloading ? tr('Downloading version {v}…', { v: u.available })
          : r.checked ? tr('You have the latest version.') : tr('Updates are checked on GitHub every six hours.');
  }
  el('s-check').onclick = async () => {
    el('s-update').textContent = tr('Checking…');
    const r = await d.checkRelease();
    if (last.update.configured) await d.checkUpdate().catch(() => null);
    last = { ...last, release: r };
    showUpdate();
  };
  el('s-release-get').onclick = async () => {
    el('s-release-get').disabled = true;
    el('s-release-state').textContent = tr('Downloading… {p} %', { p: 0 });
    const poll = setInterval(async () => { last = { ...last, ...(await d.state()) }; showUpdate(); }, 1000);
    try { last = { ...last, release: await d.downloadRelease() }; } finally { clearInterval(poll); }
    showUpdate();
  };
  el('s-release-page').onclick = () => { if (last?.release?.latest?.page) window.open(last.release.latest.page); };
  document.querySelectorAll('[data-notify]').forEach((box) => {
    box.onchange = () => d.setNotify(box.dataset.notify, box.checked);
  });
  const showNotify = () => document.querySelectorAll('[data-notify]').forEach((box) => { box.checked = last?.notify?.[box.dataset.notify] !== false; });
  function showAbout() {
    if (!last) return;
    el('a-version').textContent = tr('Version {v}', { v: last.version });
    const s = lastStats;
    if (!s) return;
    const rows = [
      [tr('Network'), s.network], ['Chain ID', s.chainId], [tr('Coin'), s.currency], [tr('Target block time'), `${s.blockTimeTarget} s`],
      [tr('Block reward'), `${coin(s.reward)} ${s.currency}`], [tr('Halving every'), tr('{n} blocks', { n: number(s.halvingInterval) })],
    ];
    el('a-facts').replaceChildren(...rows.map(([k, v]) => {
      const box = document.createElement('div');
      const name = document.createElement('span');
      name.textContent = k;
      const value = document.createElement('b');
      value.textContent = v;
      box.append(name, value);
      return box;
    }));
  }
  el('s-lang').innerHTML = Object.entries(i18n.languages).map(([code, name]) => `<option value="${code}" ${code === i18n.lang() ? 'selected' : ''}>${name}</option>`).join('');
  el('s-lang').onchange = async () => {
    i18n.setLang(el('s-lang').value);
    i18n.apply(document);
    d.setContext({ lang: i18n.lang() });
    distributionTime = 0;
    lockOptions();
    await refresh();
    showUpdate();
    start();
    reloadExplorer();
    drawPools();
  };

  // Theme: light by default, or dark (true black), or following the system. The Explorer in the app gets the same.
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* no storage */ } } };
  const themeChoice = () => store.get('aether.theme') ?? 'light';
  function shownTheme() {
    const c = themeChoice();
    return c === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : c;
  }
  function applyTheme() {
    document.documentElement.dataset.theme = shownTheme();
    el('s-theme').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.themeSet === themeChoice()));
  }
  el('s-theme').querySelectorAll('button').forEach((b) => {
    b.onclick = () => { store.set('aether.theme', b.dataset.themeSet); applyTheme(); reloadExplorer(); };
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); if (themeChoice() === 'system') reloadExplorer(); });
  applyTheme();


  /**
   * The quinvium command in the terminal. The app adds the path only on a click; it never touches system settings by itself.
   * On Windows never `setx PATH "%PATH%;…"`: it truncates the path to 1024 characters and PowerShell does not expand %PATH%.
   */
  d.cliPath().then((cli) => {
    if (!cli) return;
    el('s-cli').hidden = false;
    el('s-cli-line').textContent = cli.line;
    el('s-cli-copy').onclick = () => navigator.clipboard.writeText(cli.line);
    el('s-cli-install').onclick = async () => {
      el('s-cli-install').disabled = true;
      const r = await d.cliInstall().catch((e) => ({ ok: false, error: e.message }));
      el('s-cli-state').textContent = !r.ok ? tr('It did not work: {error}', { error: r.error })
        : r.added ? tr('Done. Open a new terminal and type quinvium --help.') : tr('The quinvium command is already set up. Open a new terminal and type quinvium --help.');
      el('s-cli-install').disabled = false;
    };
  });

  // ---- Send and Receive open as a dialog over the window, as in the design; the wallet stays visible behind it ----------
  const walletApp = el('app');
  const veil = el('w-veil');
  const ghost = document.createElement('div');     // a still copy of the wallet overview behind the dialog
  ghost.className = 'w-ghost';
  ghost.inert = true;
  ghost.hidden = true;
  let overviewCopy = '';
  let sendAsked = false;
  let sendOpen = false;
  let activityShown = false;
  const isOverview = () => !!walletApp.querySelector('#send');
  function setSendDialog(on) {
    sendOpen = on;
    document.body.classList.toggle('w-dialog', on);
    if (on) {
      ghost.innerHTML = overviewCopy;
      if (ghost.parentElement !== walletApp.parentElement) walletApp.before(ghost);
    } else ghost.replaceChildren();
    ghost.hidden = !on;
    veil.hidden = !on && el('recv').hidden;
  }
  /** The balance's decimals in grey, the whole part in white, as in the design. */
  function splitBalance() {
    const b = walletApp.querySelector('#balance');
    const t = b?.firstChild;
    if (!t || t.nodeType !== Node.TEXT_NODE) return;
    const m = /^(.*?\d)([.,]\d+)(\s*)$/.exec(t.textContent);
    if (!m) return;
    const dec = document.createElement('span');
    dec.className = 'dec';
    dec.textContent = m[2];
    t.textContent = m[1];
    t.after(dec, m[3]);
  }
  new MutationObserver(() => {
    if (isOverview()) {
      if (sendOpen) setSendDialog(false);
      splitBalance();
      const recv = walletApp.querySelector('#deposit span');
      if (recv && recv.textContent !== tr('Receive')) recv.textContent = tr('Receive');
      // Activity first, as in the design: shown once when the wallet opens, then the user's own choice stays.
      if (!activityShown) { activityShown = true; walletApp.querySelector('[data-view=activity]:not(.active)')?.click(); }
      return;
    }
    if (sendAsked && walletApp.querySelector('.screen-head')) { sendAsked = false; setSendDialog(true); }
    else if (sendOpen && !walletApp.querySelector('.screen-head, .done-screen')) setSendDialog(false);
  }).observe(walletApp, { childList: true, subtree: true, characterData: true });

  function openReceive() {
    const addr = walletApp.querySelector('#addr')?.title;
    if (!addr) return;
    el('recv-qr').innerHTML = window.quinviumQr.svg(addr);
    el('recv-name').textContent = walletApp.querySelector('#accounts strong')?.textContent ?? '';
    el('recv-addr').textContent = addr;
    const net = walletApp.querySelector('#net');
    const coin = walletApp.querySelector('#balance small')?.textContent || 'QU';
    el('recv-note').textContent = tr('Send only {coin} on {network} to this address. Coins sent from another network can be lost.',
      { coin, network: net?.selectedOptions[0]?.textContent ?? 'Quinvium' });
    el('recv-copy').firstElementChild.textContent = tr('Copy address');
    el('recv-x').title = tr('Close');
    el('recv-x').setAttribute('aria-label', tr('Close'));
    el('recv').hidden = false;
    veil.hidden = false;
    el('recv-copy').focus();
  }
  function closeReceive() { el('recv').hidden = true; veil.hidden = !sendOpen; }
  el('recv-x').onclick = closeReceive;
  el('recv-copy').onclick = async () => {
    await navigator.clipboard.writeText(el('recv-addr').textContent).catch(() => {});
    el('recv-copy').firstElementChild.textContent = tr('Copied');
  };
  // The wallet's own Deposit screen is replaced by the dialog; Send keeps the wallet's steps, shown in the dialog.
  walletApp.addEventListener('click', (e) => {
    if (e.target.closest('#deposit')) { e.preventDefault(); e.stopImmediatePropagation(); openReceive(); return; }
    if (e.target.closest('#send')) { overviewCopy = walletApp.innerHTML; sendAsked = true; }
  }, true);
  veil.onclick = () => { if (!el('recv').hidden) closeReceive(); else walletApp.querySelector('#back')?.click(); };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!el('recv').hidden) closeReceive();
    else if (sendOpen) walletApp.querySelector('#back')?.click();
  });

  i18n.apply(document);
  window.showTab('mining');
  setInterval(drawCharts, CHART_MS);
  setInterval(showPoolEarnings, CHART_MS * 3);

  function lockOptions(minutes = el('s-lock').value === '' ? 15 : Number(el('s-lock').value)) {
    el('s-lock').innerHTML = LOCK_TIMES.map((m) => `<option value="${m}" ${m === minutes ? 'selected' : ''}>${m ? tr('{n} minutes', { n: m }) : tr('Only when the app starts')}</option>`).join('');
  }
  // ---- the P2P bell in the top bar --------------------------------------------------------------------------------
  /**
   * Trades on the P2P market where it is this wallet's turn, counted on the bell, and the ones where it waits for the other
   * side (wish of 19 December 2026: a seller did not see that a buyer had locked USDT and was waiting). The bell reads the
   * app's own node every minute (wallet/p2p-alerts.js, the same file as the Explorer's bell); a trade that newly needs the
   * wallet also gets a system notification. A click opens the trade on the P2P page.
   */
  const BELL_MS = 60_000;
  const bell = { items: [], seen: null, address: null, remote: new Map(), timer: null, deploy: null };
  const bellAmount = (wei, decimals) => (Number(BigInt(wei) / 10n ** BigInt(Math.max(0, decimals - 8))) / 10 ** Math.min(decimals, 8)).toLocaleString(i18n.locale(), { maximumFractionDigits: 4 });
  function bellText(x) {
    const v = { qu: bellAmount(x.qu, 18), other: bellAmount(x.other, x.pair.decimals), coin: 'QU', symbol: x.pair.symbol, network: x.pair.network };
    switch (x.kind) {
      case 'lockQu': return tr('The buyer locked {other} {symbol} for you. Lock {qu} {coin} to continue.', v);
      case 'commit': return tr('Someone took your buy offer: {qu} {coin} for {other} {symbol}. Confirm the trade.', v);
      case 'lockOther': return tr('Lock {other} {symbol} on {network} to get {qu} {coin}.', v);
      case 'claimQu': return tr('The seller locked {qu} {coin} for you. Claim it.', v);
      case 'claimOther': return tr('The buyer claimed the {coin}. Claim your {other} {symbol}.', v);
      case 'refundQu': return tr('The buyer did not claim {qu} {coin}. Take it back.', v);
      case 'buyerComing': return tr('Someone is buying {qu} {coin} from you for {other} {symbol}. Waiting for them to lock the {symbol}.', v);
      case 'waitSeller': return tr('Your {symbol} is locked. Waiting for the seller to lock {qu} {coin}.', v);
      case 'waitClaim': return tr('Your {coin} is locked. Waiting for the buyer to claim it.', v);
      default: return tr('You took a buy offer for {qu} {coin}. Waiting for the buyer to confirm the trade.', v);
    }
  }
  const bellLeft = (sec) => {
    const s = Math.max(60, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? tr('{h} h {m} min left', { h, m }) : tr('{m} min left', { m });
  };
  async function checkBell() {
    clearTimeout(bell.timer);
    bell.timer = setTimeout(checkBell, BELL_MS);
    const status = await walletStatus();
    const address = status.initialized && status.unlocked ? await payoutAddress() : null;
    if (address !== bell.address) { bell.address = address; bell.seen = null; bell.items = []; }
    if (!address || !window.QuinviumP2PAlerts || document.hidden && bell.seen) { drawBell(); return; }
    try {
      const provider = await chain();
      const chainId = Number(await rpc('eth_chainId'));
      bell.deploy ??= await (await fetch(`${nodeUrl()}/deployments.json`)).json();
      const dep = bell.deploy[chainId];
      if (!dep?.p2pExchange || !abi.P2PExchange || !abi.AtomicSwap) { bell.items = []; drawBell(); return; }
      const found = (await Promise.all((dep.p2pPairs ?? []).map((pair, i) => {
        if (pair.rpc && !bell.remote.has(pair.rpc)) bell.remote.set(pair.rpc, new ethers.JsonRpcProvider(pair.rpc, undefined, { staticNetwork: true }));
        return window.QuinviumP2PAlerts.check({ ethers, provider, contracts: abi, exchange: dep.p2pExchange, pair, account: address, remote: bell.remote.get(pair.rpc) ?? null })
          .then((list) => list.map((x) => ({ ...x, pair, pairIndex: i }))).catch(() => []);
      }))).flat();
      if (address !== bell.address) return;
      const fresh = found.filter((x) => x.act && bell.seen && !bell.seen.has(`${x.id}:${x.kind}`));
      bell.seen = new Set(found.map((x) => `${x.id}:${x.kind}`));
      bell.items = found;
      for (const x of fresh.slice(0, 2)) d.notifyP2P?.(bellText(x)).catch(() => {});
    } catch { /* the node is starting or busy: the next round tries again */ }
    drawBell();
  }
  function drawBell() {
    el('bell-wrap').hidden = !bell.address;
    const act = bell.items.filter((x) => x.act);
    el('bell-badge').hidden = !act.length;
    el('bell-badge').textContent = act.length > 9 ? '9+' : String(act.length);
    el('bell-btn').classList.toggle('has-act', !!act.length);
    const now = Date.now() / 1000;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const row = (x, i) => `<button type="button" class="bell-item${x.act ? ' act' : ''}" data-bell="${i}"><span class="bell-dot" aria-hidden="true"></span><span class="bell-body">
        <b>${esc(x.iSell ? tr('Sell') : tr('Buy'))} ${esc(bellAmount(x.qu, 18))} QU <span class="bell-id">#${x.id}</span></b>
        <span>${esc(bellText(x))}</span>${x.deadline && x.deadline > now ? `<small>${esc(bellLeft(x.deadline - now))}</small>` : ''}</span></button>`;
    bell.list = [...act, ...bell.items.filter((x) => !x.act)];
    el('bell-pop').innerHTML = `<div class="bell-head"><strong>${esc(tr('Notifications'))}</strong><button type="button" class="bell-open" data-bell="p2p">${esc(tr('Open P2P'))}</button></div>
      ${bell.list.length ? `<div class="bell-list">${bell.list.map(row).join('')}</div>` : `<p class="bell-empty">${esc(tr('Nothing waits for you on the P2P market.'))}</p>`}`;
  }
  {
    const pop = el('bell-pop');
    const close = () => { pop.hidden = true; el('bell-btn').setAttribute('aria-expanded', 'false'); };
    el('bell-btn').onclick = (e) => {
      e.stopPropagation();
      pop.hidden = !pop.hidden;
      el('bell-btn').setAttribute('aria-expanded', String(!pop.hidden));
      if (!pop.hidden) checkBell();
    };
    pop.onclick = (e) => {
      const b = e.target.closest('[data-bell]');
      if (!b) return;
      close();
      const x = bell.list?.[Number(b.dataset.bell)];
      window.showTab('p2p', x ? { path: `/p2p?${x.pairIndex ? `pair=${x.pairIndex}&` : ''}trade=${x.id}` } : {});
    };
    document.addEventListener('click', (e) => { if (!e.target.closest('#bell-wrap')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkBell(); });
  }

  (async () => {
    const minutes = (await wallet('autoLock'))?.result ?? 15;
    lockOptions(minutes);
    el('s-lock').onchange = () => call('setAutoLock', { minutes: Number(el('s-lock').value) });
    const lockState = await walletStatus();
    lockKnown = true;
    if (lockState.initialized && !lockState.unlocked) showLock();
    else window.resumeApproval();
    setInterval(followWallet, CHART_MS);
    setTimeout(checkBell, 5000);   // after the node has started
    const devices = await d.listDevices();
    el('m-device').innerHTML = `<option value="all">${tr('All cards')}</option>${devices.map((x) => `<option value="${x.id}">${x.name.replace(/[<>&]/g, '')}</option>`).join('')}`;
    el('m-card').textContent = devices.length === 1 ? devices[0].name : devices.length ? tr('{n} graphics cards', { n: devices.length }) : tr('No graphics card found');
    fillAddress();
    const s = await d.state();
    // The remembered network (mainnet by default) before the node starts, not the first option of the list.
    if (!s.node.running && s.node.preferred) el('n-network').value = s.node.preferred;
    if (!s.node.running) el('n-start').click();
    refresh();
  })();
})();

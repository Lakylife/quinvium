// The browser window: tabs, the toolbar and the bookmarks bar. Everything a website controls (its title, address and
// icon) is shown as text or as an image, never as HTML.
(() => {
  const qb = window.qb;
  const { t, apply } = window.QuI18n;
  const $ = (id) => document.getElementById(id);
  const ICONS = {
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    house: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17v.01"/></svg>',
    onion: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c.4 1.8 1.6 2.9 3.4 4.1a7.3 7.3 0 1 1-6.8 0C10.4 6.4 11.6 5.3 12 3.5z"/><path d="M12 9.6a4.4 4.4 0 0 0 0 8.8M12 12.4a1.6 1.6 0 0 0 0 3.2"/></svg>',
    mask: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.6C3 8.2 4.1 7 5.5 7h13C19.9 7 21 8.2 21 9.6c0 4-2.3 7-5 7-1.8 0-2.4-1.7-4-1.7s-2.2 1.7-4 1.7c-2.7 0-5-3-5-7z"/><circle cx="8.2" cy="11.2" r="1.5"/><circle cx="15.8" cy="11.2" r="1.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 19 6v5.6c0 4.3-2.9 7.8-7 9.2-4.1-1.4-7-4.9-7-9.2V6z"/></svg>',
  };
  // Only the constant icons above are parsed as markup.
  const icon = (name) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = ICONS[name];
    return tpl.content.firstElementChild;
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const logo = () => {
    const img = el('img');
    img.src = '../pages/assets/q.svg';
    img.alt = '';
    return img;
  };
  /** A website's icon: the browser sends only data: images, fetched through the tab's own connection. */
  const siteIcon = (src) => {
    if (!/^data:image\//.test(src ?? '')) return icon('globe');
    const img = el('img');
    img.alt = '';
    img.addEventListener('error', () => img.replaceWith(icon('globe')), { once: true });
    img.src = src;
    return img;
  };

  apply(document, { direction: false });
  document.body.classList.add(`os-${qb.platform}`);
  const address = $('address');
  let state = { tabs: [], activeId: null, wallet: null, dark: false, kind: 'normal', bookmarks: [], bookmark: null };
  let editing = false;
  const active = () => state.tabs.find((x) => x.id === state.activeId) ?? null;

  function favicon(tab) {
    if (tab.loading) return el('span', 'spinner');
    const kind = tab.display.kind;
    if (kind === 'home' || kind === 'name' || kind === 'page') return logo();
    if (kind === 'tor') return icon('onion');
    if (kind === 'error') return icon('warn');
    if (tab.favicon) return siteIcon(tab.favicon);
    return icon(kind === 'onion' ? 'onion' : 'globe');
  }

  function renderTabs() {
    const box = $('tabs');
    box.replaceChildren(...state.tabs.map((tab) => {
      const on = tab.id === state.activeId;
      const item = el('div', `tab${on ? ' active' : ''}`);
      item.setAttribute('role', 'tab');
      item.setAttribute('aria-selected', String(on));
      item.title = tab.title;
      const fav = el('span', 'fav');
      fav.append(favicon(tab));
      const close = el('button', 'close');
      close.type = 'button';
      close.title = t('tab.close');
      close.setAttribute('aria-label', t('tab.close'));
      close.append(icon('close'));
      close.addEventListener('click', (e) => { e.stopPropagation(); qb.closeTab(tab.id); });
      item.append(fav, el('span', 'title', tab.title), close);
      item.addEventListener('mousedown', (e) => {
        if (e.button === 1) { e.preventDefault(); qb.closeTab(tab.id); }
        else if (e.button === 0 && !e.target.closest('.close') && !on) qb.selectTab(tab.id);
      });
      return item;
    }));
    narrowTabs();
  }

  /** Many tabs: only their icons. */
  function narrowTabs() {
    const box = $('tabs');
    const width = box.parentElement.clientWidth - 140;
    const narrow = state.tabs.length > 0 && width / state.tabs.length < 96;
    for (const item of box.children) item.classList.toggle('narrow', narrow);
  }

  function renderAddress(tab) {
    const shown = tab?.display ?? { kind: 'home', short: '', full: '' };
    if (!editing) address.value = shown.kind === 'home' || shown.kind === 'tor' ? '' : shown.short;
    const badge = $('badge');
    badge.className = `badge ${shown.kind}`;
    badge.replaceChildren();
    const titles = {
      home: 'badge.home', name: 'badge.name', secure: 'badge.secure', insecure: 'badge.insecure', local: 'badge.local',
      onion: 'badge.onion', tor: 'window.tor', page: 'app.name',
    };
    badge.title = titles[shown.kind] ? t(titles[shown.kind]) : '';
    if (shown.kind === 'home' || shown.kind === 'page') badge.append(logo());
    else if (shown.kind === 'tor') badge.append(icon('onion'));
    else if (shown.kind === 'name') badge.append(icon('check'), document.createTextNode(t('badge.nameShort')));
    else if (shown.kind === 'onion') badge.append(icon('onion'), document.createTextNode(t('badge.onionShort')));
    else if (shown.kind === 'secure') badge.append(icon('lock'));
    else if (shown.kind === 'insecure') badge.append(icon('warn'), document.createTextNode(t('badge.insecure')));
    else if (shown.kind === 'local') badge.append(icon('house'));
    else if (shown.kind === 'error') badge.append(icon('warn'));
    else if (tab) badge.append(icon('globe'));
    // The star: hidden on pages that cannot be kept (the home page, settings), yellow on a bookmark.
    const star = $('star');
    star.hidden = state.bookmark == null;
    star.classList.toggle('on', !!state.bookmark);
    const label = t(state.bookmark ? 'bm.remove' : 'bm.add');
    star.title = label;
    star.setAttribute('aria-label', label);
  }

  const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  /** A balance in wei as coins, at most four decimals, in the language's number format. */
  function coins(hex) {
    const wei = BigInt(hex);
    const unit = 10n ** 18n;
    const nf = new Intl.NumberFormat(window.QuI18n.locale);
    const frac = (wei % unit).toString().padStart(18, '0').slice(0, 4).replace(/0+$/, '');
    const sep = nf.formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.';
    return `${nf.format(wei / unit)}${frac ? `${sep}${frac}` : ''}`;
  }

  function renderWallet(w) {
    const chip = $('wallet');
    chip.hidden = !w;
    if (!w) return;
    chip.classList.toggle('open', !!w.open);
    chip.classList.toggle('locked', !w.unlocked);
    let label = t('wallet.button');
    let amount = '';
    if (w.initialized === false) label = t('wallet.create');
    else if (w.initialized && !w.unlocked) label = t('wallet.locked');
    else if (w.unlocked && w.address) {
      label = short(w.address);
      if (w.balance) amount = `${coins(w.balance)} ${w.symbol ?? 'QU'}`;
    }
    $('wallet-label').textContent = label;
    $('wallet-amount').textContent = amount;
    $('wallet-turn').hidden = !w.p2p;
    $('wallet-turn').textContent = w.p2p || '';
    $('wallet-turn').title = w.p2p ? t('wallet.tradeTurn', { n: w.p2p }) : '';
  }

  /** "connecting 45 %", "connected" or "not connected", for Tor in a chip. */
  function torText(tor) {
    if (!tor || tor.state === 'ready') return t('tor.ready');
    if (tor.state === 'failed') return t('tor.failed');
    return tor.progress ? t('tor.chipPct', { n: tor.progress }) : t('tor.chipConnecting');
  }
  const dotClass = (tor) => `dot${tor?.state === 'ready' ? ' ready' : tor?.state === 'failed' ? ' failed' : ''}`;

  function renderMode() {
    const mode = $('mode');
    const conn = $('connection');
    mode.hidden = state.kind === 'normal';
    if (state.kind === 'private') {
      mode.replaceChildren(icon('mask'), el('span', '', t('window.private')));
      mode.title = t('window.privateSub');
    } else if (state.kind === 'tor') {
      mode.replaceChildren(icon('onion'), el('span', '', 'Tor'), el('span', dotClass(state.tor)), el('span', 'state', torText(state.tor)));
      mode.title = t('window.torSub');
    }
    // A normal or private window whose websites go through Tor or a VPN provider's proxy says so.
    const routed = state.kind !== 'tor' && state.connection && state.connection !== 'direct';
    conn.hidden = !routed;
    if (routed) {
      if (state.connection === 'tor') {
        conn.replaceChildren(icon('onion'), el('span', '', 'Tor'), el('span', dotClass(state.tor)));
        conn.title = `${t('conn.tor')}: ${torText(state.tor)}`;
      } else {
        conn.replaceChildren(icon('shield'), el('span', '', 'VPN'));
        conn.title = t('conn.custom');
      }
    }
  }

  /** The update button: a new version, its download, a failure, or what happened at the last restart. */
  function renderUpdate() {
    const u = state.update;
    const button = $('update');
    button.hidden = !u;
    if (!u) return;
    const texts = {
      available: [t('upd.button'), t('upd.buttonTitle', { v: u.version })],
      downloading: [t('upd.downloading', { p: u.progress ?? 0 }), t('upd.downloadingTitle', { v: u.version })],
      verifying: [t('upd.verifying'), t('upd.verifyingTitle')],
      installing: [t('upd.restarting'), t('upd.restartingTitle')],
      failed: [t('upd.failedShort'), t('upd.failedTitle')],
      done: [t('upd.doneShort', { v: u.version }), t('upd.doneTitle', { v: u.version })],
      restored: [t('upd.restoredShort'), t('upd.restoredTitle', { v: u.version })],
    }[u.state] ?? [t('upd.button'), ''];
    $('update-label').textContent = texts[0];
    button.title = texts[1];
    button.setAttribute('aria-label', texts[1] || texts[0]);
    button.className = `update-chip${['downloading', 'verifying', 'installing'].includes(u.state) ? ' busy' : ''}${u.state === 'failed' || u.state === 'restored' ? ' failed' : ''}${u.state === 'done' ? ' done' : ''}`;
    button.disabled = ['downloading', 'verifying', 'installing'].includes(u.state);
  }

  function renderBar() {
    const bar = $('bar');
    const list = state.bookmarks ?? [];
    bar.hidden = !list.length;
    bar.replaceChildren(...list.map((b) => {
      const item = el('button', 'bm');
      item.type = 'button';
      item.title = `${b.title}\n${b.url}`;
      item.append(b.icon ? siteIcon(b.icon) : (/^quinvium:/.test(b.url) ? logo() : icon('globe')), el('span', '', b.title));
      item.addEventListener('click', (e) => qb.openBookmark(b.id, e.metaKey || e.ctrlKey ? 'tab' : 'here'));
      item.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); qb.openBookmark(b.id, 'background'); } });
      item.addEventListener('contextmenu', (e) => { e.preventDefault(); qb.bookmarkMenu(b.id, e.clientX, e.clientY); });
      return item;
    }));
  }

  function render() {
    document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
    for (const kind of ['normal', 'private', 'tor']) document.body.classList.toggle(`kind-${kind}`, state.kind === kind);
    const tab = active();
    renderTabs();
    $('back').disabled = !tab?.canGoBack;
    $('forward').disabled = !tab?.canGoForward;
    document.body.classList.toggle('loading', !!tab?.loading);
    $('reload').title = t(tab?.loading ? 'nav.stop' : 'nav.reload');
    renderAddress(tab);
    renderWallet(state.wallet);
    renderMode();
    renderUpdate();
    renderBar();
    const theme = t(state.dark ? 'theme.light' : 'theme.dark');
    $('theme').title = theme;
    $('theme').setAttribute('aria-label', theme);
    const app = state.kind === 'normal' ? t('app.name') : `${t(state.kind === 'tor' ? 'window.tor' : 'window.private')} – ${t('app.name')}`;
    document.title = tab ? `${tab.title} – ${app}` : app;
  }

  $('new-tab').addEventListener('click', () => qb.newTab());
  $('back').addEventListener('click', () => qb.nav('back'));
  $('forward').addEventListener('click', () => qb.nav('forward'));
  $('reload').addEventListener('click', () => qb.nav(active()?.loading ? 'stop' : 'reload'));
  $('wallet').addEventListener('click', () => qb.toggleWallet());
  $('theme').addEventListener('click', () => qb.toggleTheme());
  $('star').addEventListener('click', () => qb.toggleBookmark());
  $('connection').addEventListener('click', () => qb.openConnection());
  $('update').addEventListener('click', () => qb.update());
  $('mode').addEventListener('click', () => { if (state.kind === 'tor') qb.openConnection(); });
  $('more').addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    qb.menu(r.left, r.bottom + 4);
  });
  $('address-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = address.value.trim();
    if (!value) return;
    editing = false;
    qb.go(value);
    address.blur();
  });
  address.addEventListener('focus', () => {
    editing = true;
    const tab = active();
    if (tab && tab.display.kind !== 'home' && tab.display.kind !== 'tor') address.value = tab.display.full;
    requestAnimationFrame(() => address.select());
  });
  address.addEventListener('blur', () => { editing = false; render(); });
  address.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    editing = false;
    render();
    address.blur();
  });
  qb.onFocusAddress(() => { address.focus(); address.select(); });
  qb.onState((s) => {
    // Another language in Settings: the fixed texts are filled in again, the rest by render().
    if (s.lang && s.lang !== window.QuI18n.lang) { window.QuI18n.setLang(s.lang); apply(document, { direction: false }); }
    state = s;
    render();
  });
  window.addEventListener('resize', narrowTabs);
  render();
  qb.ready();
})();

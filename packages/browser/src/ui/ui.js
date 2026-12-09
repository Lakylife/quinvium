// The browser window: tabs and the toolbar. Everything a website controls (its title, address and icon) is shown as
// text or as an image, never as HTML.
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

  apply(document);
  document.body.classList.add(`os-${qb.platform}`);
  const address = $('address');
  let state = { tabs: [], activeId: null, wallet: {}, dark: false };
  let editing = false;
  const active = () => state.tabs.find((x) => x.id === state.activeId) ?? null;

  function favicon(tab) {
    if (tab.loading) return el('span', 'spinner');
    if (tab.display.kind === 'home' || tab.display.kind === 'name') return logo();
    if (tab.display.kind === 'error') return icon('warn');
    if (tab.favicon) {
      const img = el('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.replaceWith(icon('globe')), { once: true });
      img.src = tab.favicon;
      return img;
    }
    return icon('globe');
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
    if (!editing) address.value = shown.kind === 'home' ? '' : shown.short;
    const badge = $('badge');
    badge.className = `badge ${shown.kind}`;
    badge.replaceChildren();
    const titles = { home: 'badge.home', name: 'badge.name', secure: 'badge.secure', insecure: 'badge.insecure', local: 'badge.local' };
    badge.title = titles[shown.kind] ? t(titles[shown.kind]) : '';
    if (shown.kind === 'home') badge.append(logo());
    else if (shown.kind === 'name') badge.append(icon('check'), document.createTextNode(t('badge.nameShort')));
    else if (shown.kind === 'secure') badge.append(icon('lock'));
    else if (shown.kind === 'insecure') badge.append(icon('warn'), document.createTextNode(t('badge.insecure')));
    else if (shown.kind === 'local') badge.append(icon('house'));
    else if (shown.kind === 'error') badge.append(icon('warn'));
    else if (tab) badge.append(icon('globe'));
  }

  const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  /** A balance in wei as coins, at most four decimals, in the language's number format. */
  function coins(hex) {
    const wei = BigInt(hex);
    const unit = 10n ** 18n;
    const nf = new Intl.NumberFormat(window.QuI18n.lang);
    const frac = (wei % unit).toString().padStart(18, '0').slice(0, 4).replace(/0+$/, '');
    const sep = nf.formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.';
    return `${nf.format(wei / unit)}${frac ? `${sep}${frac}` : ''}`;
  }

  function renderWallet(w) {
    const chip = $('wallet');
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
  }

  function render() {
    document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
    const tab = active();
    renderTabs();
    $('back').disabled = !tab?.canGoBack;
    $('forward').disabled = !tab?.canGoForward;
    document.body.classList.toggle('loading', !!tab?.loading);
    $('reload').title = t(tab?.loading ? 'nav.stop' : 'nav.reload');
    renderAddress(tab);
    renderWallet(state.wallet ?? {});
    const theme = t(state.dark ? 'theme.light' : 'theme.dark');
    $('theme').title = theme;
    $('theme').setAttribute('aria-label', theme);
    document.title = tab ? `${tab.title} – ${t('app.name')}` : t('app.name');
  }

  $('new-tab').addEventListener('click', () => qb.newTab());
  $('back').addEventListener('click', () => qb.nav('back'));
  $('forward').addEventListener('click', () => qb.nav('forward'));
  $('reload').addEventListener('click', () => qb.nav(active()?.loading ? 'stop' : 'reload'));
  $('wallet').addEventListener('click', () => qb.toggleWallet());
  $('theme').addEventListener('click', () => qb.toggleTheme());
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
    if (tab && tab.display.kind !== 'home') address.value = tab.display.full;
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
  qb.onState((s) => { state = s; render(); });
  window.addEventListener('resize', narrowTabs);
  render();
  qb.ready();
})();

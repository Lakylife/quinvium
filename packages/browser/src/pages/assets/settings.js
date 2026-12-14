// Settings: the connection (directly, Tor, or a VPN provider's proxy), the language, the look, the bookmarks bar and
// updates (what was found, the download, the error if a check failed).
(() => {
  const { t, apply } = window.QuI18n;
  const api = window.quinviumPage;
  const $ = (id) => document.getElementById(id);
  apply(document);
  document.title = t('set.title');

  let current = null;
  const mode = () => document.querySelector('input[name="mode"]:checked')?.value ?? 'direct';

  function fields() {
    const custom = mode() === 'custom';
    const socks = $('ptype').value === 'socks5';
    $('proxy-fields').hidden = !custom;
    $('socks-note').hidden = !custom || !socks;
    for (const e of document.querySelectorAll('.auth')) e.hidden = socks;
  }

  function torLine(s) {
    const line = $('tor-status');
    const show = mode() === 'tor' || current?.proxy.mode === 'tor';
    line.hidden = !show || !s;
    if (!s || !show) return;
    $('tor-dot').className = `dot${s.state === 'ready' ? ' ready' : s.state === 'failed' ? ' failed' : ''}`;
    let text = t('tor.connecting');
    if (s.state === 'ready') text = t('tor.readyLong');
    else if (s.state === 'failed') text = t('tor.failedLong');
    else if (s.state === 'downloading') text = t('tor.downloading', { n: s.progress ?? 0 });
    else if (s.state === 'verifying') text = t('tor.verifying');
    else if (s.progress) text = t('tor.connectingPct', { n: s.progress });
    else if (s.state === 'off') text = t('tor.off');
    $('tor-text').textContent = text;
  }

  async function load() {
    current = await api.settings.get();
    if (!current || current.error) return;
    const p = current.proxy;
    const radio = document.querySelector(`input[name="mode"][value="${p.mode}"]`);
    if (radio) radio.checked = true;
    $('ptype').value = p.type;
    $('phost').value = p.host;
    $('pport').value = p.port || '';
    $('puser').value = p.user;
    $('ppass').value = '';
    $('ppass').placeholder = p.password ? t('set.passwordKept') : '';
    const languages = $('language');
    if (!languages.options.length) {
      for (const l of current.languages ?? []) {
        const option = document.createElement('option');
        option.value = l.code;
        option.textContent = l.name;
        option.lang = l.code;
        languages.append(option);
      }
    }
    languages.value = current.language;
    $('theme').value = current.theme;
    $('bar').checked = current.bookmarksBar;
    $('version').textContent = t('set.version', { v: current.version });
    fields();
    torLine(current.tor);
  }

  const ERRORS = { host: 'set.errHost', port: 'set.errPort', user: 'set.errUser', password: 'set.errPassword' };
  $('save').addEventListener('click', async () => {
    $('saved').hidden = true;
    $('error').hidden = true;
    const change = {
      proxy: { mode: mode(), type: $('ptype').value, host: $('phost').value.trim(), port: Number($('pport').value.trim()) || 0, user: $('puser').value.trim() },
    };
    const auth = change.proxy.mode === 'custom' && change.proxy.type !== 'socks5';
    if (auth && $('ppass').value) change.password = $('ppass').value;
    if (auth && !change.proxy.user) change.password = '';
    const answer = await api.settings.set(change);
    if (answer?.error) {
      $('error').textContent = t(ERRORS[answer.error] ?? 'set.errOther');
      $('error').hidden = false;
      return;
    }
    $('saved').textContent = t(answer?.passwordInMemory ? 'set.savedInMemory' : 'set.saved');
    $('saved').hidden = false;
    await load();
  });
  for (const r of document.querySelectorAll('input[name="mode"]')) r.addEventListener('change', () => { fields(); torLine(current?.tor); });
  $('ptype').addEventListener('change', fields);
  // The browser reloads this page (and every built-in page) in the new language.
  $('language').addEventListener('change', () => api.settings.set({ language: $('language').value }));
  $('theme').addEventListener('change', () => api.settings.set({ theme: $('theme').value }));
  $('bar').addEventListener('change', () => api.settings.set({ bookmarksBar: $('bar').checked }));

  // ---- updates ----
  const UPDATE_ERRORS = {
    http: 'upd.errHttp', feed: 'upd.errFeed', 'sums-missing': 'upd.errSumsMissing', 'sums-differ': 'upd.errSumsDiffer',
    'chain-unreachable': 'upd.errChainUnreachable', 'chain-bad': 'upd.errChainBad', 'chain-missing': 'upd.errChainMissing',
    'chain-withdrawn': 'upd.errChainWithdrawn', size: 'upd.errSize', hash: 'upd.errHash', unpack: 'upd.errUnpack',
    'not-browser': 'upd.errNotBrowser', version: 'upd.errVersion', signature: 'upd.errSignature', dev: 'upd.errDev',
    layout: 'upd.errLayout', 'no-write': 'upd.errNoWrite', platform: 'upd.errPlatform', start: 'upd.errStart',
  };
  const BUSY = ['checking', 'downloading', 'verifying', 'installing'];
  let upd = null;
  const when = (ms) => new Date(ms).toLocaleString(window.QuI18n.locale, { dateStyle: 'medium', timeStyle: 'short' });

  function renderUpdates(u) {
    if (!u?.state) return;
    upd = u;
    const busy = BUSY.includes(u.state);
    const texts = {
      checking: t('upd.checking'),
      available: t('upd.available', { v: u.version }),
      downloading: t('upd.downloadingLong', { v: u.version, p: u.progress }),
      verifying: t('upd.verifyingLong'),
      installing: t('upd.restartingLong'),
      none: t('upd.upToDate', { v: u.current }),
      failed: t(u.during === 'install' ? 'upd.failedInstall' : 'upd.failedCheck'),
    };
    let text = texts[u.state] ?? t('upd.current', { v: u.current });
    if (u.notice && !busy && u.state !== 'available' && u.state !== 'failed') {
      text = t(u.notice.ok ? 'upd.doneTitle' : 'upd.restoredTitle', { v: u.notice.version });
    }
    $('upd-state').textContent = text;
    $('upd-checked').textContent = u.checked ? t('upd.checked', { d: when(u.checked) }) : '';
    $('upd-bar').hidden = u.state !== 'downloading';
    $('upd-progress').style.width = `${Math.max(0, Math.min(100, u.progress ?? 0))}%`;
    const error = u.error ? t(UPDATE_ERRORS[u.error] ?? 'upd.errOther') : '';
    $('upd-error').textContent = error;
    $('upd-error').hidden = !error;
    const notes = u.state === 'available' || u.state === 'downloading' ? String(u.notes ?? '').trim() : '';
    $('upd-notes').textContent = notes;
    $('upd-notes').hidden = !notes;
    $('upd-install').hidden = u.state !== 'available';
    $('upd-install').textContent = t('upd.installButton', { v: u.version ?? '' });
    $('upd-check').disabled = busy;
    $('upd-auto').checked = !!u.auto;
  }
  const refreshUpdates = async () => renderUpdates(await api.updates.status());
  $('upd-check').addEventListener('click', async () => {
    $('upd-check').disabled = true;
    renderUpdates(await api.updates.check());
  });
  $('upd-install').addEventListener('click', async () => {
    $('upd-install').disabled = true;
    renderUpdates(await api.updates.install());
    $('upd-install').disabled = false;
  });
  $('upd-auto').addEventListener('change', () => api.settings.set({ autoUpdateCheck: $('upd-auto').checked }));
  setInterval(() => { if (!document.hidden && BUSY.includes(upd?.state)) refreshUpdates(); }, 700);
  refreshUpdates();

  // While Tor connects, its progress is shown here.
  setInterval(async () => {
    if (document.hidden || !(mode() === 'tor' || current?.proxy.mode === 'tor')) return;
    const s = await api.tor.status();
    if (s && !s.error && current) { current.tor = s; torLine(s); }
  }, 1500);
  load();
})();

// The new tab of a Tor window: whether Tor is connected, what check.torproject.org sees, and a search through Tor.
(() => {
  const { t, apply } = window.QuI18n;
  const { classify, pageMayOpen } = window.QuNavigation;
  const api = window.quinviumPage;
  const $ = (id) => document.getElementById(id);
  // classify gives web addresses and the browser's own pages only; checked again here, where the page opens it.
  const go = (url) => {
    let to = null;
    try { to = new URL(url); } catch { /* not an address */ }
    if (to && (to.protocol === 'https:' || to.protocol === 'http:' || to.protocol === 'quinvium:') && pageMayOpen(to.href, location.href)) location.assign(to.href);
  };
  apply(document);
  document.title = t('window.tor');

  $('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const target = classify($('q').value);
    if (target) go(target.url);
  });
  $('retry').addEventListener('click', async () => { await api.tor.start(); poll(); });
  $('get').addEventListener('click', () => api.tor.downloadPage());

  const ERRORS = {
    unsupported: 'torp.errUnsupported', signature: 'torp.errSignature', timeout: 'torp.errTimeout', start: 'torp.errStart',
    download: 'torp.errDownload', stopped: 'torp.errStopped',
  };
  const SOURCES = { download: 'torp.srcDownload', 'tor-browser': 'torp.srcBrowser', system: 'torp.srcSystem', running: 'torp.srcRunning' };
  let checked = false;
  let timer = null;

  function show(s) {
    const ready = s.state === 'ready';
    const failed = s.state === 'failed';
    $('dot').className = `dot${ready ? ' ready' : failed ? ' failed' : ''}`;
    let text = t('tor.connecting');
    if (ready) text = t('tor.readyLong');
    else if (failed) text = t(ERRORS[s.error] ?? 'tor.failedLong');
    else if (s.state === 'downloading') text = t('tor.downloading', { n: s.progress ?? 0 });
    else if (s.state === 'verifying') text = t('tor.verifying');
    else if (s.progress) text = t('tor.connectingPct', { n: s.progress });
    $('state').textContent = text;
    $('track').hidden = ready || failed;
    $('progress').style.width = `${Math.max(4, s.progress ?? 0)}%`;
    $('failed').hidden = !failed;
    $('detail').hidden = !failed || !s.detail;
    $('detail').textContent = s.detail ?? '';
    $('source').textContent = s.source && SOURCES[s.source] ? t(SOURCES[s.source], { v: s.version ?? '' }).replace(/\s+\./, '.') : '';
    if (s.check) showCheck(s.check);
  }

  function showCheck(c) {
    $('check').hidden = false;
    $('check').textContent = c.isTor ? t('torp.checked', { ip: c.ip }) : t('torp.notTor', { ip: c.ip });
  }

  async function poll() {
    clearTimeout(timer);
    const s = await api.tor.status();
    if (!s || s.error === 'denied') return;
    show(s);
    if (s.state === 'ready' && !checked) {
      checked = true;
      const c = await api.tor.check();
      if (c && !c.error) showCheck(c);
    }
    if (s.state !== 'ready') timer = setTimeout(poll, 1000);
    else timer = setTimeout(poll, 15000);
  }
  poll();
  requestAnimationFrame(() => $('q').focus());
})();

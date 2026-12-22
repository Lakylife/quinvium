// The home page: the latest blocks, a search that understands .qu names, addresses and block numbers, and the
// network's own sites. The data comes from the browser (data.json), which reads it from a Quinvium node.
(() => {
  const { t, apply } = window.QuI18n;
  const { classify, pageMayOpen, EXPLORER } = window.QuNavigation;
  const $ = (id) => document.getElementById(id);
  // classify gives web addresses and the browser's own pages only; checked again here, where the page opens it.
  const go = (url) => {
    let to = null;
    try { to = new URL(url); } catch { /* not an address */ }
    if (to && (to.protocol === 'https:' || to.protocol === 'http:' || to.protocol === 'quinvium:') && pageMayOpen(to.href, location.href)) location.assign(to.href);
  };
  const { lang, locale } = window.QuI18n;
  const nf = new Intl.NumberFormat(locale);

  apply(document);
  document.title = t('tab.new');
  $('footer').textContent = t('app.name');
  const hour = new Date().getHours();
  $('greeting').textContent = t(hour >= 5 && hour < 12 ? 'home.morning' : hour >= 12 && hour < 18 ? 'home.afternoon' : 'home.evening');
  if (lang === 'cs') $('tile-mining').href = 'https://quinvium.com/cs/mining';

  $('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const target = classify($('q').value, { numbersAreBlocks: true });
    if (target) go(target.url);
  });

  const short = (a) => `${a.slice(0, 4)}…${a.slice(-3)}`;
  function ago(seconds) {
    const s = Math.max(0, Math.round(Date.now() / 1000 - seconds));
    if (s < 5) return t('home.now');
    if (s < 90) return t('home.secondsAgo', { n: s });
    if (s < 5400) return t('home.minutesAgo', { n: Math.round(s / 60) });
    return t('home.hoursAgo', { n: Math.round(s / 3600) });
  }
  function rate(h) {
    if (!Number.isFinite(h) || h <= 0) return '–';
    const units = ['H/s', 'kH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s'];
    let i = 0;
    let v = h;
    while (v >= 1000 && i < units.length - 1) { v /= 1000; i += 1; }
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: v < 10 ? 2 : v < 100 ? 1 : 0 }).format(v)} ${units[i]}`;
  }

  let data = null;
  let shown = new Set();
  function renderTape(blocks) {
    const items = blocks.map((b, i) => {
      const a = document.createElement('a');
      a.className = `blk${i === 0 ? ' fresh' : ''}${shown.size && !shown.has(b.number) ? ' in' : ''}`;
      a.href = `${EXPLORER}/block/${b.number}`;
      a.title = t('home.block', { n: nf.format(b.number), txs: nf.format(b.txs), miner: b.minerName ? `${b.minerName}.qu` : b.miner });
      const number = document.createElement('b');
      number.textContent = `#${b.number}`;
      const miner = document.createElement('span');
      miner.textContent = b.minerName ? `${b.minerName}.qu` : short(b.miner);
      a.append(number, miner);
      return a;
    });
    if (items.length) $('tape').replaceChildren(...items);
    shown = new Set(blocks.map((b) => b.number));
  }

  function renderStats(d) {
    $('height').textContent = `#${nf.format(d.head)}`;
    $('height-sub').textContent = d.blocks[0] ? ago(d.blocks[0].time) : '';
    $('time').textContent = d.blockTime ? `${nf.format(Math.round(d.blockTime * 10) / 10)} s` : '–';
    $('time-sub').textContent = t('home.blockTimeSub', { n: d.blocks.length });
    $('rate').textContent = rate(d.hashrate);
    $('node').textContent = d.node === 'local' ? t('home.nodeLocal') : d.node;
    $('footer').textContent = t('home.footer', { v: d.version });
  }

  async function refresh() {
    try {
      const res = await fetch('/data.json', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok || d.error) throw new Error(d.error ?? String(res.status));
      data = d;
      $('offline').hidden = true;
      renderTape(d.blocks);
      renderStats(d);
    } catch {
      $('offline').hidden = false;
    }
  }

  // A private window says what it keeps and what it does not.
  window.quinviumPage?.info().then((info) => {
    if (info?.kind !== 'private') return;
    $('private').hidden = false;
    $('tile-p2p').hidden = true;   // trading needs the wallet, which private windows do not have
    document.title = t('window.private');
  });

  refresh();
  setInterval(refresh, 15_000);
  setInterval(() => { if (data?.blocks[0]) $('height-sub').textContent = ago(data.blocks[0].time); }, 1000);
})();

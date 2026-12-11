// quinvium.com: the menu, the light or dark theme, live mainnet data and the scroll scenes of the pages.
// home.js adds the film of the home page and uses the helpers this file puts on window.QU.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const root = document.documentElement, body = document.body, PAGE = body.dataset.page;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lang = root.lang || 'en';
  const LOCALES = { en: 'en-US', cs: 'cs-CZ', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', ja: 'ja-JP', zh: 'zh-CN', ar: 'ar-u-nu-latn' };
  const loc = LOCALES[lang] ?? 'en-US';
  /** A text the script writes, in the page's language (the #strings block is translated with the page). */
  const T = (k, v = {}) => ($(`#strings [data-k="${k}"]`)?.textContent ?? '').replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m));
  const num = (n, d = 0) => n.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d });
  const nf = (n, d = 1) => n.toLocaleString(loc, { maximumFractionDigits: d });
  const compact = (n) => new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  const pre = lang === 'en' ? '' : `/${lang}`;    // links written by the script stay in the page's language
  const QU = (window.QU = { $, $$, cl, sm, mix, calm, T, num, nf, compact, loc, lang, menu: null, wake: null });

  // ------------------------------------------------------------------ live mainnet data
  // The network's own RPC nodes, in order. When none answers, community nodes take over: those listed by the network's
  // nodes (quinvium_publicNodes), those saved in this site's /nodes.json at each deploy and those remembered in this browser.
  // A community node is used only after it shows the mainnet chain ID and genesis, so the live data survives a server outage.
  const RPCS = ['https://rpc.quinvium.com'];
  const CHAIN_ID = '0xccb1';
  const GENESIS_HASH = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';
  const COMMUNITY_KEY = 'quinvium.publicNodes.site';
  const NODE_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/;
  const clean = (list) => (Array.isArray(list) ? list : []).map((n) => String(n?.url ?? n ?? '')).filter((u) => NODE_URL.test(u));
  const remembered = () => { try { return clean(JSON.parse(localStorage.getItem(COMMUNITY_KEY) ?? '[]')).slice(0, 16); } catch { return []; } };
  const remember = (urls) => { if (urls.length) try { localStorage.setItem(COMMUNITY_KEY, JSON.stringify([...new Set([...urls, ...remembered()])].slice(0, 16))); } catch { /* private window */ } };
  let rpcId = 1;
  let current = RPCS[0];
  const verified = new Set(RPCS);
  const post = async (url, method, params = []) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: rpcId++, method, params }), signal: AbortSignal.timeout(8000) });
    return r.json();
  };
  /** A community node must be on mainnet: the same chain ID and the same genesis block. */
  const ours = async (url) => {
    if (verified.has(url)) return true;
    const [id, genesis] = await Promise.all([post(url, 'eth_chainId'), post(url, 'eth_getBlockByNumber', ['0x0', false])]);
    if (id.result !== CHAIN_ID || genesis.result?.hash !== GENESIS_HASH) return false;
    verified.add(url);
    return true;
  };
  // Saved with the site at each deploy (ops/pages/nodes.mjs), so a first visit during an outage also knows community nodes.
  const saved = fetch('/nodes.json', { signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : {})).then((d) => clean(d?.[52401])).catch(() => []);
  /** One JSON-RPC call: the node in use, then the network's other nodes, then verified community nodes. */
  const send = async (method, params = []) => {
    for (const url of [...new Set([current, ...RPCS, ...remembered(), ...await saved])]) {
      try {
        if (!(await ours(url))) continue;
        const d = await post(url, method, params);
        current = url;
        return d;
      } catch { /* the next node */ }
    }
    throw new Error('no node answers');
  };
  // The list of community nodes is refreshed from whichever node answers, so it stays fresh even while the main server is down.
  send('quinvium_publicNodes').then((d) => remember(clean(d?.result))).catch(() => {});
  const call = async (method, params = []) => {
    const d = await send(method, params);
    if (d.error) throw new Error(d.error.message);
    return d.result;
  };
  const block = (n) => call('eth_getBlockByNumber', [typeof n === 'number' ? `0x${n.toString(16)}` : n, false]);
  const big = (x) => Number(BigInt(x));
  /** Mined QU after n blocks: 4 QU a block, halved every 8,000,000 blocks. */
  const supply = (n) => { const e = Math.floor(n / 8e6); return 64e6 * (1 - 0.5 ** e) + (n - e * 8e6) * 4 * 0.5 ** e; };
  const rate = (v) => { const U = ['H/s', 'kH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s']; let i = 0; while (v >= 1000 && i < U.length - 1) { v /= 1000; i += 1; } return `${num(v, v < 10 ? 2 : 1)} ${U[i]}`; };
  // How much each page shows (build.mjs): the height in the footer, the network's statistics, or the latest blocks too.
  // The level sits in data-level, not data-live: put() below fills every [data-live] element, and it must not fill the body.
  const level = body.dataset.level || 'height';
  const live = { ok: false, h: null, bt: null, hashrate: null, blocks: [] };
  const subs = [];
  QU.live = live;
  QU.onLive = (fn) => { subs.push(fn); if (live.h !== null) fn(live); };
  QU.supply = supply;
  QU.rate = rate;
  const put = (k, v) => $$(`[data-live="${k}"]`).forEach((e) => { e.textContent = v; });
  async function refresh() {
    try {
      if (level === 'height') live.h = big(await call('eth_blockNumber'));
      else {
        const head = await block('latest');
        const h = big(head.number), back = Math.min(60, h);
        let bt = 15;
        if (back > 0) { const old = await block(h - back); bt = (big(head.timestamp) - big(old.timestamp)) / back || 15; }
        Object.assign(live, { h, bt, hashrate: h > 0 ? big(head.difficulty) / Math.max(bt, 1) : 0 });
        if (level === 'blocks') {
          // The newest blocks for the chain on the home page; only blocks not seen yet are asked for.
          const have = new Map(live.blocks.map((b) => [b.n, b]));
          const as = (b) => ({ n: big(b.number), tx: b.transactions.length, t: big(b.timestamp) });
          live.blocks = await Promise.all(Array.from({ length: Math.min(14, h + 1) }, (_, i) => h - i).map(async (n) => have.get(n) ?? as(n === h ? head : await block(n))));
        }
      }
      live.ok = true;
    } catch { live.ok = false; }
    if (live.h !== null) {
      put('height', num(live.h)); put('next', String(live.h + 1));
      const s = supply(live.h);
      put('supply', num(Math.round(s)));
      put('pct', (s / 64e6).toLocaleString(loc, { style: 'percent', maximumFractionDigits: 2 }));
    }
    if (live.hashrate) {
      put('hashrate', rate(live.hashrate)); put('blocktime', `${num(live.bt, 1)} s`);
      // "1.2 billion", "870 million", "12億": the browser says big numbers the way the page's language does.
      put('guesses', T('guesses', { n: new Intl.NumberFormat(loc, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 }).format(live.hashrate) }));
    }
    subs.forEach((f) => f(live));
  }
  refresh();
  // A tab in the background asks the RPC nothing (every request counts against its limit); it catches up when shown.
  if (level !== 'height') {
    setInterval(() => { if (document.visibilityState !== 'hidden') refresh(); }, level === 'blocks' ? 15000 : 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') refresh(); });
  }

  // ------------------------------------------------------------------ menu
  const nav = $('#nav');
  let bye;
  // The open page, marked here rather than in the HTML, so each menu panel is one text to translate on every page.
  $$('.fly a[href]').forEach((a) => { if (a.pathname === location.pathname && !a.hash && a.host === location.host) a.setAttribute('aria-current', 'page'); });
  function open(m) {
    clearTimeout(bye);
    QU.menu = m || null;
    $$('.fly').forEach((f) => f.classList.toggle('on', f.dataset.f === m));
    $$('[data-m]').forEach((b) => b.tagName === 'BUTTON' && b.setAttribute('aria-expanded', String(b.dataset.m === m && !!m)));
    nav.classList.toggle('open', !!m);
    root.style.overflow = m === 'all' ? 'hidden' : '';     // the phone menu covers the page, which stays put under it
    if (QU.wake) QU.wake();
    tick();
  }
  $$('[data-m]').forEach((b) => {
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && open(b.dataset.m));
    if (b.tagName === 'BUTTON') b.addEventListener('click', (e) => { if (e.detail && matchMedia('(hover: hover)').matches) return open(b.dataset.m); open(QU.menu === b.dataset.m ? null : b.dataset.m); });
  });
  nav.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') bye = setTimeout(open, 180); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && QU.menu) { const b = $(`button[data-m="${QU.menu}"]`); open(); if (b) b.focus(); } });
  document.addEventListener('click', (e) => { if (QU.menu && !e.target.closest('#nav')) open(); });
  addEventListener('scroll', () => QU.menu && QU.menu !== 'all' && open(), { passive: true });

  // ------------------------------------------------------------------ theme: light unless the visitor picks dark (theme.js)
  $('#theme').addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* private window */ }
    if (QU.wake) QU.wake();
    tick();
  });

  // ------------------------------------------------------------------ sections rise into view
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
  $$('.up').forEach((e) => (calm ? e.classList.add('in') : io.observe(e)));

  // Contents beside a long text (whitepaper, blog posts): the section being read is marked.
  const marks = $$('.toc a[href^="#"]');
  const heads = marks.map((a) => document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))));
  if (marks.length && heads.every(Boolean)) {
    const spy = () => { let k = -1; heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.3) k = i; }); marks.forEach((a, i) => a.classList.toggle('on', i === k)); };
    addEventListener('scroll', spy, { passive: true });
    spy();
  }

  // Links to a place on the same page glide there.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const el = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.getAttribute('href'));
  });

  // ------------------------------------------------------------------ copy buttons
  const OK = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('.cp');
    if (!b) return;
    const text = b.dataset.copy ?? (b.hasAttribute('data-copy-pre') ? b.parentElement.querySelector('pre').textContent : $('#ca')?.dataset.full ?? '');
    try {
      await navigator.clipboard.writeText(text);
      const old = b.innerHTML, label = b.getAttribute('aria-label');
      b.innerHTML = OK; b.classList.add('ok'); b.setAttribute('aria-label', b.dataset.copied || label);
      setTimeout(() => { b.innerHTML = old; b.classList.remove('ok'); b.setAttribute('aria-label', label); }, 1400);
    } catch { b.title = text; }
  });

  // ------------------------------------------------------------------ tabs
  $$('[data-tabs]').forEach((t) => {
    const k = t.dataset.tabs, bs = $$('button', t), panes = $$(`[data-tab="${k}"]`);
    const pick = (i) => { bs.forEach((x, j) => x.setAttribute('aria-selected', String(i === j))); panes.forEach((p, j) => { p.hidden = i !== j; }); };
    bs.forEach((b, i) => b.addEventListener('click', () => pick(i)));
    if (k === 'cl' && location.hash === '#run-a-pool') pick(2);     // the pool guide, linked from elsewhere
  });

  // ------------------------------------------------------------------ words that light up as you read
  // Japanese and Chinese have no spaces, so they are split into words by the browser (Intl.Segmenter).
  const seg = typeof Intl.Segmenter === 'function' && /^(ja|zh)/.test(lang) ? new Intl.Segmenter(lang, { granularity: 'word' }) : null;
  const split = (s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : s.split(/(\s+)/));
  /** Every word of el in its own <i>; words inside <b> get the class g. Returns the words. */
  QU.words = (el) => {
    const out = [];
    const walk = (n, g) => [...n.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const f = document.createDocumentFragment();
        for (const w of split(c.textContent)) {
          if (!w.trim()) { f.append(w); continue; }
          const i = document.createElement('i'); i.textContent = w; if (g) i.className = 'g'; f.append(i); out.push(i);
        }
        c.replaceWith(f);
      } else if (c.nodeType === 1) walk(c, g || c.tagName === 'B');
    });
    walk(el, false);
    return out;
  };
  const lits = $$('.lit').map((p) => [p, QU.words(p)]);

  // ------------------------------------------------------------------ questions: search
  const find = $('#find');
  if (find) find.addEventListener('input', () => {
    const q = find.value.trim().toLocaleLowerCase(loc);
    let any = false;
    $$('.qg').forEach((g) => {
      let n = 0;
      $$('details', g).forEach((d) => { const hit = !q || d.textContent.toLocaleLowerCase(loc).includes(q); d.hidden = !hit; if (hit) n++; if (q && hit) d.open = true; });
      g.hidden = !n; any = any || n > 0;
    });
    $('#none').hidden = any;
  });

  // ------------------------------------------------------------------ ecosystem: the honeycomb of built-in contracts
  const combs = $$('.comb button');
  function comb(i) {
    combs.forEach((b, k) => b.classList.toggle('on', k === i));
    $$('.cinfo .cd').forEach((p) => { p.hidden = +p.dataset.i !== i; });
    const a = `0xae${'0'.repeat(34)}${(i + 1).toString(16).padStart(4, '0')}`, ca = $('#ca');
    $('#cn').textContent = $('span', combs[i]).textContent;
    ca.textContent = `${a.slice(0, 8)}…${a.slice(-4)}`; ca.dataset.full = a; ca.href = `https://explorer.quinvium.com/address/${a}`;
  }
  combs.forEach((b, i) => { b.addEventListener('click', () => comb(i)); b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && comb(i)); });
  if (combs.length) comb(0);

  // ------------------------------------------------------------------ mining: what a card would bring
  // Your share of the network's hashrate times the blocks of a day (5,760 at 15 s) times the block reward.
  const mh = $('#mh');
  if (mh) {
    const mhs = (v) => { const x = 10 * 10 ** (v / 1000 * 2.3); return x > 500 ? Math.round(x / 10) * 10 : Math.round(x); };
    const unit = (u, v) => new Intl.NumberFormat(loc, { style: 'unit', unit: u, unitDisplay: 'long', maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
    const calc = () => {
      const m = mhs(+mh.value) * 1e6;
      $('#mhv').textContent = rate(m);
      if (!live.hashrate) return;
      const s = m / (live.hashrate + m), reward = 4 / 2 ** Math.floor(live.h / 8e6), day = s * 5760 * reward, sec = 15 / s;
      $('[data-c="share"]').textContent = (s).toLocaleString(loc, { style: 'percent', maximumFractionDigits: s < 0.001 ? 3 : 2 });
      $('[data-c="day"]').textContent = `${num(day, day < 10 ? 1 : 0)} QU`;
      $('[data-c="solo"]').textContent = T('solo', { t: sec < 5400 ? unit('minute', sec / 60) : sec < 172800 ? unit('hour', sec / 3600) : unit('day', sec / 86400) });
    };
    mh.addEventListener('input', calc);
    calc();
    QU.onLive(calc);
  }

  // ------------------------------------------------------------------ download: the button for this computer
  const dl1 = $('#dl1');
  if (dl1) {
    const ua = navigator.userAgent;
    const os = /Android|iPhone|iPad/i.test(ua) ? 'phone' : /Windows/i.test(ua) ? 'win' : /Linux|CrOS/i.test(ua) ? 'node' : 'mac';
    if (os !== 'mac') {
      dl1.textContent = $(`#dl2 [data-label="${os}"]`).textContent;
      dl1.href = os === 'phone' ? `${pre}/wallets/` : $('#dl2').dataset[os];
      $$('#dl2 [data-os]').forEach((p) => { p.hidden = p.dataset.os !== os; });
    }
  }

  // ------------------------------------------------------------------ security: 256 confirmations fill up
  const conf = $('.conf');
  if (conf) conf.innerHTML = '<i></i>'.repeat(256);
  const cells = conf ? $$('i', conf) : [];

  // ------------------------------------------------------------------ the scenes of the open page, driven by the scroll
  const rail = $('#rail'), world = $('#world'), cart = $('#cart'), sts = $$('#world .st'), rls = $$('#world .rl'), txs = $$('#world .tx'), t0 = $('#rail .t0');
  let VH = innerHeight, VW = innerWidth;
  const prog = (el) => { const r = el.getBoundingClientRect(); return cl(-r.top / Math.max(1, r.height - VH)); };
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < VH; };
  let raf = 0, idle = 0;
  function tick() { idle = 0; if (!raf) raf = requestAnimationFrame(loop); }
  function loop() {
    raf = 0;
    if (PAGE !== 'home') {
      // The menu bar takes the colour of what is under it.
      const sec = document.elementsFromPoint(VW / 2, 27).map((e) => e.closest('main section')).find(Boolean);
      const top = scrollY < 10, dark = !!(sec && (sec.hasAttribute('data-dark') || (root.dataset.theme === 'dark' && (sec.classList.contains('cw') || sec.classList.contains('ct')))));
      const yellow = !!(sec && sec.classList.contains('cy'));
      nav.classList.toggle('lite', dark && !QU.menu); nav.classList.toggle('veil', dark && !top); nav.classList.toggle('solid', !dark && !top && !yellow); nav.classList.toggle('sun', !dark && !top && yellow);
    }
    lits.forEach(([p, w]) => { const r = p.getBoundingClientRect(), k = cl((VH * 0.82 - r.top) / (r.height + VH * 0.25)); w.forEach((e, i) => e.classList.toggle('on', calm || k > i / w.length)); });
    const mark = $('#mark');
    if (mark && vis(mark)) {
      const p = calm ? 1 : prog(mark), t = sm(0.55, 0.8, p);
      $('#mk1').style.strokeDashoffset = 1 - sm(0.05, 0.45, p); $('#mk2').style.opacity = sm(0.42, 0.62, p);
      $('#mk3').style.opacity = t; $('#mk3').style.transform = `translate(${(1 - t) * 16}px,${(1 - t) * 16}px)`;
    }
    const hv = $('#halves');
    if (hv && vis(hv)) {
      const p = calm ? 1 : prog(hv), bars = $$('.hbar i'), n = bars.length;
      let era = 0;
      bars.forEach((b, i) => { const f = sm(i / n * 0.9, (i + 1) / n * 0.9, p); b.style.setProperty('--f', f); if (f > 0.5) era = i; });
      const e = Math.min(era, 5);
      $('[data-s="e"]').textContent = era > 5 ? '7+' : num(e + 1);
      $('[data-s="r"]').textContent = era > 5 ? `< ${nf(0.1)} QU` : `${nf(4 / 2 ** e, 3)} QU`;
      $('[data-s="t"]').textContent = `${era > 5 ? '≈ ' : ''}${compact(era > 5 ? 64e6 : 64e6 - 64e6 / 2 ** (e + 1))} QU`;
    }
    $$('.no li').forEach((l, i) => { const r = l.getBoundingClientRect(); l.classList.toggle('x', calm || r.top < VH * 0.72 - i * 6); });
    const cheat = $('#cheat');
    if (cheat && vis(cheat)) {
      const p = calm ? 0 : prog(cheat), tries = $$('.try', cheat), n = tries.length;
      tries.forEach((t, i) => {
        const a = i / n, b = (i + 1) / n, o = (i ? sm(a - 0.01, a + 0.03, p) : 1) * (i < n - 1 ? 1 - sm(b - 0.02, b + 0.015, p) : 1), hit = sm(a + 0.035, a + 0.07, p);
        t.style.opacity = o; t.style.visibility = o > 0.01 ? '' : 'hidden';
        t.style.transform = `translateY(${(1 - (i ? sm(a - 0.01, a + 0.04, p) : 1)) * 60 - (i < n - 1 ? sm(b - 0.03, b + 0.015, p) : 0) * 60}px)`;
        t.style.setProperty('--c', hit); t.style.setProperty('--r', sm(a + 0.055, a + 0.09, p)); t.classList.toggle('hit', hit > 0.5);
      });
      $$('.ticks8 i', cheat).forEach((e, i) => e.classList.toggle('on', p >= i / n));
    }
    if (cells.length && vis(conf)) { const r = conf.getBoundingClientRect(), m = Math.round((calm ? 1 : cl((VH * 0.9 - r.top) / (VH * 0.75))) * 256); cells.forEach((e, i) => e.classList.toggle('on', i < m)); }
    if (rail) {
      // The roadmap rides along one track: the world moves left under a cart that stays put.
      const p = prog(rail), U = parseFloat(getComputedStyle(rail).getPropertyValue('--u')) / 100 * VH || 85, cx = VW * (VW < 700 ? 0.17 : 0.23);
      const X = -5.5 + 65.5 * (calm ? p : sm(0, 1, p) * 0.15 + p * 0.85);
      world.style.transform = `translateX(${(cx - X * U).toFixed(1)}px)`;
      cart.style.left = `${cx - 2.2 * U}px`; cart.style.transform = `translateY(${(Math.sin(X * 7) * U * 0.012).toFixed(2)}px)`;
      t0.style.opacity = 1 - sm(0, 0.035, p); t0.style.transform = `translateX(${-sm(0, 0.05, p) * 120}px)`;
      rls.forEach((r) => { r.style.left = `${r.dataset.x * U}px`; });
      sts.forEach((s) => { const e = calm ? 1 : sm(+s.dataset.at - 11, +s.dataset.at - 6.5, X); s.style.left = `${s.dataset.x * U}px`; s.style.transform = `translateY(${((1 - e) * 26).toFixed(1)}%) scale(${(0.7 + 0.3 * e).toFixed(3)})`; s.style.opacity = sm(0, 0.35, e); });
      txs.forEach((t) => { const x = +t.dataset.at, w = t.offsetWidth, left = cl(cx + (x - 3.4 - X) * U, 16, VW - w - 16), o = sm(x - 7.6, x - 5.9, X) * (1 - sm(x + 0.6, x + 2.4, X)); t.style.left = `${left - (cx - X * U)}px`; t.style.opacity = o; t.style.visibility = o > 0.01 ? '' : 'hidden'; });
    }
    if (PAGE === 'wallets') { const k = calm ? 1 : sm(0, 0.9, cl(scrollY / (VH * 0.7))); $$('.fan .ph').forEach((f) => f.style.setProperty('--o', 0.45 + 0.55 * k)); }
    const win = $('#win');
    if (win && vis(win)) {
      const p = calm ? 0.5 : prog(win), f = $('#win figure'), e = sm(0, 0.2, p), k = Math.min(3, Math.floor(cl((p - 0.18) / 0.82) * 4));
      f.style.transform = `rotateX(${((1 - e) * 26).toFixed(2)}deg) scale(${(0.82 + 0.18 * e).toFixed(3)})`;
      $$('#win figure img').forEach((m, i) => m.classList.toggle('on', i === k)); $$('.wcap span').forEach((s, i) => s.classList.toggle('on', i === k));
    }
    if (PAGE === 'mining') { const im = $('#p-mining .hero img'); if (im) im.style.setProperty('--p', calm ? 0 : cl(scrollY / VH)); }
    idle++;
    if (idle < 24) raf = requestAnimationFrame(loop);
  }
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', () => { VH = innerHeight; VW = innerWidth; tick(); });
  tick();
})();

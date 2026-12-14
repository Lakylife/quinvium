// History of normal windows, newest first and grouped by day: search, delete a visit, and delete browsing data.
// Addresses and titles come from websites, so they are shown as text, and only web and .qu addresses become links.
(() => {
  const { t, apply } = window.QuI18n;
  const api = window.quinviumPage;
  const $ = (id) => document.getElementById(id);
  const locale = window.QuI18n.locale;
  apply(document);
  document.title = t('hist.title');

  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
  const svg = (markup) => { const tpl = document.createElement('template'); tpl.innerHTML = markup; return tpl.content.firstElementChild; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const linkable = (url) => /^https?:\/\//i.test(url) || /^quinvium:\/\/name\/[a-z0-9-]+\.qu$/.test(url);
  const hostOf = (url) => {
    try {
      const u = new URL(url);
      return u.protocol === 'quinvium:' ? decodeURIComponent(u.pathname.slice(1)) : u.host;
    } catch { return url; }
  };

  let items = [];
  let more = false;
  let query = '';
  let loading = false;

  function dayLabel(time) {
    const d = new Date(time);
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const date = d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (time >= start) return `${t('hist.today')} – ${date}`;
    if (time >= start - 86400e3) return `${t('hist.yesterday')} – ${date}`;
    return date;
  }

  // A site without a letter to show (an IP address): a globe.
  const globe = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9z']) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    return svg;
  };
  const letterOrGlobe = (ic, host) => {
    const letter = host.replace(/^www\./, '')[0] ?? '';
    if (/\p{L}/u.test(letter)) ic.textContent = letter;
    else ic.append(globe());
  };

  function row(h) {
    const r = el('div', 'row');
    r.append(el('span', 'time', new Date(h.time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })));
    const ic = el('span', 'ic');
    if (/^quinvium:/.test(h.url)) {
      const img = el('img');
      img.src = '/assets/q.svg';
      img.alt = '';
      ic.append(img);
    } else {
      letterOrGlobe(ic, hostOf(h.url));
    }
    const main = el('span', 'main');
    const title = h.title || hostOf(h.url);
    if (linkable(h.url)) {
      const a = el('a', '', title);
      a.href = h.url;
      a.title = h.url;
      main.append(a);
    } else {
      main.append(el('span', 'title', title));
    }
    main.append(el('small', '', hostOf(h.url)));
    const del = el('button', 'act');
    del.type = 'button';
    del.title = t('hist.remove');
    del.setAttribute('aria-label', t('hist.remove'));
    del.append(svg(X));
    del.addEventListener('click', async () => {
      await api.history.remove([h.id]);
      items = items.filter((x) => x.id !== h.id);
      render();
    });
    r.append(ic, main, del);
    return r;
  }

  function render() {
    const days = $('days');
    days.replaceChildren();
    let current = null;
    let list = null;
    for (const h of items) {
      const label = dayLabel(h.time);
      if (label !== current) {
        current = label;
        days.append(el('h2', 'day', label));
        list = el('div', 'list');
        days.append(list);
      }
      list.append(row(h));
    }
    $('empty').hidden = items.length > 0;
    $('empty').textContent = query ? t('hist.noMatch') : t('hist.empty');
    $('more').hidden = !more;
  }

  async function load(reset) {
    if (loading) return;
    loading = true;
    const before = reset || !items.length ? undefined : items[items.length - 1].time;
    const answer = await api.history.list({ query, before, limit: 200 });
    loading = false;
    if (!answer || answer.error) return;
    items = reset ? answer.items : items.concat(answer.items);
    more = answer.more;
    render();
  }

  let typing = null;
  $('q').addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(() => { query = $('q').value; load(true); }, 200);
  });
  $('more').addEventListener('click', () => load(false));

  const panel = $('clear');
  const showClear = (on) => {
    panel.hidden = !on;
    $('cleared').hidden = true;
    if (on) panel.scrollIntoView({ block: 'nearest' });
  };
  $('open-clear').addEventListener('click', () => showClear(panel.hidden));
  $('cancel-clear').addEventListener('click', () => showClear(false));
  $('do-clear').addEventListener('click', async () => {
    const what = { range: $('range').value, history: $('c-history').checked, cookies: $('c-cookies').checked, cache: $('c-cache').checked };
    if (!what.history && !what.cookies && !what.cache) return;
    $('do-clear').disabled = true;
    const answer = await api.clear(what);
    $('do-clear').disabled = false;
    $('cleared').textContent = t(answer?.error ? 'clear.failed' : 'clear.done');
    $('cleared').hidden = false;
    load(true);
  });
  if (location.hash === '#clear') showClear(true);
  window.addEventListener('hashchange', () => { if (location.hash === '#clear') showClear(true); });
  load(true);
})();

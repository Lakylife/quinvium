// Bookmarks in the order of the bookmarks bar: open, rename, change the address, move and delete.
// Titles and addresses are shown as text; only web and .qu addresses become links.
(() => {
  const { t, apply } = window.QuI18n;
  const api = window.quinviumPage;
  const $ = (id) => document.getElementById(id);
  apply(document);
  document.title = t('bm.title');

  const ICONS = {
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6 6 6-6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg>',
  };
  const svg = (name) => { const tpl = document.createElement('template'); tpl.innerHTML = ICONS[name]; return tpl.content.firstElementChild; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const linkable = (url) => /^https?:\/\//i.test(url) || /^quinvium:\/\/name\/[a-z0-9-]+\.qu$/.test(url);
  const shown = (url) => url.replace(/^https:\/\//, '').replace(/^quinvium:\/\/name\//, '').replace(/\/$/, '');

  let all = [];
  let editing = null;

  const button = (name, label, onClick, disabled = false) => {
    const b = el('button', 'act');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.disabled = disabled;
    b.append(svg(name));
    b.addEventListener('click', onClick);
    return b;
  };

  async function refresh() {
    const answer = await api.bookmarks.list();
    if (Array.isArray(answer)) all = answer;
    render();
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

  function row(b, index, filtered) {
    const r = el('div', 'row');
    const ic = el('span', 'ic');
    if (/^data:image\//.test(b.icon ?? '')) {
      const img = el('img');
      img.src = b.icon;
      img.alt = '';
      ic.append(img);
    } else if (/^quinvium:/.test(b.url)) {
      const img = el('img');
      img.src = '/assets/q.svg';
      img.alt = '';
      ic.append(img);
    } else {
      letterOrGlobe(ic, shown(b.url));
    }
    if (editing === b.id) {
      const form = el('form', 'edit');
      const title = el('input', 'field');
      title.value = b.title;
      title.setAttribute('aria-label', t('bm.name'));
      title.placeholder = t('bm.name');
      const url = el('input', 'field');
      url.value = b.url;
      url.setAttribute('aria-label', t('bm.address'));
      url.placeholder = t('bm.address');
      url.spellcheck = false;
      const save = el('button', 'button primary', t('bm.save'));
      save.type = 'submit';
      const cancel = el('button', 'button', t('clear.cancel'));
      cancel.type = 'button';
      cancel.addEventListener('click', () => { editing = null; render(); });
      form.append(title, url, save, cancel);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const answer = await api.bookmarks.update(b.id, { title: title.value, url: url.value.trim() });
        if (answer?.error === 'url') { url.setCustomValidity(t('bm.badAddress')); url.reportValidity(); return; }
        editing = null;
        refresh();
      });
      url.addEventListener('input', () => url.setCustomValidity(''));
      r.append(ic, form);
      requestAnimationFrame(() => title.focus());
      return r;
    }
    const main = el('span', 'main');
    if (linkable(b.url)) {
      const a = el('a', '', b.title);
      a.href = b.url;
      a.title = b.url;
      main.append(a);
    } else {
      main.append(el('span', 'title', b.title));
    }
    main.append(el('small', '', shown(b.url)));
    r.append(ic, main);
    if (!filtered) {
      r.append(
        button('up', t('bm.up'), async () => { await api.bookmarks.move(b.id, index - 1); refresh(); }, index === 0),
        button('down', t('bm.down'), async () => { await api.bookmarks.move(b.id, index + 1); refresh(); }, index === all.length - 1),
      );
    }
    r.append(
      button('edit', t('bm.edit'), () => { editing = b.id; render(); }),
      button('trash', t('bm.delete'), async () => { await api.bookmarks.remove(b.id); refresh(); }),
    );
    return r;
  }

  function render() {
    const q = $('q').value.toLowerCase().trim();
    const list = q ? all.filter((b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)) : all;
    $('list').replaceChildren(...list.map((b) => row(b, all.indexOf(b), !!q)));
    $('list').hidden = !list.length;
    $('empty').hidden = list.length > 0;
    $('empty').textContent = q ? t('bm.noMatch') : t('bm.empty');
  }

  $('q').addEventListener('input', render);
  // A bookmark added with the star in another tab shows up when this page is looked at again.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && editing == null) refresh(); });
  refresh();
})();

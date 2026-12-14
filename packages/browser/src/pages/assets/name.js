// A .qu name: where it points on the Quinvium blockchain, who owns it and until when. The browser reads it from a node
// (jan.qu.json); "Send QU" opens the wallet pane with the address filled in, nothing is sent without an approval there.
(() => {
  const { t, apply } = window.QuI18n;
  const { nameOf, EXPLORER } = window.QuNavigation;
  const $ = (id) => document.getElementById(id);
  const locale = window.QuI18n.locale;
  const nf = new Intl.NumberFormat(locale);
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  apply(document);
  let raw = '';
  try { raw = decodeURIComponent(location.pathname.slice(1)); } catch { /* shown as invalid */ }
  const name = nameOf(raw) ?? raw.replace(/\.qu$/i, '').toLowerCase();
  const full = `${name}.qu`;
  document.title = full;
  const card = $('card');

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  // Only the constant icons above are parsed as markup.
  const icon = (markup) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = markup;
    return tpl.content.firstElementChild;
  };
  const date = (unix) => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date(unix * 1000));
  function coins(text) {
    const [whole, frac = ''] = String(text).split('.');
    const f = frac.slice(0, 4).replace(/0+$/, '');
    const sep = nf.formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.';
    return `${nf.format(BigInt(whole || '0'))}${f ? `${sep}${f}` : ''}`;
  }
  /** A picture for an address without a profile NFT: two colours from the address, as in the wallet. */
  function generated(address) {
    const h1 = parseInt(address.slice(2, 8), 16) % 360;
    const h2 = parseInt(address.slice(-6), 16) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stop-color="hsl(${h1} 55% 52%)"/><stop offset=".5" stop-color="hsl(${h2} 55% 40%)"/></linearGradient></defs><rect width="92" height="100" fill="url(#g)"/></svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  }
  function link(text, href, primary = false, svg = null) {
    const a = el('a', `button${primary ? ' primary' : ''}`);
    a.href = href;
    if (svg) a.append(icon(svg));
    a.append(document.createTextNode(text));
    return a;
  }

  function message(title, text, actions = []) {
    const box = el('div', 'state');
    box.append(el('h1', null, title), el('p', null, text));
    if (actions.length) {
      const row = el('div', 'actions');
      row.append(...actions);
      box.append(row);
    }
    card.replaceChildren(box);
  }

  function profile(d) {
    const head = el('div', 'profile-head');
    const pic = el('img', 'avatar hex');
    pic.alt = '';
    pic.src = d.avatar ?? generated(d.address);
    const title = el('div');
    const chip = el('span', 'chip ok');
    chip.append(icon(CHECK), document.createTextNode(t('name.verified', { n: nf.format(d.block) })));
    title.append(el('h1', null, full), chip);
    head.append(pic, title);

    const rows = el('dl', 'rows');
    const row = (label, value) => {
      const dd = el('dd');
      dd.append(value);
      rows.append(el('dt', null, label), dd);
    };
    const addressCell = document.createDocumentFragment();
    const copy = el('button', 'copy', t('name.copy'));
    copy.type = 'button';
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(d.address); copy.textContent = t('name.copied'); } catch { /* nothing to copy into */ }
    });
    addressCell.append(el('span', 'mono', d.address), copy);
    row(t('name.address'), addressCell);
    row(t('name.balance'), el('span', 'mono', `${coins(d.balance)} QU`));
    row(t('name.expires'), date(d.expires));
    row(t('name.owner'), d.owner.toLowerCase() === d.address.toLowerCase() ? t('name.ownerSame') : el('span', 'mono', d.owner));
    row(t('name.primary'), t(d.primary ? 'name.primaryYes' : 'name.primaryNo'));

    const actions = el('div', 'actions');
    actions.append(
      link(t('name.send'), `quinvium://send/${d.address}`, true, SEND),
      link(t('name.explorer'), `${EXPLORER}/address/${d.address}`),
    );
    const source = el('p', 'source', t('name.node', { node: d.node === 'local' ? t('home.nodeLocal') : d.node }));
    card.replaceChildren(head, rows, actions, source);
  }

  async function load() {
    let d;
    try {
      const res = await fetch(`/${encodeURIComponent(name)}.qu.json`, { cache: 'no-store' });
      d = await res.json();
      if (!res.ok || d.error) throw new Error(d.error ?? String(res.status));
    } catch {
      const retry = el('button', 'button primary', t('name.retry'));
      retry.type = 'button';
      retry.addEventListener('click', () => location.reload());
      message(t('name.error'), t('name.errorSub'), [retry]);
      return;
    }
    if (!d.valid) message(t('name.invalid', { name: full }), t('name.invalidSub'));
    else if (d.registered) profile(d);
    else if (d.free) message(t('name.free', { name: full }), t('name.freeSub', { price: d.price }), [link(t('name.register'), `${EXPLORER}/apps`, true)]);
    else message(t('name.expired', { name: full }), t('name.expiredSub', { date: date(d.renewUntil) }), [link(t('name.register'), `${EXPLORER}/apps`)]);
  }

  load();
})();

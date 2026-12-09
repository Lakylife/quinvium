// What the address bar does with what was typed: open a website, a .qu name, an address, a transaction or a block
// in the Explorer, or search the web. Only http(s) and the browser's own quinvium:// pages are ever opened;
// javascript:, file:, data: and other schemes typed by hand become a web search.
// Shared by the main process, the home page and the tests, so it has no dependencies.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QuNavigation = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const EXPLORER = 'https://explorer.quinvium.com';
  const SEARCH = 'https://duckduckgo.com/?q=';
  const HOME = 'quinvium://home/';
  const INTERNAL = ['home', 'name', 'error'];
  // The same rule as AetherNames.valid: 3 to 32 characters a-z, 0-9 and a hyphen, not at the start or end.
  const NAME_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

  const search = (text) => ({ kind: 'search', url: `${SEARCH}${encodeURIComponent(text)}` });

  function isLocalHost(host) {
    const h = String(host).toLowerCase().replace(/^\[|\]$/g, '');
    return h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\.\d+\.\d+\.\d+$/.test(h)
      || /^10\.\d+\.\d+\.\d+$/.test(h) || /^192\.168\.\d+\.\d+$/.test(h) || /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(h);
  }

  function looksLikeHost(host) {
    if (/^localhost$/i.test(host) || /^\[[0-9a-f:.]+\]$/i.test(host)) return true;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return host.split('.').every((p) => Number(p) <= 255);
    let name;
    try { name = new URL(`http://${host}`).hostname; } catch { return false; }
    const labels = name.split('.');
    return labels.length >= 2 && labels.every(Boolean) && /^([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(labels[labels.length - 1]);
  }

  function web(text) {
    let u;
    try { u = new URL(text); } catch { return search(text); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return search(text);
    if (!u.hostname) return search(text);
    return { kind: 'web', url: u.href };
  }

  function internal(text) {
    let u;
    try { u = new URL(text); } catch { return { kind: 'internal', url: HOME }; }
    if (u.host === 'name') {
      const name = nameOf(decodeURIComponent(u.pathname.slice(1)));
      if (name) return { kind: 'name', name, url: `quinvium://name/${name}.qu` };
    }
    return { kind: 'internal', url: HOME };
  }

  /** "jan" for "jan.qu", "Jan.QU" or "jan.qu/anything"; null when the text is not a .qu name. Validity is checked separately. */
  function nameOf(text) {
    const m = /^([a-z0-9-]+)\.qu\.?(?:\/.*)?$/i.exec(String(text ?? '').trim());
    return m ? m[1].toLowerCase() : null;
  }

  const validName = (name) => typeof name === 'string' && NAME_RE.test(name);

  /**
   * @param {string} input what the user typed
   * @param {{numbersAreBlocks?: boolean}} options a bare number opens a block (the home page search), otherwise it is searched for
   * @returns {{kind: string, url: string, name?: string} | null}
   */
  function classify(input, { numbersAreBlocks = false } = {}) {
    const text = String(input ?? '').trim();
    if (!text) return null;
    if (/^0x[0-9a-f]{40}$/i.test(text)) return { kind: 'address', url: `${EXPLORER}/address/${text}` };
    if (/^0x[0-9a-f]{64}$/i.test(text)) return { kind: 'tx', url: `${EXPLORER}/tx/${text.toLowerCase()}` };
    const block = /^#(\d{1,12})$/.exec(text) ?? (numbersAreBlocks ? /^(\d{1,12})$/.exec(text) : null);
    if (block) return { kind: 'block', url: `${EXPLORER}/block/${Number(block[1])}` };
    const name = nameOf(text);
    if (name) return { kind: 'name', name, url: `quinvium://name/${name}.qu` };
    if (/^quinvium:/i.test(text)) return internal(text);
    if (/^https?:\/\//i.test(text)) return web(text);
    if (/\s/.test(text)) return search(text);
    // A host with an optional port and path: example.com, localhost:3000, 192.168.1.10/admin, [::1]:8080
    const host = /^(\[[0-9a-f:.]+\]|[^/?#:@\s]+)(:\d{1,5})?([/?#].*)?$/i.exec(text);
    if (host && looksLikeHost(host[1])) return web(`${isLocalHost(host[1]) ? 'http' : 'https'}://${text}`);
    return search(text);
  }

  /**
   * How the address bar shows a page's address. `short` is shown while the field is not being edited.
   * kind: home | name | error | secure | insecure | local | other
   */
  function display(url) {
    let u;
    try { u = new URL(url); } catch { return { kind: 'other', full: String(url ?? ''), short: String(url ?? '') }; }
    if (u.protocol === 'quinvium:') {
      if (u.host === 'name') {
        const name = nameOf(decodeURIComponent(u.pathname.slice(1))) ?? '';
        return { kind: 'name', name, full: `${name}.qu`, short: `${name}.qu` };
      }
      if (u.host === 'error') {
        const target = u.searchParams.get('url') ?? '';
        const shown = display(target);
        return { ...shown, kind: 'error' };
      }
      return { kind: 'home', full: '', short: '' };
    }
    const rest = `${u.pathname === '/' ? '' : u.pathname}${u.search}${u.hash}`;
    if (u.protocol === 'https:') return { kind: 'secure', host: u.host, full: u.href, short: `${u.host}${rest}` };
    if (u.protocol === 'http:') return { kind: isLocalHost(u.hostname) ? 'local' : 'insecure', host: u.host, full: u.href, short: `${u.host}${rest}` };
    return { kind: 'other', full: u.href, short: u.href };
  }

  /**
   * May a page navigate itself or one of its frames (a link, a script, a form) to this address?
   * @param {string} target where to
   * @param {string} current the address of the page in the tab
   * @param {{mainFrame?: boolean}} options false for a frame inside the page
   */
  function pageMayOpen(target, current, { mainFrame = true } = {}) {
    let to;
    try { to = new URL(target); } catch { return false; }
    if (to.protocol === 'http:' || to.protocol === 'https:') return true;
    if (to.href === 'about:blank' || to.href === 'about:srcdoc') return true;
    // Frames inside a page may hold their own documents; the whole tab may open only a blob of its own site.
    if (!mainFrame && (to.protocol === 'data:' || to.protocol === 'blob:')) return true;
    if (to.protocol === 'blob:') {
      try { return new URL(to.pathname).origin === new URL(current).origin; } catch { return false; }
    }
    // The browser's own pages link to each other; a website cannot open them.
    if (to.protocol === 'quinvium:' && mainFrame) {
      try { return new URL(current).protocol === 'quinvium:' && INTERNAL.includes(to.host); } catch { return false; }
    }
    return false;
  }

  return { EXPLORER, SEARCH, HOME, INTERNAL, classify, display, nameOf, validName, isLocalHost, pageMayOpen };
});

// Protection against the most common scams on wallets: sites that pretend to be Quinvium, addresses made to look like one
// the user already paid (address poisoning) and the zero-value token transfers that plant such addresses in the history.
// Shared by the extension, the desktop app and its tests. The mobile wallet has the same rules in packages/mobile/src/core/safety.js.
(() => {
  /** Sites run from the project's own domain. Every subdomain of quinvium.com belongs to it. */
  const OFFICIAL_DOMAIN = 'quinvium.com';
  /** The Explorer's second address. */
  const EXPLORER_DOMAIN = 'quinscan.org';
  const NAMES = ['quinvium', 'quintium'];
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/;

  /** Characters that look alike in an address bar, mapped to the letter they imitate. */
  function skeleton(text) {
    return String(text).toLowerCase()
      .replace(/rn/g, 'm').replace(/vv/g, 'w')
      .replace(/[1l|!]/g, 'i').replace(/0/g, 'o').replace(/3/g, 'e').replace(/5/g, 's')
      .replace(/[-_]/g, '');
  }

  function distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j += 1) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  }

  /**
   * How far a site can be trusted with a wallet request.
   * official: quinvium.com or its subdomain, quinscan.org, and Quinvium Browser's own P2P page; local: this computer; lookalike: a name made to look like Quinvium;
   * insecure: plain http on the internet; unknown: any other site.
   */
  function siteTrust(origin) {
    let url;
    try { url = new URL(origin); } catch { return 'unknown'; }
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    // Only Quinvium Browser itself can name this origin; websites always come with http or https.
    if (url.protocol === 'quinvium:') return host === 'p2p' ? 'official' : 'unknown';
    if (LOCAL.test(host)) return 'local';
    if (url.protocol === 'https:' && (host === OFFICIAL_DOMAIN || host.endsWith(`.${OFFICIAL_DOMAIN}`) || host === EXPLORER_DOMAIN || host === `www.${EXPLORER_DOMAIN}`)) return 'official';
    // A name in another script is stored as punycode (xn--…); its Latin letters stay readable in the part before the last dash.
    const labels = host.split('.').map((label) => (label.startsWith('xn--') ? label.slice(4, Math.max(4, label.lastIndexOf('-'))) : label));
    const joined = skeleton(labels.join(''));
    const similar = NAMES.some((name) => joined.includes(name))
      || labels.some((label) => {
        const s = skeleton(label);
        return s.length >= 7 && s.length <= 9 && NAMES.some((name) => distance(s, name) <= 1);
      });
    if (similar || host === `${OFFICIAL_DOMAIN}` || host.endsWith(`.${OFFICIAL_DOMAIN}`)) return url.protocol === 'https:' ? 'lookalike' : 'insecure';
    return url.protocol === 'http:' ? 'insecure' : 'unknown';
  }

  const hex = (a) => String(a ?? '').toLowerCase().replace(/^0x/, '');

  /**
   * A known address that the given one only imitates: the same beginning and end, different middle. People compare
   * the first and last characters, so scammers generate addresses that match there. Returns null when there is none.
   */
  function similarAddress(address, known) {
    const a = hex(address);
    if (a.length !== 40) return null;
    for (const k of known ?? []) {
      const b = hex(k);
      if (b.length !== 40 || b === a) continue;
      let start = 0;
      while (start < 40 && a[start] === b[start]) start += 1;
      let end = 0;
      while (end < 40 && a[39 - end] === b[39 - end]) end += 1;
      if (start >= 2 && end >= 2 && start + end >= 6) return k;
    }
    return null;
  }

  /**
   * A history row made only of zero-value token transfers that this wallet did not send. Anyone can create such
   * a transfer "from" any address, so it only serves to plant a look-alike address in the history.
   */
  function isPoisonRow(row) {
    if (!row || row.data !== undefined || row.local) return false;
    const legs = row.legs ?? [];
    return legs.length > 0 && legs.every((l) => l.token && l.nft === undefined && l.value !== undefined && BigInt(l.value) === 0n);
  }

  const api = { OFFICIAL_DOMAIN, siteTrust, similarAddress, isPoisonRow };
  if (typeof module === 'object' && module.exports) module.exports = api;
  (typeof self !== 'undefined' ? self : globalThis).quinviumSafety = api;
})();

// Display only. The pool list is a set of possible destinations, the work distribution uses the whole chain.
(() => {
  const HOUR = 3600;
  const WINDOWS = [HOUR, 24 * HOUR, 7 * 24 * HOUR];
  const MAX_ROWS = 2000; // MAX_SHARE_ROWS in node/src/rpc/methods.js. At this limit the denominator may be incomplete.
  const FORM = /^0x[0-9a-f]{40}$/i;
  const key = (item) => item.address.toLowerCase();

  // Sort before the bounded compatibility probe, so even a small pool outside the strongest 30 can appear.
  // An exact address can find a new pool with no blocks. Its server must still return work for that contract.
  async function candidates({ day, recent, query, sort, safeUrl, check }) {
    const active = new Set([...day.items, ...(recent?.items ?? [])].filter((p) => p.blocks > 0 || p.miners > 0).map(key));
    const exact = FORM.test(query);
    const rows = day.items.filter((p) => FORM.test(p.address) && safeUrl(p.url) && (exact ? key(p) === query.toLowerCase() : active.has(key(p))));
    const byFee = (a, b) => a.feeBps - b.feeBps;
    const byShare = (a, b) => a.share - b.share;
    if (sort === 'small') rows.sort((a, b) => byShare(a, b) || byFee(a, b));
    else if (sort === 'fee') rows.sort((a, b) => byFee(a, b) || byShare(a, b));
    else rows.sort((a, b) => byShare(b, a));
    const batch = rows.slice(0, 30);
    if (!batch.length) return [];
    const result = await check(batch.map(({ address, url }) => ({ address, url })));
    const verified = new Set(result.filter((c) => c.ok).map(key));
    return batch.filter((p) => verified.has(key(p)));
  }

  // aether_minerShares groups by reward address. This deliberately includes solo and external Stratum
  // recipients, even when they are absent from the factory list. Addresses are not operators or devices.
  function summarize(period) {
    if (!period || !Number.isFinite(period.work) || period.work <= 0 || !Number.isSafeInteger(period.blocks) || period.blocks <= 0) return null;
    if (!Array.isArray(period.items) || !period.items.length || period.items.length >= MAX_ROWS) return null;
    const rows = period.items;
    if (!rows.every((r) => FORM.test(r?.address) && Number.isFinite(r.work) && r.work > 0)) return null;
    const sum = rows.reduce((v, r) => v + r.work, 0);
    if (!Number.isFinite(sum) || Math.abs(sum - period.work) > sum * 1e-10) return null;
    const top = [...rows].sort((a, b) => b.work - a.work).slice(0, 3);
    return {
      address: key(top[0]), largest: top[0].work / sum,
      three: top.reduce((v, r) => v + r.work, 0) / sum, blocks: period.blocks,
    };
  }

  async function distribution(rpc, now) {
    return Promise.all(WINDOWS.map(async (seconds) => {
      const from = now - seconds + 1;
      try {
        const period = await rpc('aether_minerShares', [{ from, to: now }]);
        // A newly started chain or a still building index may cover only a fraction of this window.
        return period?.from === from && period.to === now ? summarize(period) : null;
      } catch { return null; }
    }));
  }

  // A 40% advisory is a UI choice. Use the recent hour and day, skip very small samples.
  function advisory(periods) {
    const candidates = periods.slice(0, 2).map((p, index) => p && { ...p, index })
      .filter((p) => p && p.blocks >= 60 && p.largest >= 0.4);
    return candidates.sort((a, b) => b.largest - a.largest)[0] ?? null;
  }

  const api = { candidates, summarize, distribution, advisory };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.PoolChoice = api;
})();

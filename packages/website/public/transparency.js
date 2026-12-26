// Aggregate public block data only. Do not query wallets, label hardware or mix the two pools into address rankings.
const OFFICIAL = new Set(['0xd7b63bce0e77e0e53d7309e7e64ca4346e0df5c8', '0x54816dabdb710c3dcf55d635e392526b47c64bc6']);
export function concentration(period, from, to) {
  if (period?.from !== from || period.to !== to || !Number.isSafeInteger(period.blocks) || period.blocks < 1 ||
      !Number.isFinite(period.work) || period.work <= 0 || !Array.isArray(period.items) ||
      period.items.length === 0 || period.items.length >= 2000) return null;
  let total = 0, official = 0, blocks = 0;
  const seen = new Set(), work = [];
  for (const row of period.items) {
    const id = typeof row?.address === 'string' ? row.address.toLowerCase() : '';
    if (!/^0x[0-9a-f]{40}$/.test(id) || seen.has(id) || !Number.isFinite(row.work) || row.work <= 0 ||
        !Number.isSafeInteger(row.blocks) || row.blocks < 1) return null;
    seen.add(id);
    work.push(row.work);
    total += row.work;
    blocks += row.blocks;
    if (OFFICIAL.has(id)) official += row.work;
  }
  if (blocks !== period.blocks || !Number.isFinite(total) || Math.abs(total - period.work) > total * 1e-10) return null;
  work.sort((a, b) => b - a);
  return [period.blocks, work[0] / total, work.slice(0, 3).reduce((a, b) => a + b, 0) / total, official / total];
}

export async function readPeriod(seconds, to, request = fetch) {
  const from = to - seconds + 1;
  for (const url of ['https://rpc.quinvium.com', 'https://rpc-backup.quinvium.com']) {
    try {
      const response = await request(url, {
        method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'quinvium_minerShares', params: [{ from, to }] }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) continue;
      const reply = await response.json();
      if (reply?.id !== 1 || reply.error) continue;
      const stats = concentration(reply.result, from, to);
      if (stats) return stats;
    } catch { /* A missing answer is not zero work. */ }
  }
  return null;
}

if (typeof document !== 'undefined') {
  const locale = document.documentElement.lang;
  const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 });
  const stamp = document.querySelector('#sample-time');
  const update = async () => {
    if (document.hidden) return;
    const to = Math.floor(Date.now() / 1000);
    const rows = [...document.querySelectorAll('tr[data-period]')];
    const periods = await Promise.all(rows.map(row => readPeriod(Number(row.dataset.period), to)));
    rows.forEach((row, i) => row.querySelectorAll('td').forEach((cell, j) => {
      const data = periods[i];
      cell.textContent = !data ? '—' : j ? pct.format(data[j]) : data[j].toLocaleString(locale);
    }));
    const time = new Date(to * 1000);
    stamp.textContent = periods.some(Boolean) ? time.toLocaleString(locale) : '';
    stamp.dateTime = time.toISOString();
  };
  update();
  setInterval(update, 300000);
}

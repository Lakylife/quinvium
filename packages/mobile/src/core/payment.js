// What a scanned QR code asks for: a plain address, or a payment link `ethereum:0x…@52401?value=…` / `quinvium:0x…`.
// `value` in the link is in wei (EIP-681), `amount` in whole coins. Anything else returns null.
// The same rules as the browser extension (packages/extension/qr-tools.js).

function query(text) {
  const out = {};
  for (const part of String(text ?? '').split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const key = decodeURIComponent((i < 0 ? part : part.slice(0, i)).replace(/\+/g, ' '));
    const value = i < 0 ? '' : decodeURIComponent(part.slice(i + 1).replace(/\+/g, ' '));
    if (!(key in out)) out[key] = value;
  }
  return out;
}

export function parsePayment(text) {
  const s = String(text ?? '').trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) return { to: s };
  const m = /^(?:ethereum|quinvium):(?:pay-)?(0x[0-9a-fA-F]{40})(?:@(\d+))?(?:\/[^?]*)?(?:\?(.*))?$/i.exec(s);
  if (!m) return null;
  const out = { to: m[1] };
  if (m[2]) out.chainId = Number(m[2]);
  let q;
  try {
    q = query(m[3]);
  } catch {
    return out;
  }
  const value = q.value;
  if (value && /^\d+(\.\d+)?(e\d+)?$/i.test(value)) {
    const [mantissa, exp = '0'] = value.toLowerCase().split('e');
    const [whole, frac = ''] = mantissa.split('.');
    const e = Number(exp) - frac.length;
    if (e >= 0 && e <= 80) out.wei = (BigInt(whole + frac) * 10n ** BigInt(e)).toString();
  } else if (q.amount && /^\d+(\.\d+)?$/.test(q.amount)) out.amount = q.amount;
  return out;
}

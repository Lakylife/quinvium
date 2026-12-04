// Texts built from values: how long a fee tier waits, and a node's refusal in words people understand.

export function waitLabel(t, tier) {
  if (tier.blocks <= 1) return t('next block');
  const s = Number(tier.seconds ?? tier.blocks * 15);
  return s >= 90 ? t('~{n} min', { n: Math.round(s / 60) }) : t('~{n} s', { n: s });
}

/** A node's refusal in words people understand. */
export function sendError(t, e) {
  const m = String(e?.message ?? e ?? '');
  if (/insufficient funds/i.test(m)) return t('Not enough coins for the amount and the fee.');
  if (/nonce too low|already known|known transaction/i.test(m)) return t('This payment was already sent. Check the activity list.');
  if (/underpriced|fee too low|max fee per gas less than block base fee/i.test(m)) return t('The fee is too low right now. Choose a faster fee and try again.');
  if (e?.down) return t('No Quinvium node answered. Check the activity list before you try again.');
  return m;
}

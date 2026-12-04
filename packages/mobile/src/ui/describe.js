// What a row of activity says: a title, a line under it and the amount.
import { rowKind } from '../core/activity.js';
import { formatAmount } from '../core/amounts.js';
import { groupNumber, shortAddress } from '../core/format.js';

export function describeRow(r, t, lang) {
  const kind = rowKind(r);
  const leg = r.legs.find((l) => l.value !== undefined) ?? r.legs[0] ?? null;
  const amount = leg?.value !== undefined
    ? `${leg.sign > 0 ? '+' : '−'}${formatAmount(leg.value, { decimals: leg.decimals, fraction: Math.min(4, leg.decimals), lang })}`
    : leg?.nft !== undefined ? `${leg.sign > 0 ? '+' : '−'}#${leg.nft}` : '';
  const more = r.legs.length > 1 ? r.legs.length - 1 : 0;
  let title;
  let sub;
  if (r.kind === 'payout') {
    title = t('Pool payout');
    sub = `${r.poolName ?? shortAddress(r.pool)} · #${groupNumber(r.block, lang)}`;
  } else if (r.kind === 'mining') {
    title = t('Mining rewards');
    sub = t('Mined {n} blocks', { n: r.blocks });
  } else if (r.status === 'pending') {
    title = t('Sending');
    sub = t('Pending · to {address}', { address: shortAddress(r.to) });
  } else if (r.status === 'dropped') {
    title = t('Not sent');
    sub = t('Another transaction took its place');
  } else if (r.status === 'replaced') {
    title = t('Replaced');
    sub = t('Sent again with a higher fee');
  } else if (r.status === 'failed') {
    title = t('Failed');
    sub = r.to ? t('to {address}', { address: shortAddress(r.to) }) : '';
  } else if (kind === 'in') {
    title = leg?.token ? t('Received {symbol}', { symbol: leg.symbol }) : t('Received');
    sub = r.from ? t('from {address}', { address: shortAddress(r.from) }) : '';
  } else if (!r.legs.length) {
    title = t('Contract call');
    sub = r.to ? t('to {address}', { address: shortAddress(r.to) }) : '';
  } else if (more && r.legs.some((l) => l.sign > 0)) {
    title = t('Swap');
    sub = r.to ? t('with {address}', { address: shortAddress(r.to) }) : '';
  } else {
    title = leg?.token ? t('Sent {symbol}', { symbol: leg.symbol }) : t('Sent');
    sub = r.to ? t('to {address}', { address: shortAddress(r.to) }) : '';
  }
  return { kind, title, sub, amount, symbol: leg?.symbol ?? '', more };
}

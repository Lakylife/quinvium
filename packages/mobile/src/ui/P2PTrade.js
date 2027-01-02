// The pieces of the P2P market shared by the P2P screen and the home screen: the words of each step of a trade, the card
// of a running trade (the look of 19 December 2026: no frames, the four stages, whose turn it is and the time left, one
// button), the bell with what waits for this account, and the notice of a running step that goes away by itself.
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZeroHash } from 'ethers';
import { LOCK, STATE, priceOf, stepAction, tradeStep } from '../core/p2p.js';
import { formatAmount, formatPrice } from '../core/amounts.js';
import { formatDateTime } from '../core/format.js';
import { useP2P } from '../state/p2p.js';
import { useWallet } from '../state/wallet.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { brand } from '../theme/index.js';
import { Button, IconButton } from './Controls.js';
import { Icon } from './Icon.js';
import { Sheet } from './Sheet.js';
import { T } from './Text.js';

/** The words of each step of a trade (see tradeStep in core/p2p.js). */
export function stepTexts(t) {
  return {
    pay4: (v) => t('The seller locked {coin}. Lock {other} {symbol} by {time}.', v),
    collect4: (v) => t('Claim {other} {symbol} by {time} to reveal the secret for the buyer.', v),
    settle4: (v) => t('Release {coin} to the buyer by {time}.', v),
    return4: (v) => t('The seller can recover {coin} from {time}.', v),
    otherBack: (v) => t('The {symbol} is back.', v),
    otherTakeBack: (v) => t('Take back your {other} {symbol}.', v),
    otherLocked: (v) => t('Your {other} {symbol} is locked until {until}; then you take it back.', v),
    released: (v) => t('The trade did not finish and the reservation is released.', v),
    failedSeller: (v) => t('The trade did not finish; the {coin} is back in your offer or your wallet.', v),
    failedBuyer: (v) => t('The trade did not finish; the {coin} went back to the seller.', v),
    expired: (v) => t('The reservation has expired. Release it, and the offer gets its amount back.', v),
    tooLate: (v) => t('It is too late to lock {symbol} now: the seller would have no time to lock the {coin}. The reservation ends at {time}.', v),
    waitConfirm: (v) => t('Waiting for the buyer to confirm the trade (until {time}).', v),
    waitOther: (v) => t('Waiting for the buyer to lock {other} {symbol} for you (until {time}).', v),
    checkOther: (v) => t('The buyer has locked {symbol} for you. The wallet checks the lock on {network}; pull down to read it again.', v),
    badLock: (v) => t('The buyer’s {symbol} lock does not match ({why}). Do not lock the {coin}.', v),
    lockQu: (v) => t('The buyer has locked {other} {symbol} for you until {until}. Now lock {qu} {coin} (by {time}).', v),
    takeBackQu: (v) => t('The buyer did not claim the {coin}. Take it back.', v),
    waitClaim: (v) => t('Waiting for the buyer to claim the {coin} (until {time}). That reveals the secret for your {symbol}.', v),
    claimOther: (v) => t('The buyer has claimed the {coin}. Claim {other} {symbol} by {time}.', v),
    lateOther: (v) => t('The time to claim the {symbol} is over.', v),
    doneSell: (v) => t('Done, {other} {symbol} is in your wallet on {network}.', v),
    doneQu: (v) => t('The buyer has claimed the {coin}.', v),
    doneBuy: (v) => t('Done, {qu} {coin} is in your wallet.', v),
    confirm: (v) => t('Someone took your buy offer. Confirm the trade by {time}.', v),
    lockOther: (v) => t('Step 2 of 3: lock {other} {symbol} on {network} by {time}. The seller gets it only if you get the {coin}.', v),
    report: (v) => t('The {symbol} is locked. It remains to record it on Quinvium so the seller sees it.', v),
    waitReport: (v) => t('The {symbol} lock is signed and waits for the seller to record it on Quinvium (until {time}).', v),
    waitSellerLock: (v) => t('Waiting for the seller to lock {coin} by {time}.', v),
    lockUnread: (v) => t('Waiting for {network} to verify the previous step. No new lock will be sent.', v),
    sending: () => t('Sent, waiting for the block…'),
    lateQu: (v) => t('The time to claim the {coin} is over; it goes back to the seller.', v),
    claimQu: (v) => t('Step 3 of 3: the seller has locked the {coin}. Claim it by {time}.', v),
    relayStep: (v) => t('The buyer has no {coin} for the fee and signed their next step. Send it for them; you get {fee} {coin}.', v),
    relayTake: (v) => t('A buyer with no {coin} for the fee took your offer and signed it (valid until {time}). Send their step; when the trade completes you get {fee} {coin}.', v),
    noSecret: (v) => t('This purchase was started in another app or browser, and only that one has its secret key. Finish it there; locked {symbol} comes back after the deadline.', v),
  };
}

export function whyTexts(t) {
  return {
    missing: t('lock not found'),
    recipient: t('another recipient'),
    token: t('another token'),
    amount: t('smaller amount'),
    hash: t('another secret'),
    time: t('deadline too short'),
  };
}

/** The button of each step. */
export function actionTexts(t) {
  return {
    pay4: (v) => t('Lock {symbol}', v),
    collect4: (v) => t('Claim {symbol}', v),
    settle4: (v) => t('Release {coin} to buyer', v),
    commit: (v) => t('Confirm trade', v),
    lockOther: (v) => t('Lock {symbol}', v),
    report: (v) => t('Finish step 2', v),
    lockQu: (v) => t('Lock {coin}', v),
    claimQu: (v) => t('Claim {coin}', v),
    claimOther: (v) => t('Claim {symbol}', v),
    refundQu: (v) => t('Take back {coin}', v),
    refundOther: (v) => t('Take back {symbol}', v),
    release: (v) => t('Release reservation', v),
    relay: (v) => t('Send for the buyer', v),
  };
}

/** Time left as hours and minutes. */
export function timeLeft(t, seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 48) return t('{n} days', { n: Math.floor(h / 24) });
  return h ? t('{h} h {m} min', { h, m }) : t('{m} min', { m: Math.max(1, m) });
}

/** The values the step texts name, for one trade. */
export function tradeValues(x, { coin, pair, lang }) {
  return { coin, symbol: pair.symbol, network: pair.network, qu: formatAmount(x.qu - (x.iSell ? 0n : x.sale?.fee ?? 0n), { lang }), other: formatAmount(x.other, { decimals: pair.decimals, lang }) };
}

export function stepText(t, s, v, lang) {
  const steps = stepTexts(t);
  const why = whyTexts(t);
  const when = (sec) => (sec ? formatDateTime(sec * 1000, lang) : '—');
  return s.parts.map((p) => steps[p.key]?.({ ...v, time: when(p.time), until: when(p.until), why: why[p.why] ?? '', fee: p.fee !== undefined ? formatAmount(p.fee, { lang }) : '' }) ?? '').join(' ');
}

/** Whether a step of a trade is over and only belongs in the history. */
export const isOver = (s) => (s.tone === 'done' || s.tone === 'off') && !stepAction(s);

/** One running trade. */
export function TradeCard({ x, coin, pair, now, ctx, onAction, busy }) {
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const s = tradeStep(x, pair, now, ctx);
  const action = stepAction(s);
  const v = tradeValues(x, { coin, pair, lang });
  const reached = x.sale
    ? x.sale.state === LOCK.claimed && x.state === STATE.filled ? 4 : [LOCK.open, LOCK.claimed].includes(x.sale.state) ? 3 : x.state === STATE.locked ? 2 : 1
    : x.state === STATE.filled ? 4 : x.state === STATE.locked ? 3 : x.counter?.state === LOCK.open ? 2 : 1;
  const stages = x.sale ? [t('Reserved'), t('{coin} locked', v), t('{symbol} locked', v), t('Done')]
    : [t('Reserved'), t('{symbol} locked', v), t('{coin} locked', v), t('Done')];
  const until = x.sale ? s.parts[0]?.time : x.state === STATE.locked && x.lock ? x.lock.timelock
    : x.state === STATE.reserved ? x.reservedAt + (x.counterLockId !== ZeroHash ? 2 : 1) * 7200 : null;
  const tone = { act: c.accent, wait: c.dim, bad: c.bad, done: c.ok, off: c.dim }[s.tone];
  const badge = { act: t('Your turn'), wait: t('Waiting for the other side'), bad: t('Needs attention'), done: t('Completed'), off: t('Did not finish') }[s.tone];
  const keep = !x.iSell && x.hashlock !== ZeroHash && ctx?.secret && s.tone !== 'done' && s.tone !== 'off';
  return (
    <View style={{ marginTop: 12, paddingVertical: 16, paddingHorizontal: 16, borderRadius: 20, backgroundColor: c.panel, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T weight={600} size={12} upper color={x.iSell ? c.bad : c.ok} style={{ letterSpacing: 0.6 }}>{x.iSell ? t('Sell') : t('Buy')}</T>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <T kind="mono" weight={600} size={14.5}>{`${v.qu} ${coin}`}</T>
          <T size={13} dim>⇄</T>
          <T kind="mono" weight={600} size={14.5}>{`${v.other} ${pair.symbol}`}</T>
        </View>
        <T kind="mono" size={11.5} dim>{`#${x.id}`}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={stages.slice(0, reached).join(', ')}>
        {stages.map((label, i) => {
          const n = i + 1;
          const done = n <= reached;
          const current = n === reached + 1;
          return (
            <View key={n} style={{ flex: 1, gap: 6 }}>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: done ? brand.honey : current ? c.card2 : c.card }}>
                {current ? <View style={{ width: '40%', height: 4, borderRadius: 2, backgroundColor: brand.honey, opacity: 0.55 }} /> : null}
              </View>
              <T size={10.5} color={done || current ? c.text : c.dim} lines={1}>{label}</T>
            </View>
          );
        })}
      </View>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: s.tone === 'act' ? c.soft : c.card }}>
            <T weight={600} size={11.5} color={tone}>{badge}</T>
          </View>
          {until && s.tone !== 'bad' && s.tone !== 'done' && s.tone !== 'off' && until > now ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="clock" size={13} color={c.dim} />
              <T kind="mono" size={11.5} dim>{timeLeft(t, until - now)}</T>
            </View>
          ) : null}
          <T kind="mono" size={11.5} dim style={{ marginLeft: 'auto' }}>{`${formatPrice(priceOf(x.qu, x.other), { decimals: pair.decimals, lang })} ${pair.symbol}`}</T>
        </View>
        <T size={13.5} style={{ lineHeight: 19.5 }} color={s.tone === 'bad' ? c.bad : undefined}>{stepText(t, s, v, lang)}</T>
        {x.sending ? <T kind="mono" size={11.5} dim selectable>{x.sending}</T> : null}
        {!x.iSell && (x.sale ? x.sale.state : x.counter?.state) === LOCK.open ? (
          <T size={12.5} dim style={{ lineHeight: 18 }}>
            {x.counter.sender.toLowerCase() === pair.swap.toLowerCase()
              ? t('If unclaimed, refund to the offer deposit from {time}. Withdraw after the deposit unlocks.', { time: formatDateTime(x.counter.timelock * 1000, lang) })
              : t('If unclaimed, refund to your wallet from {time}.', { time: formatDateTime(x.counter.timelock * 1000, lang) })}
          </T>
        ) : null}
      </View>
      {keep ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <Icon name="lock" size={14} color={c.dim} style={{ marginTop: 2 }} />
          <T size={12} dim style={{ flex: 1, lineHeight: 17 }}>{t('The secret key of this trade is in this phone’s secure storage. A wallet restored from your recovery phrase finds it again.')}</T>
        </View>
      ) : null}
      {action ? <Button title={actionTexts(t)[action](v)} height={48} busy={busy} onPress={() => onAction(action, x, s)} /> : null}
    </View>
  );
}

/** The bell on the home screen: how many steps wait for this account; a tap shows them. */
export function Bell() {
  const p2p = useP2P();
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  if (!p2p?.market) return null;
  const turns = p2p.bell.filter((b) => b.act).length;
  const coin = w.network.symbol;
  const pair = p2p.market.pair;
  const steps = stepTexts(t);
  const lang = settings.lang;
  return (
    <>
      <View>
        <IconButton name="bell" label={turns ? t('Notifications: {n} waiting for you', { n: turns }) : t('Notifications')} bg={c.panel} onPress={() => setOpen(true)} />
        {turns ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: brand.honey, alignItems: 'center', justifyContent: 'center' }}>
            <T kind="mono" weight={600} size={10.5} color={brand.ink}>{turns > 9 ? '9+' : String(turns)}</T>
          </View>
        ) : p2p.bell.length ? <View pointerEvents="none" style={{ position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: c.dim }} /> : null}
      </View>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('Notifications')}>
        <View style={{ marginTop: 8, gap: 4 }}>
          {p2p.bell.length ? p2p.bell.slice(0, 8).map((b) => {
            const v = { coin, symbol: pair.symbol, network: pair.network, qu: formatAmount(b.qu, { lang }), other: formatAmount(b.other, { decimals: pair.decimals, lang }), time: b.time ? formatDateTime(b.time * 1000, lang) : '—', until: b.time ? formatDateTime(b.time * 1000, lang) : '—', why: '', fee: b.fee !== undefined ? formatAmount(b.fee, { lang }) : '' };
            return (
              <Pressable
                key={String(b.id)}
                onPress={() => { setOpen(false); router.push({ pathname: '/p2p', params: { tab: 'mine' } }); }}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}
              >
                <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: b.act ? brand.honey : c.dim }} />
                <View style={{ flex: 1, gap: 3 }}>
                  <T weight={600} size={13.5}>{b.key === 'relayTake' ? t('Sale of {qu} {coin}', v) : b.iSell ? t('You sell {qu} {coin} for {other} {symbol}', v) : t('You buy {qu} {coin} for {other} {symbol}', v)}</T>
                  <T size={12.5} dim style={{ lineHeight: 18 }}>{steps[b.key]?.(v) ?? ''}</T>
                </View>
              </Pressable>
            );
          }) : <T size={14} dim style={{ paddingVertical: 18 }}>{t('Nothing waits for you on the P2P market.')}</T>}
          <Button kind="secondary" title={t('Open P2P')} height={50} style={{ marginTop: 14 }} onPress={() => { setOpen(false); router.push({ pathname: '/p2p', params: { tab: 'mine' } }); }} />
        </View>
      </Sheet>
    </>
  );
}

/** The notice of a running P2P step, at the top of every screen; it goes away by itself once the step is over. */
export function P2PNotice() {
  const p2p = useP2P();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const n = p2p?.notice;
  if (!n) return null;
  const color = n.tone === 'fail' ? c.bad : n.tone === 'done' ? brand.green : brand.honey;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 8, alignItems: 'center', paddingHorizontal: 16 }}>
      <Pressable
        onPress={p2p.dismiss}
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 480, width: '100%', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: brand.pane }}
      >
        {n.tone === 'wait' ? <ActivityIndicator color={brand.honey} /> : <Icon name={n.tone === 'fail' ? 'warning' : 'check'} size={18} color={color} />}
        <T size={13.5} color={brand.paneText} style={{ flex: 1, lineHeight: 19 }}>{n.text}</T>
      </Pressable>
    </View>
  );
}

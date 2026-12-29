// The P2P market of QU for USDT on BNB Chain: the price, the order book, completed trades, and trading itself (since
// December 2026; before, the wallet only showed the market and trading happened in the Quinvium Explorer). A tap on an
// offer takes it, "New offer" posts one, and My trades shows each running trade as a card with its one next step. The
// buyer's secret stays in the phone's secure storage (core/p2p-secret.js).
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';
import { ZeroHash } from 'ethers';
import { costOf, bookSides, coverOffers, marketSummary, readBook, readFilled, readFunds, tradeStep } from '../core/p2p.js';
import { formatAmount, formatPrice } from '../core/amounts.js';
import { formatDate, formatDateTime, formatPercent, groupNumber } from '../core/format.js';
import { useP2P } from '../state/p2p.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { CoinText, Unit } from '../ui/Coin.js';
import { Button, Tabs } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { OfferSheet, TakeSheet, stepError } from '../ui/P2PSheets.js';
import { TradeCard, actionTexts, isOver, stepText, stepTexts, tradeValues } from '../ui/P2PTrade.js';
import { Screen } from '../ui/Screen.js';
import { Label, T } from '../ui/Text.js';

const REFRESH_MS = 20_000;
const STEP = 10;   // offers per side, then "Show more"

export default function P2P() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const p2p = useP2P();
  const params = useLocalSearchParams();
  const market = p2p.market;
  const pair = market?.pair ?? null;
  const coin = w.network.symbol;
  const me = w.account?.address ?? null;
  const [tab, setTab] = useState(params.tab === 'mine' ? 'mine' : 'offers');
  const [book, setBook] = useState(null);       // { asks, bids }
  const [filled, setFilled] = useState(null);   // { total, items, complete }
  const [failed, setFailed] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [shown, setShown] = useState({ asks: STEP, bids: STEP });
  const [taking, setTaking] = useState(null);   // the offer in the take sheet
  const [posting, setPosting] = useState(false);
  const remote = p2p.remote;
  const busy = useRef(false);
  useEffect(() => { if (params.tab === 'mine') setTab('mine'); }, [params.tab]);

  const load = useCallback(async () => {
    if (!market || busy.current) return;
    busy.current = true;
    try {
      const [b, f] = await Promise.allSettled([
        readBook(w.call, market).then(async (list) => coverOffers(list, await readFunds(w.call, remote, market.pair, list))),
        readFilled(w.call, market),
        p2p.load(),
      ]);
      if (b.status === 'fulfilled') setBook(bookSides(b.value));
      if (f.status === 'fulfilled') setFilled(f.value);
      setFailed(b.status === 'rejected' && f.status === 'rejected');
    } finally {
      busy.current = false;
    }
  }, [market, w.call, remote, p2p.load]); // eslint-disable-line react-hooks/exhaustive-deps

  // Read while the screen is in front, again every 20 s.
  useFocusEffect(useCallback(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]));

  const onRefresh = useCallback(async () => {
    setPulling(true);
    try {
      await load();
    } finally {
      setPulling(false);
    }
  }, [load]);

  const footer = market ? <Button title={t('New offer')} icon="plus" onPress={() => setPosting(true)} /> : null;
  const afterStep = () => { setTab('mine'); load(); };

  if (!market) {
    return (
      <Screen title="P2P">
        <T size={14} dim center style={{ paddingTop: 48, paddingHorizontal: 32, lineHeight: 21 }}>{t('P2P exchange is not running on this network yet.')}</T>
      </Screen>
    );
  }

  const now = p2p.mine?.now ?? Date.now() / 1000;
  const summary = filled && book ? marketSummary(filled, book, now) : null;
  const v = { coin, symbol: pair.symbol, network: pair.network };
  const price = (p) => formatPrice(p, { decimals: pair.decimals, lang });
  const other = (a) => formatAmount(a, { decimals: pair.decimals, lang });
  const loading = !book && !filled && !failed;

  const mine = p2p.mine;
  return (
    <Screen title="P2P" footer={footer} refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={c.dim} />}>
      <T size={13.5} dim style={{ marginHorizontal: 24, marginTop: 2, lineHeight: 20 }}>
        {t('People swap {coin} for {symbol} directly from their wallets. They set the price themselves and only contracts hold the coins, never an operator.', v)}
      </T>

      <View style={{ marginTop: 14, marginHorizontal: 20, paddingTop: 16, paddingBottom: 6, paddingHorizontal: 18, borderRadius: 20, backgroundColor: c.panel }}>
        <Label>{`${coin} / ${pair.symbol} · ${pair.network}`}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
          <T kind="display" weight={600} size={32} style={{ letterSpacing: -1 }} adjustsFontSizeToFit numberOfLines={1}>{summary?.last != null ? price(summary.last) : '—'}</T>
          <Unit symbol={pair.symbol} size={16} color={c.accent} kind="display" />
        </View>
        <T size={13} color={summary?.change > 0 ? c.ok : summary?.change < 0 ? c.bad : c.dim} style={{ marginTop: 2 }}>
          {loading ? t('Loading') : summary?.last == null ? t('No completed trade yet.') : summary.change !== null
            ? t('{change} in 24 h', { change: `${summary.change > 0 ? '+' : summary.change < 0 ? '−' : ''}${formatPercent(Math.abs(summary.change), lang)}` })
            : t('Price of the last trade')}
        </T>
        <View style={{ marginTop: 10 }}>
          <Line label={t('24 h range')} value={summary?.low != null ? `${price(summary.low)} – ${price(summary.high)}` : '—'} />
          <Line label={t('24 h volume')} value={summary ? `${other(summary.volume)}${summary.partial ? '+' : ''} ${pair.symbol}` : '—'} />
          <Line label={t('Open offers')} value={book ? groupNumber(book.asks.length + book.bids.length, lang) : '—'} last />
        </View>
      </View>

      {failed ? <T size={13} color={c.bad} center style={{ marginTop: 12, marginHorizontal: 24 }}>{t('No Quinvium node answers right now. The wallet keeps trying.')}</T> : null}

      <Tabs
        value={tab}
        onChange={setTab}
        style={{ marginTop: 18, marginHorizontal: 20 }}
        options={[{ value: 'offers', label: t('Offers') }, { value: 'trades', label: t('Trades') }, { value: 'mine', label: t('My trades') }]}
      />

      <View style={{ marginHorizontal: 20 }}>
        {loading ? <ActivityIndicator color={c.dim} style={{ marginTop: 24 }} /> : null}

        {tab === 'offers' && book ? (
          <>
            {[['asks', t('Offers to sell'), true], ['bids', t('Offers to buy'), false]].map(([side, heading, sells]) => (
              <View key={side}>
                <Heading>{heading}</Heading>
                {book[side].length ? book[side].slice(0, shown[side]).map((o) => (
                  <OfferRow key={o.id} o={o} sells={sells} mine={!!me && o.maker.toLowerCase() === me.toLowerCase()} price={price} other={other} pair={pair} coin={coin} onPress={() => setTaking(o)} />
                )) : <T size={13.5} dim style={{ paddingTop: 6 }}>{t('No open offer.')}</T>}
                {book[side].length > shown[side] ? <More onPress={() => setShown((s) => ({ ...s, [side]: s[side] + STEP }))} /> : null}
              </View>
            ))}
            <Heading>{t('How a swap works')}</Heading>
            <View style={{ gap: 10, padding: 16, borderRadius: 18, backgroundColor: c.panel }}>
              {[
                t('Sellers and buyers set their own price. A specific person takes an offer; nothing is matched automatically.'),
                ...(market.v4 ? [t('On a sell offer, {coin} locks first. The buyer locks {symbol}, then the seller claims it and anyone can release {coin} to the buyer.', v)] : [
                t('The buyer locks {symbol} on {network}, then the seller locks {coin} on Quinvium, both under the hash of the same secret.', v),
                t('The buyer claims {coin} with the secret and so reveals it. The seller uses it to claim {symbol}. If one side does not finish, the coins go back after the deadline.', v)]),
              ].map((text, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                  <T kind="mono" weight={600} size={13} color={c.accent}>{i + 1}</T>
                  <T size={13} style={{ flex: 1, lineHeight: 19 }}>{text}</T>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {tab === 'trades' && filled ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Heading>{t('Completed trades')}</Heading>
              {filled.total ? <T kind="mono" size={12} dim>{groupNumber(filled.total, lang)}</T> : null}
            </View>
            {filled.items.length ? filled.items.slice(0, 50).map((x) => (
              <Pressable
                key={`${x.hash}:${x.id}`}
                onPress={() => router.push(`/tx/${x.hash}`)}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <CoinText amount={formatAmount(x.qu, { lang })} symbol={coin} kind="sans" size={14.5} />
                  <T kind="mono" size={11.5} dim lines={1}>{formatDateTime(x.time * 1000, lang)}</T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <CoinText amount={price(x.price)} symbol={pair.symbol} size={13} />
                  <T kind="mono" size={11.5} dim>{`${other(x.other)} ${pair.symbol}`}</T>
                </View>
                <Icon name="chevronRight" size={16} color={c.dim} />
              </Pressable>
            )) : <T size={13.5} dim style={{ paddingTop: 6 }}>{t('No completed trade yet.')}</T>}
          </>
        ) : null}

        {tab === 'mine' ? (
          <Mine mine={mine} pair={pair} coin={coin} price={price} onDone={load} />
        ) : null}
      </View>
      {taking ? <TakeSheet offer={taking} onClose={() => setTaking(null)} onDone={() => { setTaking(null); afterStep(); }} /> : null}
      <OfferSheet visible={posting} lastPrice={summary?.last ?? null} onClose={() => setPosting(false)} onDone={() => { setPosting(false); afterStep(); }} />
    </Screen>
  );
}

function Heading({ children }) {
  return <T kind="display" weight={600} size={17} accessibilityRole="header" style={{ marginTop: 22, marginBottom: 4, marginHorizontal: 4 }}>{children}</T>;
}

function More({ onPress }) {
  const t = useT();
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 8, borderRadius: 14, backgroundColor: c.panel, opacity: pressed ? 0.7 : 1 })}>
      <T weight={600} size={14}>{t('Show more')}</T>
    </Pressable>
  );
}

function Line({ label, value, last }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 42, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      <T size={13.5} dim>{label}</T>
      <T kind="mono" weight={500} size={13} lines={1} style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
    </View>
  );
}

/** One offer: its price, how much QU is left, the smallest trade and how long it is valid. */
function OfferRow({ o, sells, mine, price, other, pair, coin, onPress }) {
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const sub = [
    mine ? t('Yours') : null,
    o.minAmount > 0n ? t('Minimum {amount} {coin}', { amount: formatAmount(o.minAmount, { lang, fixed: false }), coin }) : null,
    t('Until {date}', { date: formatDate(o.expiresAt * 1000, lang) }),
  ].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={mine ? undefined : onPress}
      disabled={mine}
      accessibilityRole="button"
      accessibilityHint={mine ? undefined : sells ? t('Buy {coin}', { coin }) : t('Sell {coin}', { coin })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <CoinText amount={price(o.price)} symbol={pair.symbol} kind="sans" size={14.5} color={sells ? c.bad : c.ok} />
        <T kind="mono" size={11.5} dim lines={1}>{sub}</T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <CoinText amount={formatAmount(o.remaining, { lang })} symbol={coin} size={13} />
        <T kind="mono" size={11.5} dim>{`${other(costOf(o.remaining, o.price))} ${pair.symbol}`}</T>
      </View>
      {mine ? null : <Icon name="chevronRight" size={16} color={c.dim} />}
    </Pressable>
  );
}

/** The trades of this account: running ones as cards with their next step, finished ones as rows, and its open offers. */
function Mine({ mine, pair, coin, price, onDone }) {
  const t = useT();
  const { c } = useTheme();
  const w = useWallet();
  const p2p = useP2P();
  const { settings } = useSettings();
  const lang = settings.lang;
  const steps = useMemo(() => stepTexts(t), [t]);
  if (!w.account) return null;
  if (!mine) return <ActivityIndicator color={c.dim} style={{ marginTop: 24 }} />;
  const now = p2p.mine?.now ?? Date.now() / 1000;
  const when = (s) => (s ? formatDateTime(s * 1000, lang) : '—');
  const v = { coin, symbol: pair.symbol, network: pair.network, decimals: pair.decimals };
  const all = mine.trades.map((x) => ({ x, ctx: p2p.ctxOf(x), s: tradeStep(x, pair, now, p2p.ctxOf(x)) }));
  const running = all.filter(({ s }) => !isOver(s));
  const history = all.filter(({ s }) => isOver(s));
  const run = async (name, arg, label, extra) => {
    const ok = await p2p.run(name, arg, { reason: label, extra, describe: (e) => stepError(t, e, v, lang) });
    if (ok) onDone?.();
  };
  return (
    <>
      {(mine.takes ?? []).filter((x) => x.deadline > now).map((x, i) => (
        <View key={`take${i}`} style={{ gap: 12, marginTop: 12, padding: 16, borderRadius: 20, backgroundColor: c.panel }}>
          <T weight={600} size={14.5}>{t('Sale of {qu} {coin}', { coin, qu: formatAmount(x.qu, { lang }) })}</T>
          <T size={13.5} style={{ lineHeight: 19.5 }}>{steps.relayTake({ coin, time: when(x.deadline), fee: formatAmount(x.fee, { lang }) })}</T>
          <Button title={t('Send for the buyer')} height={48} busy={!!p2p.busy} onPress={() => run('relay', x.data, t('Send for the buyer'))} />
        </View>
      ))}
      {running.map(({ x, ctx }) => (
        <TradeCard
          key={x.id}
          x={x}
          coin={coin}
          pair={pair}
          now={now}
          ctx={ctx}
          busy={!!p2p.busy && p2p.busy.endsWith(`:${x.id}`)}
          onAction={(name, trade) => run(name, name === 'relay' ? trade.signed.data : trade, actionTexts(t)[name](tradeValues(trade, { coin, pair, lang })))}
        />
      ))}
      {mine.deposits === null ? <T dim size={13} style={{ marginTop: 12 }}>{t('Unable to check deposits on {network}. Pull down to retry.', v)}</T> : null}
      {mine.deposits?.map((d) => (
        <View key={`deposit-${d.id}`} style={{ marginTop: 12, padding: 16, gap: 8, backgroundColor: c.panel, borderRadius: 20 }}>
          <T weight={600} size={14}>{t('Deposit #{id} · withdrawal from {time}', { id: d.id, time: when(d.unlockAt) })}</T>
          <CoinText amount={formatAmount(d.amount, { decimals: pair.decimals, lang })} symbol={pair.symbol} size={14} />
          {d.unlockAt <= now ? (
            <Button kind="secondary" title={t('Take back')} busy={!!p2p.busy} onPress={() => run('withdrawDeposit', d, t('Take back'))} />
          ) : null}
        </View>
      ))}
      {!running.length && !(mine.takes ?? []).length && !mine.deposits?.length ? (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
          <Icon name="swap" size={26} color={c.dim} />
          <T size={14} dim center style={{ lineHeight: 20, marginHorizontal: 24 }}>{t('No running trade. Tap an offer to take it, or post your own with New offer.')}</T>
        </View>
      ) : null}

      {mine.offers.length ? (
        <>
          <Heading>{t('My offers')}</Heading>
          {mine.offers.map((o) => {
            const over = o.expiresAt <= now;
            return (
              <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line }}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T weight={600} size={14.5} color={o.sells ? c.bad : c.ok}>{o.sells ? t('Sell') : t('Buy')}</T>
                  <T kind="mono" size={11.5} dim lines={1}>{t('Until {date}', { date: formatDate(o.expiresAt * 1000, lang) })}</T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <CoinText amount={formatAmount(o.remaining, { lang })} symbol={coin} size={13} />
                  <CoinText amount={price(o.price)} symbol={pair.symbol} size={11.5} weight={400} color={c.dim} />
                </View>
                {!over && o.sells && o.next === ZeroHash ? (
                  <Button kind="secondary" title={t('Add trade slots')} height={38} busy={!!p2p.busy} onPress={() => run('refill4', o, t('Add trade slots'))} />
                ) : over ? (
                  <Button kind="secondary" title={t('Take back')} height={38} style={{ paddingHorizontal: 12 }} busy={p2p.busy === `takeBack:${o.id}`} onPress={() => run('takeBack', o, t('Take back'))} />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessible accessibilityLabel={t('Locked until {time}; it cannot be cancelled earlier.', { time: when(o.expiresAt) })}>
                    <Icon name="lock" size={14} color={c.dim} />
                    <T size={12} dim>{t('Locked')}</T>
                  </View>
                )}
              </View>
            );
          })}
        </>
      ) : null}

      {history.length ? (
        <>
          <Heading>{t('Earlier trades')}</Heading>
          {history.map(({ x, s }) => (
            <View key={x.id} accessible accessibilityLabel={stepText(t, s, tradeValues(x, { coin, pair, lang }), lang)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <T kind="mono" size={11.5} dim style={{ width: 38 }}>{`#${x.id}`}</T>
              <T weight={600} size={13} color={x.iSell ? c.bad : c.ok} style={{ width: 52 }}>{x.iSell ? t('Sell') : t('Buy')}</T>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <CoinText amount={formatAmount(x.qu, { lang })} symbol={coin} size={13} />
                <T kind="mono" size={11.5} dim lines={1}>{`${formatAmount(x.other, { decimals: pair.decimals, lang })} ${pair.symbol} · ${formatDate(x.reservedAt * 1000, lang)}`}</T>
              </View>
              <T size={12} weight={600} color={s.tone === 'done' ? c.ok : c.dim}>{s.tone === 'done' ? t('Completed') : t('Did not finish')}</T>
            </View>
          ))}
        </>
      ) : null}
    </>
  );
}

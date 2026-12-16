// The P2P market of QU for USDT on BNB Chain, read only: the price, the order book, completed trades and the trades and
// offers of this account with their next step. Offers are posted and trades made in the Quinvium Explorer (/p2p), which
// keeps the buyer's secret in the browser; the button at the bottom opens it.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, View } from 'react-native';
import { costOf, bookSides, coverOffers, marketOf, marketSummary, otherChain, readBook, readFilled, readFunds, readMine, tradeStep } from '../core/p2p.js';
import { formatAmount, formatPrice } from '../core/amounts.js';
import { formatDate, formatDateTime, formatPercent, groupNumber } from '../core/format.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { CoinText, Unit } from '../ui/Coin.js';
import { Button, Tabs } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { Screen } from '../ui/Screen.js';
import { Dot } from '../ui/Shapes.js';
import { Label, T } from '../ui/Text.js';

const REFRESH_MS = 20_000;
const STEP = 10;   // offers per side, then "Show more"

/** The words of each step of a trade (see tradeStep in core/p2p.js). */
function stepTexts(t) {
  return {
    otherBack: (v) => t('The {symbol} is back.', v),
    otherTakeBack: (v) => t('Take back your {other} {symbol} in the Quinvium Explorer.', v),
    otherLocked: (v) => t('Your {other} {symbol} is locked until {until}; then you take it back.', v),
    released: (v) => t('The trade did not finish and the reservation is released.', v),
    failedSeller: (v) => t('The trade did not finish; the {coin} is back in your wallet.', v),
    failedBuyer: (v) => t('The trade did not finish; the {coin} went back to the seller.', v),
    expired: (v) => t('The reservation has expired. Anyone can release it in the Quinvium Explorer, and the offer gets its amount back.', v),
    waitConfirm: (v) => t('Waiting for the buyer to confirm the trade (until {time}).', v),
    waitOther: (v) => t('Waiting for the buyer to lock {other} {symbol} for you (until {time}). The {coin} stays in your wallet until then.', v),
    checkOther: (v) => t('The buyer has locked {symbol} for you. Check it and lock the {coin} in the Quinvium Explorer by {time}.', v),
    badLock: (v) => t('The buyer’s {symbol} lock does not match ({why}). Do not lock the {coin}.', v),
    lockQu: (v) => t('The buyer has locked {other} {symbol} for you until {until}. Lock {qu} {coin} in the Quinvium Explorer by {time}.', v),
    takeBackQu: (v) => t('The buyer did not claim the {coin}. Take it back in the Quinvium Explorer.', v),
    waitClaim: (v) => t('Waiting for the buyer to claim the {coin} (until {time}). That reveals the secret for your {symbol}.', v),
    claimOther: (v) => t('The buyer has claimed the {coin}. Claim {other} {symbol} in the Quinvium Explorer by {time}.', v),
    lateOther: (v) => t('The time to claim the {symbol} is over.', v),
    doneSell: (v) => t('Done, {other} {symbol} is in your wallet on {network}.', v),
    doneQu: (v) => t('The buyer has claimed the {coin}.', v),
    doneBuy: (v) => t('Done, {qu} {coin} is in your wallet.', v),
    confirm: (v) => t('Someone took your buy offer. Confirm the trade in the Quinvium Explorer by {time}.', v),
    lockOther: (v) => t('Lock {other} {symbol} on {network} in the Quinvium Explorer by {time}. The seller gets it only if you get the {coin}.', v),
    waitSellerLock: (v) => t('Waiting for the seller to lock the {coin} (until {time}). If they do not, your {symbol} comes back.', v),
    lateQu: (v) => t('The time to claim the {coin} is over; it goes back to the seller.', v),
    claimQu: (v) => t('The seller has locked the {coin}. Claim it in the Quinvium Explorer by {time}.', v),
    relayStep: (v) => t('The buyer has no {coin} for the fee and signed their next step. Send it for them in the Quinvium Explorer; you get {fee} {coin}.', v),
  };
}

function whyTexts(t) {
  return {
    missing: t('lock not found'),
    recipient: t('another recipient'),
    token: t('another token'),
    amount: t('smaller amount'),
    hash: t('another secret'),
    time: t('deadline too short'),
  };
}

export default function P2P() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const market = marketOf(w.network.chainId);
  const pair = market?.pair ?? null;
  const coin = w.network.symbol;
  const me = w.account?.address ?? null;
  const [tab, setTab] = useState('offers');
  const [book, setBook] = useState(null);       // { asks, bids }
  const [filled, setFilled] = useState(null);   // { total, items, complete }
  const [mine, setMine] = useState(null);       // { trades, offers }
  const [failed, setFailed] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [shown, setShown] = useState({ asks: STEP, bids: STEP });
  const remote = useMemo(() => (pair ? otherChain(pair) : null), [pair]);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (!market || busy.current) return;
    busy.current = true;
    try {
      const [b, f, m] = await Promise.allSettled([
        readBook(w.call, market).then(async (list) => coverOffers(list, await readFunds(w.call, remote, market.pair, list))),
        readFilled(w.call, market),
        me ? readMine(w.call, market, me, { remote }) : Promise.resolve({ trades: [], offers: [] }),
      ]);
      if (b.status === 'fulfilled') setBook(bookSides(b.value));
      if (f.status === 'fulfilled') setFilled(f.value);
      if (m.status === 'fulfilled') setMine(m.value);
      setFailed(b.status === 'rejected' && f.status === 'rejected');
    } finally {
      busy.current = false;
    }
  }, [market, w.call, me, remote]);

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

  const footer = market ? <Button kind="secondary" title={t('Trade in Quinvium Explorer')} icon="external" onPress={() => Linking.openURL(`${w.network.explorer}/p2p`)} /> : null;

  if (!market) {
    return (
      <Screen title="P2P">
        <T size={14} dim center style={{ paddingTop: 48, paddingHorizontal: 32, lineHeight: 21 }}>{t('P2P exchange is not running on this network yet.')}</T>
      </Screen>
    );
  }

  const now = Date.now() / 1000;
  const summary = filled && book ? marketSummary(filled, book, now) : null;
  const v = { coin, symbol: pair.symbol, network: pair.network };
  const price = (p) => formatPrice(p, { decimals: pair.decimals, lang });
  const other = (a) => formatAmount(a, { decimals: pair.decimals, lang });
  const loading = !book && !filled && !failed;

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
                  <OfferRow key={o.id} o={o} sells={sells} mine={!!me && o.maker.toLowerCase() === me.toLowerCase()} price={price} other={other} pair={pair} coin={coin} />
                )) : <T size={13.5} dim style={{ paddingTop: 6 }}>{t('No open offer.')}</T>}
                {book[side].length > shown[side] ? <More onPress={() => setShown((s) => ({ ...s, [side]: s[side] + STEP }))} /> : null}
              </View>
            ))}
            <Heading>{t('How a swap works')}</Heading>
            <View style={{ gap: 10, padding: 16, borderRadius: 18, backgroundColor: c.panel }}>
              {[
                t('Sellers and buyers set their own price. A specific person takes an offer; nothing is matched automatically.'),
                t('The buyer locks {symbol} on {network}, then the seller locks {coin} on Quinvium, both under the hash of the same secret.', v),
                t('The buyer claims {coin} with the secret and so reveals it. The seller uses it to claim {symbol}. If one side does not finish, the coins go back after the deadline.', v),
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
          <Mine mine={mine} pair={pair} coin={coin} price={price} other={other} />
        ) : null}
      </View>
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
function OfferRow({ o, sells, mine, price, other, pair, coin }) {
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <CoinText amount={price(o.price)} symbol={pair.symbol} kind="sans" size={14.5} color={sells ? c.bad : c.ok} />
        <T kind="mono" size={11.5} dim lines={1}>{sub}</T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <CoinText amount={formatAmount(o.remaining, { lang })} symbol={coin} size={13} />
        <T kind="mono" size={11.5} dim>{`${other(costOf(o.remaining, o.price))} ${pair.symbol}`}</T>
      </View>
    </View>
  );
}

/** The trades of this account with their next step, and its open offers. */
function Mine({ mine, pair, coin, price, other }) {
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const steps = useMemo(() => stepTexts(t), [t]);
  const why = useMemo(() => whyTexts(t), [t]);
  if (!mine) return null;
  const now = Date.now() / 1000;
  const when = (s) => (s ? formatDateTime(s * 1000, lang) : '—');
  const tone = { act: c.accent, wait: c.dim, done: c.ok, off: c.dim, bad: c.bad };
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, padding: 14, borderRadius: 16, backgroundColor: c.soft }}>
        <Icon name="info" size={18} color={c.accent} style={{ marginTop: 1 }} />
        <T size={13} style={{ flex: 1, lineHeight: 19 }}>
          {t('Trades are made in the Quinvium Explorer. Finish each step in the browser where you started the trade: only that browser keeps the trade’s secret key.')}
        </T>
      </View>
      <Heading>{t('My trades')}</Heading>
      {(mine.takes ?? []).map((x, i) => (
        <View key={`take${i}`} style={{ flexDirection: 'row', gap: 8, marginTop: 10, padding: 16, borderRadius: 18, backgroundColor: c.panel }}>
          <Dot color={c.accent} size={8} style={{ marginTop: 6 }} />
          <T size={13.5} style={{ flex: 1, lineHeight: 19.5 }}>
            {t('A buyer with no {coin} for the fee wants {qu} {coin} from your offer and signed it. Send their step in the Quinvium Explorer by {time}; when the trade completes you get {fee} {coin}.', { coin, qu: formatAmount(x.qu, { lang }), fee: formatAmount(x.fee, { lang }), time: when(x.deadline) })}
          </T>
        </View>
      ))}
      {mine.trades.length ? mine.trades.map((x) => {
        const s = tradeStep(x, pair, now);
        const v = { coin, symbol: pair.symbol, network: pair.network, qu: formatAmount(x.qu, { lang }), other: other(x.other) };
        const text = s.parts.map((p) => steps[p.key]({ ...v, time: when(p.time), until: when(p.until), why: why[p.why] ?? '', fee: p.fee !== undefined ? formatAmount(p.fee, { lang }) : '' })).join(' ');
        return (
          <View key={x.id} style={{ gap: 8, marginTop: 10, padding: 16, borderRadius: 18, backgroundColor: c.panel }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <T weight={600} size={14.5} style={{ flex: 1 }}>{x.iSell ? t('You sell {qu} {coin} for {other} {symbol}', v) : t('You buy {qu} {coin} for {other} {symbol}', v)}</T>
              <T kind="mono" size={12} dim>{`#${x.id}`}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Dot color={tone[s.tone]} size={8} style={{ marginTop: 6 }} />
              <T size={13.5} style={{ flex: 1, lineHeight: 19.5 }} color={s.tone === 'bad' ? c.bad : undefined}>{text}</T>
            </View>
          </View>
        );
      }) : <T size={13.5} dim style={{ paddingTop: 6 }}>{t('No trades yet.')}</T>}
      {mine.offers.length ? (
        <>
          <Heading>{t('My offers')}</Heading>
          {mine.offers.map((o) => (
            <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T weight={600} size={14.5} color={o.sells ? c.bad : c.ok}>{o.sells ? t('Sell') : t('Buy')}</T>
                <T kind="mono" size={11.5} dim lines={1}>{t('Until {date}', { date: formatDate(o.expiresAt * 1000, lang) })}</T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <CoinText amount={formatAmount(o.remaining, { lang })} symbol={coin} size={13} />
                <CoinText amount={price(o.price)} symbol={pair.symbol} size={11.5} weight={400} color={c.dim} />
              </View>
            </View>
          ))}
        </>
      ) : null}
    </>
  );
}

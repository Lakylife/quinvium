// Taking an offer and posting a new one, each in a sheet over the P2P screen, and the words for a step the wallet
// refused or the network did not take.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { OFFER_DAYS, REMOTE, buyerFees, maxBuy, maxSell } from '../core/p2p-actions.js';
import { amountInput, formatAmount, formatExact, formatPrice, parseAmount } from '../core/amounts.js';
import { formatDateTime, shortAddress } from '../core/format.js';
import { costOf, sellerHistory } from '../core/p2p.js';
import { useP2P } from '../state/p2p.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { Button, Field, Note, Segments, Tabs } from './Controls.js';
import { Sheet } from './Sheet.js';
import { Label, T } from './Text.js';

/** A refused or failed step in words. */
export function stepError(t, e, v, lang) {
  const qu = (x) => formatAmount(x ?? 0n, { lang, fixed: false });
  const other = (x) => formatAmount(x ?? 0n, { decimals: v.decimals ?? 18, lang, fixed: false });
  const why = { missing: t('lock not found'), recipient: t('another recipient'), token: t('another token'), amount: t('smaller amount'), hash: t('another secret'), time: t('deadline too short') };
  const x = e?.v ?? {};
  switch (e?.reason) {
    case 'previousOffer': return t('Your previous offer was confirmed. Check My trades before creating another.');
    case 'lockUnread': return t('Waiting for {network} to verify the previous step. No new lock will be sent.', v);
    case 'noTrusted': return t('The main node does not answer right now, and this step is not left to a community node. Nothing was sent. Try again later, or set your own node in Settings.');
    case 'notConfirmed': return t('The main node shows this trade differently, so nothing was sent. Pull down to read the trade again.');
    case 'noSecret': return t('This phone does not have the secret key of this trade, so nothing was sent.');
    case 'lowGas': return t('The network fee needs about {need} {coin}, but this account has {have} {coin}.', { ...v, need: qu(e.need ?? x.need), have: qu(e.have ?? x.have) });
    case 'lowGasOther': return t('The fee on {network} needs about {need} BNB, but this account has {have} BNB there. Send a little BNB to the same address on {network} and try again.', { ...v, need: qu(x.need), have: qu(x.have) });
    case 'lowOther': return t('You do not have enough {symbol} on {network}: you have {have}.', { ...v, have: other(x.have) });
    case 'noDeposit': return t('The deposit that pays for this offer on {network} does not hold enough {symbol}, so nothing was locked.', v);
    case 'badLock': return t('The buyer’s {symbol} lock does not match ({why}). Do not lock the {coin}.', { ...v, why: why[x.why] ?? '' });
    case 'badNumber': return t('Enter the amount and the price.');
    case 'badMin': return t('The smallest trade cannot be more than the amount.');
    case 'badAmount': return t('Enter an amount between the minimum and what is available.');
    case 'ownOffer': return t('This is your own offer.');
    case 'overBalance': return t('This account can offer at most {max} {coin}: what it holds less the network fees.', { ...v, max: qu(x.max) });
    case 'needQu': return t('To buy, this account needs about {fee} {coin} for the fees on Quinvium.', { ...v, fee: qu(x.fee) });
    case 'needQuClaim': return t('Claiming needs about {fee} {coin} in this account for the fee. If you do not claim, your locked {symbol} comes back after the deadline.', { ...v, fee: qu(x.fee) });
    case 'lowQu': return t('To sell, keep the {coin} you sell and a little more for the fees in this account; it has {have} {coin}.', { ...v, have: qu(x.have) });
    case 'failed': return t('The transaction failed on the network. Nothing changed hands.');
    case 'slow': return t('The transaction is not in a block yet. The trade updates by itself once it is.');
    default:
      if (e?.answered) return t('The network refused the step: {message}', { message: String(e.message ?? '').slice(0, 160) });
      if (e?.down) return t('No node answers right now. Try again in a moment.');
      return String(e?.message ?? e);
  }
}

/** Taking one offer: how much, what it costs, and the button. */
export function TakeSheet({ offer, onClose, onDone }) {
  const t = useT();
  const { c } = useTheme();
  const w = useWallet();
  const p2p = useP2P();
  const { settings } = useSettings();
  const lang = settings.lang;
  const pair = p2p.market.pair;
  const coin = w.network.symbol;
  const v = { coin, symbol: pair.symbol, network: pair.network, decimals: pair.decimals };
  const [text, setText] = useState('');
  const [preview, setPreview] = useState({});
  useEffect(() => {
    setPreview({});
    if (!offer?.sells) return;
    let active = true;
    const show = (data) => { if (active) setPreview((p) => ({ ...p, ...data })); };
    if (!p2p.market.v4) sellerHistory(w.call, p2p.market, offer.maker, Date.now() / 1000).then((history) => show({ history })).catch(() => {});
    Promise.all([buyerFees(w.call, p2p.market.v4 ? ['Take4'] : undefined), p2p.remote('eth_gasPrice', [])])
      .then(([qu, gas]) => show({ qu, bnb: BigInt(gas) * 200000n })).catch(() => {});
    return () => { active = false; };
  }, [offer, w.call, p2p.market, p2p.remote]);
  useEffect(() => { if (offer) setText(amountInput(offer.remaining, { lang })); }, [offer, lang]);
  if (!offer) return null;
  const amount = parseAmount(text) ?? 0n;
  const cost = costOf(amount, offer.price);
  const buys = offer.sells;   // the taker buys QU from a sell offer
  const qu = `${formatAmount(amount, { lang })} ${coin}`;
  const usdt = `${formatAmount(cost, { decimals: pair.decimals, lang })} ${pair.symbol}`;
  const facts = [
    [t('Offered by'), shortAddress(offer.maker)],
    [t('Price'), `${formatPrice(offer.price, { decimals: pair.decimals, lang })} ${pair.symbol}`],
    [t('Available'), `${formatAmount(offer.remaining, { lang })} ${coin}`],
    [t('Minimum'), offer.minAmount > 0n ? `${formatAmount(offer.minAmount, { lang })} ${coin}` : '—'],
    [t('Valid until'), formatDateTime(offer.expiresAt * 1000, lang)],
  ];
  const v4Sale = buys && p2p.market.v4;
  const relayLabel = v4Sale && preview.qu > 0n ? t('Request relay for {fee} {coin}', { fee: formatExact(preview.qu, { lang }), coin }) : null;
  const relay = async () => {
    const ok = await p2p.run('takeFor4', offer, {
      extra: { amount, fee: preview.qu }, reason: relayLabel,
      done: t('Check My trades after the seller submits the request.'),
      describe: (e) => stepError(t, e, v, lang),
    });
    if (ok) onDone?.();
  };
  const go = async () => {
    const ok = await p2p.run('take', offer, {
      extra: amount,
      reason: buys ? t('Confirm buying {qu}', { qu }) : t('Confirm selling {qu}', { qu }),
      done: t('The trade is reserved. Continue in My trades.'),
      describe: (e) => stepError(t, e, v, lang),
    });
    if (ok) onDone?.();
  };
  return (
    <Sheet visible onClose={onClose} title={buys ? t('Buy {coin}', v) : t('Sell {coin}', v)}>
      <View style={{ marginTop: 6 }}>
        {facts.map(([k, val], i) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 38, alignItems: 'center', borderBottomWidth: i < facts.length - 1 ? 1 : 0, borderBottomColor: c.line }}>
            <T size={13.5} dim>{k}</T>
            <T kind="mono" weight={500} size={13} lines={1} style={{ flexShrink: 1 }}>{val}</T>
          </View>
        ))}
      </View>
      <Label style={{ marginTop: 14, marginBottom: 6 }}>{t('Amount of {coin}', v)}</Label>
      <Field
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        placeholder="0"
        mono
        right={<Button kind="ghost" title={t('All')} height={40} onPress={() => setText(amountInput(offer.remaining, { lang }))} />}
      />
      <T size={14} weight={500} style={{ marginTop: 10 }}>{amount > 0n ? (buys ? t('You pay {pay} and receive {get}', { pay: usdt, get: qu }) : t('You receive {get} for {give}', { get: usdt, give: qu })) : ' '}</T>
      {buys && preview.qu != null ? (
        <T size={12.5} dim style={{ marginTop: 6 }}>{t('Estimated fee reserve · {qu} {coin} + {bnb} BNB', {
          coin, qu: formatAmount(preview.qu, { lang, fixed: false, fraction: 8 }), bnb: formatAmount(preview.bnb, { lang, fixed: false, fraction: 8 }),
        })}</T>
      ) : null}
      {buys && (preview.history?.locked || preview.history?.expired) ? (
        <T size={12.5} color={preview.history.expired ? c.bad : c.dim} style={{ marginTop: 6 }}>
          {t('Recent sales after a reported payment lock · QU locked {locked} · expired without QU {expired}', preview.history)}
        </T>
      ) : null}
      <T size={12.5} dim style={{ marginTop: 6, lineHeight: 18 }}>
        {v4Sale
          ? t('On a sell offer, {coin} locks first. The buyer locks {symbol}, then the seller claims it and anyone can release {coin} to the buyer.', v)
          : buys
          ? t('The trade is reserved for 2 hours. Then you lock {symbol} on {network} from this account; have a little BNB there for the fee.', v)
          : t('The trade is reserved. The buyer locks {symbol}, then you lock the {coin}. Until then the {coin} stays in your wallet.', v)}
      </T>
      {relayLabel && amount > preview.qu ? (
        <View style={{ marginTop: 10, gap: 6 }}>
          <T size={12.5} dim>{t('You pay {pay} and receive {get}', { pay: usdt, get: `${formatExact(amount - preview.qu, { lang })} ${coin}` })}</T>
          <Button kind="secondary" title={relayLabel} busy={!!p2p.busy} onPress={relay} />
        </View>
      ) : null}
      <Button title={buys ? t('Buy {coin}', v) : t('Sell {coin}', v)} style={{ marginTop: 14 }} busy={!!p2p.busy} disabled={amount <= 0n} onPress={go} />
    </Sheet>
  );
}

/** A new offer: sell or buy, amount (with Max), price, how long it is valid and an optional smallest trade. */
export function OfferSheet({ visible, onClose, onDone, lastPrice }) {
  const t = useT();
  const w = useWallet();
  const p2p = useP2P();
  const { settings } = useSettings();
  const lang = settings.lang;
  const pair = p2p.market.pair;
  const coin = w.network.symbol;
  const v = { coin, symbol: pair.symbol, network: pair.network, decimals: pair.decimals };
  const [side, setSide] = useState('sell');
  const [amountText, setAmountText] = useState('');
  const [priceText, setPriceText] = useState('');
  const [minText, setMinText] = useState('');
  const [days, setDays] = useState(7);
  const [usdt, setUsdt] = useState(null);
  const sells = side === 'sell';
  useEffect(() => {
    if (!visible || sells || !w.account) return;
    let gone = false;
    const remote = p2p.remote;
    remote?.('eth_call', [{ to: pair.token, data: REMOTE.encodeFunctionData('balanceOf', [w.account.address]) }, 'latest'])
      .then((out) => { if (!gone) setUsdt(REMOTE.decodeFunctionResult('balanceOf', out)[0]); }, () => {});
    return () => { gone = true; };
  }, [visible, sells, w.account, p2p.remote, pair.token]);
  useEffect(() => { if (visible && !priceText && lastPrice) setPriceText(amountInput(lastPrice, { decimals: pair.decimals, lang })); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const amount = parseAmount(amountText) ?? 0n;
  const price = parseAmount(priceText, pair.decimals) ?? 0n;
  const min = parseAmount(minText) ?? 0n;
  const total = costOf(amount, price);
  const max = sells ? (w.data.balance !== null ? maxSell(w.data.balance) : null) : usdt !== null ? maxBuy(usdt, price) : null;
  const have = sells ? (w.data.balance !== null ? `${formatAmount(w.data.balance, { lang })} ${coin}` : null) : usdt !== null ? `${formatAmount(usdt, { decimals: pair.decimals, lang })} ${pair.symbol}` : null;
  const post = async () => {
    const ok = await p2p.run('post', { id: 'new', sells, amount, price, min, days }, {
      reason: t('Confirm the offer'),
      done: t('The offer is in the order book.'),
      describe: (e) => stepError(t, e, v, lang),
    });
    if (ok) {
      setAmountText('');
      setMinText('');
      onDone?.();
    }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t('New offer')}>
      <Tabs value={side} onChange={setSide} style={{ marginTop: 10 }} options={[{ value: 'sell', label: t('I sell {coin}', v) }, { value: 'buy', label: t('I buy {coin}', v) }]} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginBottom: 6 }}>
        <Label>{t('Amount of {coin}', v)}</Label>
        {have ? <T kind="mono" size={11.5} dim>{t('Balance: {amount}', { amount: have })}</T> : null}
      </View>
      <Field
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        placeholder="0"
        mono
        right={<Button kind="ghost" title={t('Max')} height={40} disabled={max === null} onPress={() => max !== null && setAmountText(amountInput(max, { lang }))} />}
      />
      <Label style={{ marginTop: 12, marginBottom: 6 }}>{t('Price of 1 {coin} in {symbol}', v)}</Label>
      <Field value={priceText} onChangeText={setPriceText} keyboardType="decimal-pad" placeholder="0" mono />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
        <Label>{t('Offer valid for')}</Label>
        <Segments value={days} onChange={setDays} options={OFFER_DAYS.map((d) => ({ value: d, label: d === 1 ? t('1 day') : t('{n} days', { n: d }) }))} />
      </View>
      <Label style={{ marginTop: 12, marginBottom: 6 }}>{t('Smallest trade in {coin} (optional)', v)}</Label>
      <Field value={minText} onChangeText={setMinText} keyboardType="decimal-pad" placeholder="0" mono />
      <T size={14} weight={500} style={{ marginTop: 10 }}>{amount > 0n && price > 0n ? t('Total {amount} {symbol}', { ...v, amount: formatAmount(total, { decimals: pair.decimals, lang }) }) : ' '}</T>
      <Note style={{ marginTop: 8 }}>
        {sells
          ? t('The {coin} goes into the exchange contract now and stays locked there until the offer expires; it cannot be cancelled earlier. A buyer’s trade is paid from it, and what nobody takes you take back after that.', v)
          : t('The {symbol} goes into a deposit on {network} now and stays locked until the offer expires; it cannot be cancelled earlier. Trades are paid from it, and you take back the rest after that. Have a little BNB there for the fees.', v)}
      </Note>
      <Button title={t('Post offer')} style={{ marginTop: 14 }} busy={!!p2p.busy} disabled={amount <= 0n || price <= 0n} onPress={post} />
    </Sheet>
  );
}

// Sending QU: recipient (typed, pasted or scanned), amount, fee tier, then a review sheet and Face ID / PIN.
import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { recentRecipients } from '../core/activity.js';
import { amountInput, formatAmount, formatExact, formatFee, localDecimal, parseAmount } from '../core/amounts.js';
import { feeEstimates, HIGH_FEE, TIERS, tierCost } from '../core/fees.js';
import { shortAddress } from '../core/format.js';
import { similarAddress } from '../core/safety.js';
import { checkRecipient, estimateGas, GAS_TRANSFER, maxSendable } from '../core/transfer.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { CoinText, Unit } from '../ui/Coin.js';
import { Button, Field, IconButton } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { Tile } from '../ui/Logo.js';
import { Screen } from '../ui/Screen.js';
import { Sheet } from '../ui/Sheet.js';
import { sendError, waitLabel } from '../ui/messages.js';
import { Label, T } from '../ui/Text.js';

export default function Send() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const params = useLocalSearchParams();
  const [to, setTo] = useState(typeof params.to === 'string' ? params.to : '');
  const [amountText, setAmountText] = useState(typeof params.amount === 'string' ? localDecimal(params.amount, lang) : '');
  const [tier, setTier] = useState('normal');
  const [fees, setFees] = useState(null);
  const [feeError, setFeeError] = useState(null);
  const [gas, setGas] = useState(GAS_TRANSFER);
  const [sent, setSent] = useState([]);
  const [review, setReview] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [checked, setChecked] = useState(false);
  const symbol = w.network.symbol;
  const from = w.account?.address;
  const balance = w.data.balance;

  // A code scanned from this screen fills the form in.
  useFocusEffect(useCallback(() => {
    const s = w.takeScan();
    if (s) {
      setTo(s.to);
      if (s.amount) setAmountText(localDecimal(s.amount, lang));
    }
  }, [w, lang]));

  useEffect(() => {
    w.sentList().then(setSent).catch(() => {});
  }, [w]);

  useEffect(() => {
    let gone = false;
    const load = () => feeEstimates(w.call).then((f) => { if (!gone) { setFees(f); setFeeError(null); } }, (e) => { if (!gone) setFeeError(sendError(t, e)); });
    load();
    const id = setInterval(load, 30_000);
    return () => { gone = true; clearInterval(id); };
  }, [w.call, t]);

  let toAddress = null;
  let toProblem = null;
  if (to.trim()) {
    try {
      toAddress = checkRecipient(to);
    } catch (e) {
      toProblem = e.reason;
    }
  }

  const value = parseAmount(amountText);
  const cost = fees ? tierCost(fees, tier, gas) : null;

  // Gas for this recipient: 21,000 for a person, more for a contract.
  const gasFor = useRef('');
  useEffect(() => {
    if (!toAddress || !from) return undefined;
    const key = `${toAddress}`;
    if (gasFor.current === key) return undefined;
    const id = setTimeout(() => {
      estimateGas(w.call, from, toAddress, value ?? 0n).then((g) => { gasFor.current = key; setGas(g); }, () => {});
    }, 350);
    return () => clearTimeout(id);
  }, [toAddress, from, w.call, value]);

  const recent = useMemo(() => (from ? recentRecipients(w.data.feed?.items ?? [], sent, from) : []), [w.data.feed, sent, from]);
  const known = toAddress && (recent.includes(toAddress) || (w.data.feed?.items ?? []).some((r) => r.out && r.to === toAddress) || sent.some((a) => a.to?.toLowerCase() === toAddress.toLowerCase()));
  const self = toAddress && from && toAddress.toLowerCase() === from.toLowerCase();
  // Every address paid before. A new one with the same start and end is most likely planted in the history by a scammer.
  const paid = useMemo(() => (from ? recentRecipients(w.data.feed?.items ?? [], sent, from, 500) : []), [w.data.feed, sent, from]);
  const similar = toAddress && !known && !self ? similarAddress(toAddress, paid) : null;
  useEffect(() => setChecked(false), [toAddress]);

  const total = value !== null && cost ? value + cost.max : null;
  const short = total !== null && balance !== null && total > balance;
  const amountProblem = amountText.trim() && value === null ? t('Enter an amount like 12.5') : short ? t('Not enough {symbol}. You can send up to {max}.', { symbol, max: formatAmount(maxSendable(balance, fees, tier, gas), { lang }) }) : null;
  const ready = !!toAddress && value !== null && value > 0n && !!cost && balance !== null && !short;

  const setMax = () => {
    if (balance === null || !fees) return;
    setAmountText(amountInput(maxSendable(balance, fees, tier, gas), { lang }));
  };

  const paste = async () => {
    const clip = (await Clipboard.getStringAsync().catch(() => '')).trim();
    if (clip) setTo(clip);
  };

  // The sheet closes before Face ID or the PIN: on iOS a second window cannot open over the sheet.
  const confirm = async () => {
    setError(null);
    setReview(false);
    await new Promise((r) => setTimeout(r, 350));
    const ok = await w.authenticate(t('Confirm the payment of {amount} {symbol}', { amount: formatExact(value, { lang }), symbol }));
    if (!ok) {
      setReview(true);
      return;
    }
    setSending(true);
    try {
      const hash = await w.send({ to: toAddress, value, gas, fees, tier });
      router.replace(`/tx/${hash}`);
    } catch (e) {
      setError(sendError(t, e));
      setReview(true);
    } finally {
      setSending(false);
    }
  };

  const overlay = sending ? (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ paddingVertical: 22, paddingHorizontal: 28, borderRadius: 20, backgroundColor: c.panel, alignItems: 'center', gap: 12 }}>
        <ActivityIndicator color={c.accent} />
        <T size={15} weight={500}>{t('Sending…')}</T>
      </View>
    </View>
  ) : null;

  const bioLabel = settings.biometrics && w.bioKind === 'face' ? t('Confirm with Face ID') : settings.biometrics && w.bioKind ? t('Confirm with fingerprint') : t('Confirm with PIN');
  const tierName = { slow: t('Slow'), normal: t('Normal'), fast: t('Fast') };

  return (
    <Screen title={t('Send')} overlay={overlay} footer={<Button title={t('Review')} disabled={!ready} onPress={() => { setError(null); setReview(true); }} />}>
      <View style={{ paddingHorizontal: 20, paddingTop: 6, gap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: c.panel }}>
          <Tile size={36} />
          <View style={{ flex: 1 }}>
            <Unit symbol={symbol} size={15} kind="sans" />
            <T size={12} dim>{w.network.name}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T kind="mono" weight={600} size={13.5}>{balance !== null ? formatAmount(balance, { lang }) : '—'}</T>
            <T size={11.5} dim>{t('available')}</T>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Label>{t('To')}</Label>
          <Field
            value={to}
            onChangeText={setTo}
            mono
            placeholder="0x…"
            accessibilityLabel={t('Recipient address')}
            right={(
              <>
                <IconButton name="paste" label={t('Paste')} color={c.dim} size={40} iconSize={19} onPress={paste} />
                <IconButton name="scan" label={t('Scan QR code')} color={c.dim} size={40} iconSize={19} onPress={() => router.push('/scan?back=1')} />
              </>
            )}
          />
          {toProblem ? (
            <T size={12} color={c.bad}>{toProblem === 'checksum' ? t('Check the address: one character looks wrong.') : toProblem === 'zero' ? t('Coins sent to the zero address are lost for good.') : t('This is not a Quinvium address. It starts with 0x and has 40 more characters.')}</T>
          ) : similar ? (
            <Hint icon="warning" color={c.bad}>{t('Careful: this address only looks like one you paid before.')}</Hint>
          ) : self ? (
            <Hint icon="info" color={c.warn}>{t('This is your own address.')}</Hint>
          ) : known ? (
            <Hint icon="check" color={c.ok}>{t('You sent to this address before')}</Hint>
          ) : toAddress ? (
            <Hint icon="info" color={c.dim}>{t('First payment to this address. Compare it with the recipient.')}</Hint>
          ) : null}
          {recent.length ? (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
              {recent.map((a) => (
                <Pressable key={a} onPress={() => setTo(a)} accessibilityRole="button" accessibilityLabel={a} style={{ height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.card2, justifyContent: 'center' }}>
                  <T kind="mono" weight={500} size={12}>{shortAddress(a)}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Label>{t('Amount')}</Label>
            {balance !== null ? <CoinText amount={t('Available {amount}', { amount: formatAmount(balance, { lang }) })} symbol={symbol} size={12} kind="sans" weight={400} color={c.dim} /> : null}
          </View>
          <Field
            big
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="decimal-pad"
            placeholder="0"
            accessibilityLabel={t('Amount')}
            right={(
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 4 }}>
                <Unit symbol={symbol} size={14} color={c.accent} />
                <Pressable onPress={setMax} accessibilityRole="button" accessibilityLabel={t('Send the most')} style={{ height: 36, paddingHorizontal: 12, borderRadius: 9, backgroundColor: c.card2, justifyContent: 'center' }}>
                  <T kind="mono" weight={600} size={12} style={{ letterSpacing: 0.5 }}>{t('MAX')}</T>
                </Pressable>
              </View>
            )}
          />
          {amountProblem ? <T size={12} color={c.bad}>{amountProblem}</T> : null}
        </View>

        <View style={{ gap: 8 }}>
          <Label>{t('Network fee')}</Label>
          {fees ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {TIERS.map((id) => {
                const on = tier === id;
                const tc = tierCost(fees, id, gas);
                return (
                  <Pressable
                    key={id}
                    onPress={() => setTier(id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={{ flex: 1, minHeight: 76, padding: 12, gap: 3, borderRadius: 14, backgroundColor: on ? c.soft : c.panel, borderWidth: on ? 1.5 : 0, borderColor: c.accent }}
                  >
                    <T weight={600} size={14}>{tierName[id]}</T>
                    <CoinText amount={formatFee(tc.max, { lang })} symbol={symbol} size={11.5} weight={400} color={c.dim} />
                    <T kind="mono" size={11.5} dim>{waitLabel(t, fees.tiers[id])}</T>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <T size={13} dim>{feeError ?? t('Asking the network for the fee…')}</T>
          )}
          {fees?.congested ? <T size={12} color={c.warn}>{t('The network is busy right now, so fees are higher than usual.')}</T> : null}
        </View>
      </View>

      <Sheet visible={review} onClose={() => setReview(false)} title={t('Review')}>
        {ready ? (
          <View>
            <View style={{ paddingTop: 10, paddingBottom: 18, gap: 2 }}>
              <Label>{t('You send')}</Label>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                <T kind="display" weight={600} size={42} style={{ letterSpacing: -1.6 }} adjustsFontSizeToFit numberOfLines={1}>{formatExact(value ?? 0n, { lang })}</T>
                <Unit symbol={symbol} size={19} color={c.accent} kind="display" />
              </View>
              <T kind="mono" size={13} dim>{t('to {address}', { address: shortAddress(toAddress) })}</T>
            </View>
            <SummaryRow label={t('To')}><T kind="mono" weight={500} size={12.5} style={{ textAlign: 'right', lineHeight: 18 }} selectable>{toAddress}</T></SummaryRow>
            <SummaryRow label={t('Network')}><T size={13.5} weight={500}>{`${w.network.name} · Chain ID ${w.network.chainId}`}</T></SummaryRow>
            <SummaryRow label={t('Network fee')}><CoinText amount={`≤ ${formatFee(cost?.max ?? 0n, { lang })}`} symbol={symbol} size={12.5} weight={500} /><T kind="mono" size={12.5} weight={500}>{` · ${tierName[tier]}`}</T></SummaryRow>
            <SummaryRow label={t('Total')} bold><CoinText amount={formatExact((value ?? 0n) + (cost?.max ?? 0n), { lang })} symbol={symbol} size={13.5} weight={600} /></SummaryRow>
            {cost && cost.max > HIGH_FEE ? <T size={12.5} color={c.bad} style={{ marginTop: 12 }}>{t('The fee is unusually high. If you did not expect it, cancel and check the network.')}</T> : null}
            <T size={12.5} dim style={{ marginTop: 14, marginBottom: 18, lineHeight: 19 }}>{t('Check the address. Nobody can reverse a sent transaction, not even the network.')}</T>
            {similar ? (
              <View style={{ gap: 8, padding: 14, borderRadius: 14, backgroundColor: c.panel, marginBottom: 16 }}>
                <T size={13.5} weight={600} color={c.bad}>{t('Careful: this address only looks like one you paid before.')}</T>
                <T size={12.5} style={{ lineHeight: 18 }}>{t('Scammers create addresses with the same beginning and end. Compare every character with the recipient.')}</T>
                <T size={12} dim>{t('You paid before:')}</T>
                <T kind="mono" size={12.5} selectable>{similar}</T>
                <Pressable onPress={() => setChecked((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: checked ? c.accent : c.card2, alignItems: 'center', justifyContent: 'center' }}>
                    {checked ? <Icon name="check" size={14} color={c.panel} strokeWidth={3} /> : null}
                  </View>
                  <T size={13} weight={500} style={{ flex: 1 }}>{t('I checked the whole address with the recipient')}</T>
                </Pressable>
              </View>
            ) : null}
            {error ? <T size={13} color={c.bad} style={{ marginBottom: 12 }}>{error}</T> : null}
            <Button title={bioLabel} disabled={!!similar && !checked} icon={settings.biometrics && w.bioKind ? (w.bioKind === 'face' ? 'face' : 'fingerprint') : 'lock'} onPress={confirm} />
            <Button kind="ghost" title={t('Cancel')} height={44} style={{ marginTop: 6 }} onPress={() => setReview(false)} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function Hint({ icon, color, children }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name={icon} size={14} color={color} strokeWidth={2.4} />
      <T size={12} color={color}>{children}</T>
    </View>
  );
}

function SummaryRow({ label, children, bold }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <T size={13.5} weight={bold ? 600 : 400} color={bold ? c.text : c.dim}>{label}</T>
      <View style={{ flexShrink: 1, maxWidth: 230, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' }}>{children}</View>
    </View>
  );
}

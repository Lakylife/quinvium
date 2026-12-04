// One asset of the account: the coin (QU) or a token (/asset?token=0x…). The balance, what to do with it, and only its
// own movements, ten at a time. The coin also shows what the node's index knows: received, sent, fees and mining.
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { formatAmount } from '../core/amounts.js';
import { addressSummary, tokenInfo } from '../core/chain.js';
import { groupNumber, shortAddress } from '../core/format.js';
import { explorerAddress, explorerToken } from '../core/networks.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { ActivityList, useEndReached } from '../ui/ActivityList.js';
import { Unit } from '../ui/Coin.js';
import { Button, Group, IconButton, Note, Row } from '../ui/Controls.js';
import { Tile } from '../ui/Logo.js';
import { Screen } from '../ui/Screen.js';
import { Hex } from '../ui/Shapes.js';
import { T } from '../ui/Text.js';

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export default function Asset() {
  const { token } = useLocalSearchParams();
  return typeof token === 'string' && ADDRESS.test(token) ? <TokenAsset token={token} /> : <CoinAsset />;
}

/** The big balance under the asset's mark: the Quinvium tile for the coin, a hexagon with a letter for a token. */
function Hero({ icon, mark, hexColor, amount, symbol, sub }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingTop: 10, paddingHorizontal: 20 }}>
      {icon ?? <Hex size={64} height={60} color={hexColor}><T kind="display" weight={600} size={24}>{mark}</T></Hex>}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <T kind="display" weight={600} size={38} style={{ letterSpacing: -1.5 }} adjustsFontSizeToFit numberOfLines={1}>{amount}</T>
        {symbol ? <Unit symbol={symbol} size={18} color={c.accent} kind="display" /> : null}
      </View>
      {sub ? <T size={13.5} dim center>{sub}</T> : null}
    </View>
  );
}

function Heading({ children }) {
  return <T kind="display" weight={600} size={17} accessibilityRole="header" style={{ marginTop: 24, marginHorizontal: 24 }}>{children}</T>;
}

// Rows that move the coin: payments, payouts, mining, and calls that moved no token (their fee is paid in the coin).
const coinRows = (r) => r.legs.some((l) => !l.token) || !r.legs.some((l) => l.token);

function CoinAsset() {
  const w = useWallet();
  const t = useT();
  const { settings } = useSettings();
  const lang = settings.lang;
  const symbol = w.network.symbol;
  const address = w.account?.address;
  const [summary, setSummary] = useState(undefined);
  const list = useRef(null);
  const onScroll = useEndReached(() => list.current?.more());

  useEffect(() => {
    let gone = false;
    if (address) addressSummary(w.call, address).then((s) => { if (!gone) setSummary(s); }, () => { if (!gone) setSummary((old) => old ?? null); });
    return () => { gone = true; };
  }, [address, w.call, w.data.at]);
  useEffect(() => setSummary(undefined), [address, w.network.chainId]);

  const coin = (v) => `${formatAmount(v, { lang })} ${symbol}`;
  const balance = w.data.balance;
  const s = summary;
  return (
    <Screen
      title={symbol}
      onScroll={onScroll}
      footer={address ? <Button kind="secondary" title={t('View in Quinvium Explorer')} icon="external" onPress={() => Linking.openURL(explorerAddress(w.network, address))} /> : null}
    >
      <Hero icon={<Tile size={64} />} amount={balance !== null ? formatAmount(balance, { lang }) : '—'} symbol={symbol} sub={`${w.network.name} · ${w.network.label}`} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, marginHorizontal: 20 }}>
        <Button icon="send" title={t('Send')} height={52} style={{ flex: 1 }} onPress={() => router.push('/send')} />
        <Button kind="secondary" icon="receive" title={t('Receive')} height={52} style={{ flex: 1 }} onPress={() => router.push('/receive')} />
      </View>
      {s ? (
        <Group label={t('Summary')} style={{ marginTop: 8 }}>
          <Row title={t('Received')} value={coin(s.received.value)} />
          <Row title={t('Sent')} value={coin(s.sent.value)} />
          <Row title={t('Network fees paid')} value={coin(s.sent.fees)} last={!s.mined.blocks && !s.payouts.count} />
          {s.mined.blocks ? <Row title={t('Mined blocks')} value={groupNumber(s.mined.blocks, lang)} /> : null}
          {s.mined.blocks ? <Row title={t('Mining income')} value={coin(s.mined.income)} last={!s.payouts.count} /> : null}
          {s.payouts.count ? <Row title={t('Pool payouts')} value={s.payouts.sum !== null ? coin(s.payouts.sum) : groupNumber(s.payouts.count, lang)} last /> : null}
        </Group>
      ) : null}
      {s ? <T size={12} dim style={{ marginTop: 8, marginHorizontal: 24, lineHeight: 17 }}>{t('Totals from the node\'s index, rounded.')}</T> : null}
      <Heading>{t('Activity')}</Heading>
      <View style={{ paddingHorizontal: 20 }}>
        <ActivityList ref={list} filter={coinRows} empty={t('No {symbol} payments yet.', { symbol })} />
      </View>
    </Screen>
  );
}

function TokenAsset({ token }) {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const address = w.account?.address;
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState(false);
  const list = useRef(null);
  const onScroll = useEndReached(() => list.current?.more());
  const filter = useCallback((r) => r.legs.some((l) => l.token?.toLowerCase() === token.toLowerCase()), [token]);

  useEffect(() => {
    let gone = false;
    tokenInfo(w.call, token, address).then((i) => { if (!gone) { setInfo(i); setFailed(false); } }, () => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [token, address, w.call, w.data.at]);

  const copy = async () => {
    await Clipboard.setStringAsync(token);
    w.toast(t('Contract address copied'));
  };

  const symbol = info?.symbol ?? null;
  const decimals = info?.decimals ?? 18;
  const amount = info?.balance !== null && info?.balance !== undefined ? formatAmount(info.balance, { decimals, fraction: Math.min(4, decimals), lang }) : '—';
  return (
    <Screen
      title={symbol ?? t('Token')}
      onScroll={onScroll}
      footer={<Button kind="secondary" title={t('View in Quinvium Explorer')} icon="external" onPress={() => Linking.openURL(explorerToken(w.network, token))} />}
    >
      <Hero mark={(symbol ?? '?').slice(0, 1)} hexColor={c.panel} amount={amount} symbol={symbol} sub={info?.name && info.name !== symbol ? info.name : null} />
      {failed ? <T size={13} color={c.bad} center style={{ marginTop: 8, marginHorizontal: 20 }}>{t('No Quinvium node answers right now. The wallet keeps trying.')}</T> : null}
      <View style={{ marginTop: 18, marginHorizontal: 20 }}>
        <Button kind="secondary" icon="receive" title={t('Receive')} height={52} onPress={() => router.push('/receive')} />
      </View>
      <Group label={t('Token')} style={{ marginTop: 8 }}>
        <Row title={t('Contract')}>
          <T kind="mono" weight={500} size={13}>{shortAddress(token)}</T>
          <IconButton name="copy" label={t('Copy contract address')} color={c.dim} size={32} iconSize={17} onPress={copy} style={{ marginRight: -6 }} />
        </Row>
        <Row title={t('Decimals')} value={info?.decimals !== null && info?.decimals !== undefined ? String(info.decimals) : '—'} />
        <Row title={t('Network')} value={`${w.network.name} · ${w.network.label}`} last />
      </Group>
      <Note icon="shield" style={{ marginTop: 14, marginHorizontal: 20 }}>
        {t('Anyone can create a token with any name. Check the contract address before you trust a token.')}
      </Note>
      <Heading>{t('Activity')}</Heading>
      <View style={{ paddingHorizontal: 20 }}>
        <ActivityList ref={list} filter={filter} empty={t('No movements of this token yet.')} />
      </View>
    </Screen>
  );
}

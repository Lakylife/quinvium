// Home: the account, the balance with Send / Receive / Scan, the latest blocks, and activity or assets.
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { amountParts, formatAmount } from '../core/amounts.js';
import { tokenBalances } from '../core/chain.js';
import { dayKey, formatDate, groupNumber, shortAddress } from '../core/format.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { accountName, useWallet } from '../state/wallet.js';
import { brand, font } from '../theme/index.js';
import { CoinText, Unit } from '../ui/Coin.js';
import { IconButton } from '../ui/Controls.js';
import { describeRow } from '../ui/describe.js';
import { Icon } from '../ui/Icon.js';
import { useStatusBar } from '../ui/Screen.js';
import { Avatar, BlockShape, Dot, Hex } from '../ui/Shapes.js';
import { Label, T } from '../ui/Text.js';

function Action({ icon, label, onPress, primary }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 8, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? brand.honey : brand.pane2 }}>
        <Icon name={icon} size={22} color={primary ? brand.ink : brand.paneText} />
      </View>
      <T size={12.5} color={brand.paneText}>{label}</T>
    </Pressable>
  );
}

function BalancePane() {
  const w = useWallet();
  const t = useT();
  const { settings } = useSettings();
  const { balance, online } = w.data;
  const p = balance !== null ? amountParts(balance, { fraction: 4, lang: settings.lang }) : null;
  const dot = online === false ? brand.pending : brand.green;
  return (
    <View style={{ marginHorizontal: 12, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 22, borderRadius: 24, backgroundColor: brand.pane }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Label color={brand.paneDim}>{t('Balance')}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot color={dot} />
          <Label color={brand.paneDim}>{online === false ? t('Offline') : w.network.label}</Label>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 8, flexWrap: 'wrap' }} accessible accessibilityLabel={p ? `${formatAmount(balance, { lang: settings.lang })} ${w.network.symbol}` : t('Loading')}>
        {p ? (
          <T kind="display" weight={600} size={44} color={brand.paneText} style={{ letterSpacing: -1.7 }} adjustsFontSizeToFit numberOfLines={1}>
            {p.whole}<T kind="display" weight={600} size={44} color={brand.paneDim}>{p.fraction}</T>
          </T>
        ) : <T kind="display" weight={600} size={44} color={brand.pane3}>—</T>}
        <View style={{ marginLeft: 8 }}><Unit symbol={w.network.symbol} size={19} color={brand.honey} kind="display" /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 22 }}>
        <Action primary icon="send" label={t('Send')} onPress={() => router.push('/send')} />
        <Action icon="receive" label={t('Receive')} onPress={() => router.push('/receive')} />
        <Action icon="scan" label={t('Scan')} onPress={() => router.push('/scan')} />
      </View>
    </View>
  );
}

function Blocks() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const { width } = useWindowDimensions();
  const blocks = w.data.blocks ?? [];
  const blockWidth = (Math.min(width, 520) - 40 - 4 * 6) / 5;
  const s = w.nodeStatus;
  const used = s?.used;
  const synced = !!used && w.data.online !== false;
  const statusText = synced ? t('Synced · {n} nodes', { n: Math.max(1, s.found) }) : s?.checkedAt ? t('No node answers') : t('Looking for nodes…');
  return (
    <View style={{ paddingTop: 16, paddingHorizontal: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Label>{t('Latest blocks')}</Label>
        <Pressable onPress={() => router.push('/nodes')} accessibilityRole="button" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 }}>
          <Dot color={synced ? c.ok : s?.checkedAt ? c.bad : brand.pending} />
          <T size={12} dim>{statusText}</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        {Array.from({ length: 5 }, (_, i) => {
          const b = blocks[i];
          const fresh = i === 0 && !!b;
          return (
            <View key={b?.number ?? `empty${i}`} style={{ width: blockWidth, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <BlockShape width={blockWidth} color={fresh ? brand.honey : c.panel} />
              {b ? (
                <>
                  <T kind="mono" weight={600} size={10.5} color={fresh ? brand.ink : c.dim} lines={1}>{groupNumber(b.number, settings.lang)}</T>
                  <T kind="mono" weight={500} size={9.5} color={fresh ? brand.ink : c.dim}>{t('{n} tx', { n: b.txs })}</T>
                </>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function ActivityRow({ row }) {
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const d = describeRow(row, t, settings.lang);
  const color = d.kind === 'in' ? c.accent : d.kind === 'out' ? c.text : c.dim;
  const icon = d.kind === 'in' ? 'receive' : d.kind === 'out' ? 'send' : d.kind === 'pending' ? 'clock' : 'close';
  return (
    <Pressable
      onPress={() => router.push(`/tx/${encodeURIComponent(row.id)}`)}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}
    >
      <Hex size={38} color={c.panel}><Icon name={icon} size={18} color={color} /></Hex>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T weight={600} size={14.5} lines={1}>{d.title}</T>
        <T kind="mono" size={11.5} dim lines={1}>{d.sub}</T>
      </View>
      {d.amount ? <CoinText amount={d.amount} symbol={d.symbol} color={color} /> : null}
    </Pressable>
  );
}

function Activity() {
  const w = useWallet();
  const t = useT();
  const { settings } = useSettings();
  const feed = w.data.feed;
  if (!feed) {
    return <T size={13.5} dim style={{ paddingTop: 18 }}>{w.data.online === false ? t('No Quinvium node answers right now. The wallet keeps trying.') : t('Loading activity…')}</T>;
  }
  if (!feed.items.length) {
    return <T size={13.5} dim style={{ paddingTop: 18, lineHeight: 20 }}>{t('No activity yet. Payments to this account show up here.')}</T>;
  }
  const groups = [];
  for (const r of feed.items) {
    const key = dayKey(r.time);
    let g = groups.at(-1);
    if (!g || g.key !== key) groups.push((g = { key, rows: [] }));
    g.rows.push(r);
  }
  const label = (key) => (key === 'today' ? t('Today') : key === 'yesterday' ? t('Yesterday') : formatDate(Number(key.slice(2)), settings.lang));
  return (
    <View>
      {groups.map((g) => (
        <View key={g.key}>
          <Label style={{ paddingTop: 14, paddingBottom: 2 }}>{label(g.key)}</Label>
          {g.rows.map((r) => <ActivityRow key={r.id} row={r} />)}
        </View>
      ))}
      {!feed.indexed ? <T size={12.5} dim style={{ paddingTop: 14, lineHeight: 18 }}>{t('This node keeps no index of addresses, so only payments sent from this phone are listed.')}</T> : null}
    </View>
  );
}

function Assets() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const [tokens, setTokens] = useState(null);
  const address = w.account?.address;
  useEffect(() => {
    let gone = false;
    setTokens(null);
    if (address) tokenBalances(w.call, address).then((r) => { if (!gone) setTokens(r); }, () => { if (!gone) setTokens([]); });
    return () => { gone = true; };
  }, [address, w.call, w.data.at]);
  const row = (key, icon, title, sub, amount, onPress) => (
    <Pressable key={key} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line }}>
      {icon}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T weight={600} size={14.5}>{title}</T>
        <T kind="mono" size={11.5} dim lines={1}>{sub}</T>
      </View>
      {amount}
    </Pressable>
  );
  return (
    <View style={{ paddingTop: 6 }}>
      {row('coin', <Hex size={38} color={brand.pane}><T kind="display" weight={600} size={15} color={brand.honey}>Q</T></Hex>, w.network.symbol, w.network.name,
        <T kind="mono" weight={600} size={13.5}>{w.data.balance !== null ? formatAmount(w.data.balance, { lang: settings.lang }) : '—'}</T>)}
      {(tokens ?? []).map((tk) => row(tk.token, <Hex size={38} color={c.panel}><T kind="display" weight={600} size={14}>{tk.symbol.slice(0, 1)}</T></Hex>, tk.symbol,
        t('Token · {address}', { address: shortAddress(tk.token) }),
        <T kind="mono" weight={600} size={13.5}>{formatAmount(tk.balance, { decimals: tk.decimals, fraction: Math.min(4, tk.decimals), lang: settings.lang })}</T>,
        () => Linking.openURL(`${w.network.explorer}/token/${tk.token}`)))}
      {tokens === null ? <T size={12.5} dim style={{ paddingTop: 12 }}>{t('Looking for tokens…')}</T> : null}
      <T size={12.5} dim style={{ paddingTop: 14, lineHeight: 18 }}>{t('Anyone can create a token with any name. Check the contract address before you trust a token.')}</T>
    </View>
  );
}

export default function Home() {
  const w = useWallet();
  const t = useT();
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  useStatusBar(dark ? 'light' : 'dark');
  const [tab, setTab] = useState('activity');
  const [pulling, setPulling] = useState(false);
  const acc = w.account;
  const onRefresh = useCallback(async () => {
    setPulling(true);
    try {
      await w.refresh();
    } finally {
      setPulling(false);
    }
  }, [w]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, paddingBottom: 12, paddingLeft: 20, paddingRight: 16 }}>
        <Pressable onPress={() => router.push('/accounts')} accessibilityRole="button" accessibilityLabel={t('Accounts')} style={{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar address={acc?.address} size={34} />
          <View style={{ minWidth: 0, flexShrink: 1 }}>
            <T weight={600} size={15} lines={1}>{accountName(t, acc)}</T>
            <T kind="mono" size={11.5} dim>{shortAddress(acc?.address)}</T>
          </View>
          <Icon name="chevronDown" size={16} color={c.dim} />
        </Pressable>
        <IconButton name="scan" label={t('Scan QR code')} bg={c.panel} onPress={() => router.push('/scan')} />
        <IconButton name="settings" label={t('Settings')} bg={c.panel} onPress={() => router.push('/settings')} />
      </View>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={c.dim} />}
      >
        <BalancePane />
        <Blocks />
        <View style={{ flexDirection: 'row', gap: 24, marginTop: 18, marginHorizontal: 20, borderBottomWidth: 1, borderBottomColor: c.line }}>
          {[['activity', t('Activity')], ['assets', t('Assets')]].map(([key, label]) => (
            <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={{ paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: tab === key ? brand.honey : 'transparent', marginBottom: -1 }}>
              <T weight={600} size={15} color={tab === key ? c.text : c.dim} style={{ fontFamily: font('sans', 600) }}>{label}</T>
            </Pressable>
          ))}
        </View>
        <View style={{ paddingHorizontal: 20 }}>{tab === 'activity' ? <Activity /> : <Assets />}</View>
      </ScrollView>
    </View>
  );
}

// One block: when it was found and by whom, what the miner got, how full it was, and its transactions.
// The arrows go to the block before and after it; a transaction opens its own detail.
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { poolName } from '../../core/activity.js';
import { formatAmount } from '../../core/amounts.js';
import { blockDetail, blockTxs } from '../../core/chain.js';
import { formatDateTime, formatPercent, groupNumber, shortAddress, shortHash } from '../../core/format.js';
import { explorerBlock } from '../../core/networks.js';
import { useSettings, useT, useTheme } from '../../state/settings.js';
import { accountName, useWallet } from '../../state/wallet.js';
import { brand } from '../../theme/index.js';
import { CoinText, Unit } from '../../ui/Coin.js';
import { Button, IconButton } from '../../ui/Controls.js';
import { Icon } from '../../ui/Icon.js';
import { Screen } from '../../ui/Screen.js';
import { Dot, Hex } from '../../ui/Shapes.js';
import { Label, T } from '../../ui/Text.js';

const PAGE = 25;   // transactions read at a time

export default function Block() {
  const { n: raw } = useLocalSearchParams();
  const n = Number.parseInt(String(raw ?? ''), 10);
  const valid = Number.isSafeInteger(n) && n >= 0;
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const symbol = w.network.symbol;
  const [block, setBlock] = useState(undefined);   // undefined while loading, null when there is no such block
  const [miner, setMiner] = useState(null);
  const [txs, setTxs] = useState(null);            // { total, items }
  const [more, setMore] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const head = w.data.blocks?.[0]?.number ?? null;

  const own = useCallback((a) => w.accounts.find((x) => x.address.toLowerCase() === String(a ?? '').toLowerCase()) ?? null, [w.accounts]);

  useEffect(() => {
    let gone = false;
    setBlock(undefined);
    setMiner(null);
    setTxs(null);
    setError(false);
    if (!valid) {
      setBlock(null);
      return undefined;
    }
    (async () => {
      try {
        const b = await blockDetail(w.call, n);
        if (gone) return;
        setBlock(b);
        if (!b) return;
        const [name, list] = await Promise.all([
          poolName(w.call, w.network.chainId, b.miner).catch(() => null),
          b.txCount ? blockTxs(w.call, n, { limit: PAGE, offset: 0 }) : { total: 0, items: [] },
        ]);
        if (gone) return;
        setMiner(name);
        setTxs(list);
      } catch {
        if (!gone) setError(true);
      }
    })();
    return () => { gone = true; };
  }, [n, valid, w.call, w.network.chainId, attempt]);

  const loadMore = async () => {
    if (more || !txs) return;
    setMore(true);
    try {
      const next = await blockTxs(w.call, n, { limit: PAGE, offset: txs.items.length });
      setTxs((cur) => (cur ? { total: next.total, items: [...cur.items, ...next.items.filter((x) => !cur.items.some((y) => y.hash === x.hash))] } : next));
    } catch {
      w.toast(t('No Quinvium node answers right now. The wallet keeps trying.'));
    } finally {
      setMore(false);
    }
  };

  const go = (to) => router.setParams({ n: String(to) });
  const copy = async (text, done) => {
    await Clipboard.setStringAsync(text);
    w.toast(done);
  };

  const title = valid ? t('Block #{n}', { n: groupNumber(n, lang) }) : t('Block');
  const footer = valid ? <Button kind="secondary" title={t('View in Quinvium Explorer')} icon="external" onPress={() => Linking.openURL(explorerBlock(w.network, n))} /> : null;

  if (block === undefined || block === null || error) {
    return (
      <Screen title={title} footer={footer}>
        <View style={{ alignItems: 'center', gap: 14, paddingTop: 48, paddingHorizontal: 32 }}>
          {block === undefined && !error ? <ActivityIndicator color={c.dim} /> : null}
          <T size={14} dim center style={{ lineHeight: 21 }}>
            {error ? t('No Quinvium node answers right now. The wallet keeps trying.') : block === null ? t('This block does not exist yet.') : t('Loading the block…')}
          </T>
          {error ? <Button kind="secondary" title={t('Try again')} icon="refresh" height={46} onPress={() => setAttempt((a) => a + 1)} /> : null}
        </View>
      </Screen>
    );
  }

  const confirmations = head !== null ? Math.max(1, head - block.number + 1) : null;
  const income = block.reward !== null ? block.reward + block.fees : null;
  const mine = own(block.miner);
  const minerText = mine ? accountName(t, mine) : miner ?? shortAddress(block.miner);
  const newer = head !== null && n < head;

  return (
    <Screen title={title} footer={footer}>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 14, paddingHorizontal: 20, paddingBottom: 6 }}>
        <Hex size={64} height={60} color={brand.honey}><Icon name="block" size={26} color={brand.ink} /></Hex>
        {income !== null ? (
          <>
            <Label style={{ marginTop: 4 }}>{t('Miner income')}</Label>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <T kind="display" weight={600} size={34} style={{ letterSpacing: -1.2 }} adjustsFontSizeToFit numberOfLines={1}>{formatAmount(income, { lang })}</T>
              <Unit symbol={symbol} size={17} color={c.accent} kind="display" />
            </View>
          </>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Dot color={c.ok} size={8} />
          <T size={13.5} dim>{confirmations ? t('Confirmed · {n} confirmations', { n: groupNumber(confirmations, lang) }) : t('Confirmed')}</T>
        </View>
        <T kind="mono" size={12} dim>{formatDateTime(block.time, lang)}</T>
      </View>

      <View style={{ marginTop: 18, marginHorizontal: 20, paddingVertical: 2, paddingHorizontal: 18, borderRadius: 20, backgroundColor: c.panel }}>
        <Line label={t('Transactions')} value={groupNumber(block.txCount, lang)} />
        <Line label={t('Miner')} value={minerText} copy={() => copy(block.miner, t('Address copied'))} copyLabel={t('Copy address')} />
        {block.reward !== null ? <Line label={t('Block reward')} value={<CoinText amount={formatAmount(block.reward, { lang })} symbol={symbol} weight={500} size={13} />} /> : null}
        {block.fees !== null ? <Line label={t('Fees')} value={<CoinText amount={formatAmount(block.fees, { lang })} symbol={symbol} weight={500} size={13} />} /> : null}
        <Line label={t('Space used')} value={block.gasLimit > 0n ? formatPercent(Number(block.gasUsed) / Number(block.gasLimit), lang) : '—'} />
        <Line label={t('Difficulty')} value={groupNumber(block.difficulty.toString(), lang)} />
        <Line label={t('Hash')} value={shortHash(block.hash)} copy={() => copy(block.hash, t('Block hash copied'))} copyLabel={t('Copy block hash')} last />
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, marginHorizontal: 20 }}>
        <Step icon="back" label={t('Previous block')} disabled={n <= 0} onPress={() => go(n - 1)} />
        <Step icon="chevronRight" label={t('Next block')} disabled={!newer} onPress={() => go(n + 1)} right />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 22, marginHorizontal: 24 }}>
        <T kind="display" weight={600} size={17} accessibilityRole="header">{t('Transactions')}</T>
        {txs ? <T kind="mono" size={12} dim>{groupNumber(txs.total, lang)}</T> : null}
      </View>
      <View style={{ marginHorizontal: 20 }}>
        {!txs ? <ActivityIndicator color={c.dim} style={{ marginTop: 18 }} /> : null}
        {txs && !txs.items.length ? <T size={13.5} dim style={{ paddingTop: 12, lineHeight: 20 }}>{t('No transactions in this block. The miner got the block reward only.')}</T> : null}
        {(txs?.items ?? []).map((x) => <TxRow key={x.hash} tx={x} own={own} />)}
        {txs && txs.items.length < txs.total ? (
          <Pressable
            onPress={loadMore}
            disabled={more}
            accessibilityRole="button"
            accessibilityState={{ busy: more }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 10, borderRadius: 14, backgroundColor: c.panel, opacity: pressed ? 0.7 : 1 })}
          >
            {more ? <ActivityIndicator color={c.dim} /> : null}
            <T weight={600} size={14}>{more ? t('Loading more…') : t('Show more')}</T>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}

/** One transaction of the block: the amount (or what kind of call it is), from whom to whom. */
function TxRow({ tx, own }) {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const who = (a) => {
    const acc = own(a);
    return acc ? accountName(t, acc) : shortAddress(a);
  };
  const value = BigInt(tx.value);
  const failed = tx.ok === false;
  const title = !tx.to ? t('New contract') : value > 0n ? null : t('Contract call');
  const sub = tx.to ? `${who(tx.from)} → ${who(tx.to)}` : t('from {address}', { address: who(tx.from) });
  const mine = !!(own(tx.from) || own(tx.to));
  return (
    <Pressable
      onPress={() => router.push(`/tx/${tx.hash}`)}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}
    >
      <Hex size={38} color={mine ? c.soft : c.panel}><Icon name={failed ? 'close' : tx.to && value > 0n ? 'send' : 'flash'} size={17} color={failed ? c.dim : c.text} /></Hex>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {title ? <T weight={600} size={14.5} lines={1} color={failed ? c.dim : undefined}>{title}</T>
          : <CoinText amount={formatAmount(value, { lang })} symbol={w.network.symbol} kind="sans" size={14.5} color={failed ? c.dim : undefined} />}
        <T kind="mono" size={11.5} dim lines={1}>{failed ? `${t('Failed')} · ${sub}` : sub}</T>
      </View>
      <Icon name="chevronRight" size={16} color={c.dim} />
    </Pressable>
  );
}

function Step({ icon, label, onPress, disabled, right }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => ({ flex: 1, flexDirection: right ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 46, borderRadius: 14, backgroundColor: c.panel, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}
    >
      <Icon name={icon} size={18} color={c.text} />
      <T weight={600} size={14}>{label}</T>
    </Pressable>
  );
}

function Line({ label, value, copy, copyLabel, last }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 50, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      <T size={13.5} dim>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
        {typeof value === 'string' ? <T kind="mono" weight={500} size={13} lines={1} style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T> : value}
        {copy ? <IconButton name="copy" label={copyLabel} color={c.dim} size={32} iconSize={17} onPress={copy} style={{ marginRight: -6 }} /> : null}
      </View>
    </View>
  );
}

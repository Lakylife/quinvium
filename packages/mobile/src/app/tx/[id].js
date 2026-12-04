// One movement of the account (or any transaction, opened from a block): status, amount, addresses, fee and block, with
// a link to the Explorer. A payment sent from this phone that waits too long can be sped up or cancelled.
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, View } from 'react-native';
import { formatAmount, formatExact, formatFee } from '../../core/amounts.js';
import { explorerAddress, explorerTx } from '../../core/networks.js';
import { formatDate, formatDateTime, groupNumber, shortAddress, shortHash } from '../../core/format.js';
import { useSettings, useT, useTheme } from '../../state/settings.js';
import { accountName, useWallet } from '../../state/wallet.js';
import { brand } from '../../theme/index.js';
import { Unit } from '../../ui/Coin.js';
import { Button, IconButton, Note } from '../../ui/Controls.js';
import { describeRow } from '../../ui/describe.js';
import { Icon } from '../../ui/Icon.js';
import { Screen } from '../../ui/Screen.js';
import { Dot, Hex } from '../../ui/Shapes.js';
import { T } from '../../ui/Text.js';
import { sendError } from '../../ui/messages.js';

const HASH = /^0x[0-9a-fA-F]{64}$/;
const SLOW_MS = 60_000;   // after this long a pending payment offers a speed-up

/** The movement as the list knows it, or built from the chain when the list does not have it (just sent, older). */
function useMovement(id) {
  const w = useWallet();
  const [chain, setChain] = useState(null);
  const [local, setLocal] = useState(null);
  const row = w.data.feed?.items.find((r) => r.id === id) ?? null;
  const hash = row?.hash ?? (HASH.test(id) ? id : null);

  const load = useCallback(async () => {
    const sent = await w.sentList();
    setLocal(sent.find((a) => a.hash === hash) ?? null);
    if (!hash) return;
    const [receipt, tx] = await Promise.all([
      w.call('eth_getTransactionReceipt', [hash]).catch(() => undefined),
      w.call('eth_getTransactionByHash', [hash]).catch(() => undefined),
    ]);
    const block = receipt?.blockNumber ? await w.call('eth_getBlockByNumber', [receipt.blockNumber, false]).catch(() => null) : null;
    setChain({ receipt, tx, block });
  }, [w, hash]);

  useEffect(() => {
    load();
    const id2 = setInterval(load, 10_000);
    return () => clearInterval(id2);
  }, [load]);

  return { row, hash, chain, local, reload: load };
}

export default function Movement() {
  const { id: raw } = useLocalSearchParams();
  const id = decodeURIComponent(String(raw ?? ''));
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const lang = settings.lang;
  const { row, hash, chain, local, reload } = useMovement(id);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const symbol = w.network.symbol;

  const receipt = chain?.receipt;
  const tx = chain?.tx;
  const me = w.account?.address?.toLowerCase();
  const from = row?.from ?? tx?.from ?? local?.from ?? null;
  const to = row?.to ?? tx?.to ?? local?.to ?? null;
  const own = !!from && from.toLowerCase() === me;
  // A transaction of someone else, opened from a block: no sign before the amount, no "Sent" or "Received".
  const foreign = !row && !own && !(!!to && to.toLowerCase() === me);
  const status = receipt ? (Number(receipt.status) === 1 ? 'ok' : 'failed')
    : row?.status && row.status !== 'ok' ? row.status
      : local?.dropped ? 'dropped' : local?.replacedBy ? 'replaced'
        : row?.kind === 'payout' || row?.kind === 'mining' ? 'ok'
          : tx || local ? 'pending' : row?.status ?? null;
  const head = w.data.blocks?.[0]?.number ?? null;
  const blockNumber = receipt ? Number(BigInt(receipt.blockNumber)) : row?.block ?? null;
  const confirmations = head !== null && blockNumber !== null ? Math.max(1, head - blockNumber + 1) : null;
  const time = chain?.block?.timestamp ? Number(BigInt(chain.block.timestamp)) * 1000 : row?.time ?? local?.at ?? null;

  const value = row ? null : BigInt(tx?.value ?? local?.value ?? 0);
  const d = row ? describeRow(row, t, lang) : null;
  const title = row?.kind === 'payout' ? t('Pool payout') : row?.kind === 'mining' ? t('Mining rewards')
    : status === 'pending' ? t('Sending') : status === 'failed' ? t('Failed') : status === 'dropped' ? t('Not sent') : status === 'replaced' ? t('Replaced')
      : foreign ? t('Transaction') : own ? t('Sent') : t('Received');
  const amountText = d ? d.amount : `${foreign ? '' : own ? '−' : '+'}${formatAmount(value ?? 0n, { lang })}`;
  const amountSymbol = d ? d.symbol || symbol : symbol;
  const fee = receipt && own ? BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice ?? receipt.gasPrice ?? 0) : null;
  const maxFee = !receipt && (local || tx) && own ? BigInt(local?.gasLimit ?? tx?.gas ?? 0) * BigInt(local?.maxFeePerGas ?? tx?.maxFeePerGas ?? 0) : null;

  const dot = status === 'pending' ? brand.pending : status === 'ok' ? c.ok : c.bad;
  const statusText = {
    pending: t('Pending · waiting for a block'),
    ok: confirmations ? t('Confirmed · {n} confirmations', { n: groupNumber(confirmations, lang) }) : t('Confirmed'),
    failed: t('Failed · the coins stayed in the account, the fee was paid'),
    dropped: t('Not sent · another transaction used its place'),
    replaced: t('Replaced by a payment with a higher fee'),
  }[status] ?? t('Looking it up…');

  const slow = status === 'pending' && own && local && !local.replacedBy && Date.now() - (local.at ?? 0) > SLOW_MS;

  const act = async (cancel) => {
    setError(null);
    const ok = await w.authenticate(cancel ? t('Cancel the payment') : t('Speed up the payment'));
    if (!ok) return;
    setBusy(cancel ? 'cancel' : 'speed');
    try {
      await w.replace(hash, { cancel });
      w.toast(cancel ? t('Cancellation sent') : t('Sent again with a higher fee'));
      reload();
    } catch (e) {
      setError(sendError(t, e));
    } finally {
      setBusy(null);
    }
  };

  const askCancel = () => {
    const body = t('The wallet sends an empty payment to yourself in its place, with a higher fee. If the original payment is already in a block, it stays.');
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(body)) act(true);
      return;
    }
    Alert.alert(t('Cancel the payment?'), body, [{ text: t('Keep waiting'), style: 'cancel' }, { text: t('Cancel payment'), style: 'destructive', onPress: () => act(true) }]);
  };

  const copyHash = async () => {
    await Clipboard.setStringAsync(hash);
    w.toast(t('Transaction hash copied'));
  };

  const name = (a) => {
    const acc = w.accounts.find((x) => x.address.toLowerCase() === String(a).toLowerCase());
    return acc ? `${accountName(t, acc)} · ` : '';
  };

  const link = hash ? explorerTx(w.network, hash) : w.account ? explorerAddress(w.network, w.account.address) : null;

  return (
    <Screen
      title={title}
      footer={link ? <Button kind="secondary" title={t('View in Quinvium Explorer')} icon="external" onPress={() => Linking.openURL(link)} /> : null}
    >
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 14, paddingHorizontal: 20, paddingBottom: 6 }}>
        <Hex size={64} height={60} color={c.panel}>
          <Icon name={status === 'pending' ? 'clock' : status !== 'ok' && status ? 'close' : (own && !row?.in) || foreign ? 'send' : 'receive'} size={26} color={c.text} />
        </Hex>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T kind="display" weight={600} size={38} style={{ letterSpacing: -1.5 }} adjustsFontSizeToFit numberOfLines={1}>{amountText}</T>
          <Unit symbol={amountSymbol} size={18} color={c.accent} kind="display" />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Dot color={dot} size={8} />
          <T size={13.5} dim>{statusText}</T>
        </View>
        {time ? <T kind="mono" size={12} dim>{row?.kind === 'mining' ? formatDate(row.day ?? time, lang) : formatDateTime(time, lang)}</T> : null}
      </View>

      <View style={{ marginTop: 18, marginHorizontal: 20, paddingVertical: 2, paddingHorizontal: 18, borderRadius: 20, backgroundColor: c.panel }}>
        {row?.kind === 'mining' ? (
          <Line label={t('Blocks')} value={groupNumber(row.blocks, lang)} />
        ) : row?.kind === 'payout' ? (
          <Line label={t('Pool')} value={row.poolName ?? shortAddress(row.pool)} />
        ) : (
          <>
            {to ? <Line label={t('To')} value={`${name(to)}${shortAddress(to)}`} /> : null}
            {from ? <Line label={t('From')} value={`${name(from)}${shortAddress(from)}`} /> : null}
          </>
        )}
        {own && (fee !== null || maxFee) ? <Line label={t('Network fee')} value={fee !== null ? `${formatExact(fee, { lang })} ${symbol}` : `≤ ${formatFee(maxFee, { lang })} ${symbol}`} /> : null}
        {row?.kind !== 'mining' ? (
          <Line
            label={t('Block')}
            value={blockNumber !== null && status !== 'pending' ? `#${groupNumber(blockNumber, lang)}` : '—'}
            onPress={blockNumber !== null && status !== 'pending' ? () => router.push(`/block/${blockNumber}`) : undefined}
            last={!hash}
          />
        ) : null}
        {hash ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 50 }}>
            <T size={13.5} dim>{t('Transaction')}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <T kind="mono" weight={500} size={13}>{shortHash(hash)}</T>
              <IconButton name="copy" label={t('Copy transaction hash')} color={c.dim} size={32} iconSize={17} onPress={copyHash} />
            </View>
          </View>
        ) : null}
      </View>

      {slow ? (
        <Note icon="clock" style={{ marginTop: 14, marginHorizontal: 20 }}>
          <View style={{ gap: 12 }}>
            <T size={13} style={{ lineHeight: 19.5 }}>{t('Taking longer than usual? Pay a higher fee and the network picks it up sooner.')}</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title={t('Speed up')} height={40} busy={busy === 'speed'} disabled={!!busy} onPress={() => act(false)} style={{ borderRadius: 11 }} />
              <Pressable onPress={askCancel} disabled={!!busy} accessibilityRole="button" style={{ height: 40, justifyContent: 'center', paddingHorizontal: 8 }}>
                <T weight={600} size={13.5} color={c.bad}>{busy === 'cancel' ? t('Cancelling…') : t('Cancel payment')}</T>
              </Pressable>
            </View>
          </View>
        </Note>
      ) : null}
      {error ? <T size={13} color={c.bad} style={{ marginTop: 12, marginHorizontal: 20 }}>{error}</T> : null}
    </Screen>
  );
}

function Line({ label, value, last, onPress }) {
  const { c } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 50, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      <T size={13.5} dim>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
        <T kind="mono" weight={500} size={13} lines={1} style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
        {onPress ? <Icon name="chevronRight" size={15} color={c.dim} /> : null}
      </View>
    </View>
  );
  if (!onPress) return body;
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label} ${value}`} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{body}</Pressable>;
}

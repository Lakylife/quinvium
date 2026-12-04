// The list of activity: rows grouped by day, ten at a time. "Show more" (or scrolling to the end) shows the next ten
// and reads older pages from the node when the rows read so far are all shown.
import { router } from 'expo-router';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { dayKey, formatDate } from '../core/format.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { CoinText } from './Coin.js';
import { describeRow } from './describe.js';
import { Icon } from './Icon.js';
import { Hex } from './Shapes.js';
import { Label, T } from './Text.js';

export const STEP = 10;
const READS_PER_STEP = 3;   // a filtered list may need a few pages before it has ten more rows
const END_DISTANCE = 160;   // how close to the end of the screen scrolling shows more

/** onScroll of the screen around a list: when the end is close, `onEnd` runs (the list shows the next ten rows). */
export function useEndReached(onEnd, enabled = true) {
  const latest = useRef(onEnd);
  latest.current = onEnd;
  return useCallback(({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
    if (enabled && layoutMeasurement.height + contentOffset.y >= contentSize.height - END_DISTANCE) latest.current?.();
  }, [enabled]);
}

export function ActivityRow({ row }) {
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

/**
 * @param {object} p
 * @param {(row: object) => boolean} [p.filter] only these rows (an asset's movements)
 * @param {string} [p.empty] the text when there is nothing to show
 * The ref has more(): shows the next ten rows, for scrolling to the end of the screen.
 */
export const ActivityList = forwardRef(function ActivityList({ filter, empty }, ref) {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const feed = w.data.feed;
  const [shown, setShown] = useState(STEP);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);
  const growing = useRef(false);   // ten more rows were asked for and are not on screen yet
  const pick = useCallback((f) => (f?.items ?? []).filter(filter ?? (() => true)), [filter]);
  const rows = pick(feed);
  const canMore = rows.length > shown || !!feed?.more;

  // Another account or network starts again from the first ten.
  useEffect(() => {
    setShown(STEP);
  }, [w.account?.address, w.network.chainId]);
  useEffect(() => {
    growing.current = false;
  }, [shown]);

  const more = useCallback(async () => {
    if (busy.current || growing.current) return;
    if (rows.length > shown) {
      growing.current = true;
      setShown((s) => s + STEP);
      return;
    }
    if (!feed?.more) return;
    busy.current = true;
    setLoading(true);
    try {
      for (let i = 0; i < READS_PER_STEP; i++) {
        const next = await w.loadMore();
        if (!next || pick(next).length > shown || !next.more) break;
      }
      growing.current = true;
      setShown((s) => s + STEP);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [rows.length, shown, feed?.more, w, pick]);

  useImperativeHandle(ref, () => ({ more }), [more]);

  if (!feed) {
    return <T size={13.5} dim style={{ paddingTop: 18 }}>{w.data.online === false ? t('No Quinvium node answers right now. The wallet keeps trying.') : t('Loading activity…')}</T>;
  }
  if (!rows.length && !feed.more) {
    return <T size={13.5} dim style={{ paddingTop: 18, lineHeight: 20 }}>{empty ?? t('No activity yet. Payments to this account show up here.')}</T>;
  }
  const groups = [];
  for (const r of rows.slice(0, shown)) {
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
      {canMore ? (
        <Pressable
          onPress={more}
          disabled={loading}
          accessibilityRole="button"
          accessibilityState={{ busy: loading }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 10, borderRadius: 14, backgroundColor: c.panel, opacity: pressed ? 0.7 : 1 })}
        >
          {loading ? <ActivityIndicator color={c.dim} /> : null}
          <T weight={600} size={14} color={c.text}>{loading ? t('Loading more…') : t('Show more')}</T>
        </Pressable>
      ) : null}
      {!feed.indexed ? <T size={12.5} dim style={{ paddingTop: 14, lineHeight: 18 }}>{t('This node keeps no index of addresses, so only payments sent from this phone are listed.')}</T> : null}
    </View>
  );
});

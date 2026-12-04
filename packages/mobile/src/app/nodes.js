// Nodes: which node the wallet reads from, the other nodes found and why some are skipped, adding a community node,
// and using only a node of one's own.
import { useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { checkNode, CUSTOM_URL, hostOf } from '../core/nodes.js';
import { groupNumber } from '../core/format.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { Button, Field, Tabs } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { Screen } from '../ui/Screen.js';
import { Dot } from '../ui/Shapes.js';
import { Label, T } from '../ui/Text.js';

/** Why a node could not be added or used, in words. */
function reasonText(t, reason, own, id) {
  switch (reason) {
    case 'address': return own
      ? t('Enter the https address of your node.')
      : t('Enter the https address of a node, without a port or a path.');
    case 'wrong-chain': return t('This node is on another network: its chain ID is not {id}.', { id });
    case 'wrong-genesis': return t('This node has another genesis block, so it is not the Quinvium network.');
    case 'refused': return t('The node refused the request.');
    default: return t('The node does not answer.');
  }
}

function stateText(t, r, best, lang) {
  switch (r.state) {
    case 'ok': return t('Block {h} · {ms} ms', { h: groupNumber(r.height, lang), ms: r.ms });
    case 'behind': return t('{n} blocks behind · not used', { n: Math.max(1, best - r.height) });
    case 'other-branch': return t('Another chain history · skipped');
    case 'wrong-genesis': return t('Wrong genesis block · skipped');
    case 'wrong-chain': return t('Wrong chain ID · skipped');
    case 'refused': return t('Refused the request');
    default: return t('Not answering');
  }
}

/** The release a node runs, after its state: "Block 120 · 80 ms · v2.17.0". */
const withVersion = (text, r) => (r?.version ? `${text} · v${r.version}` : text);

function dotColor(c, state) {
  if (state === 'ok') return c.ok;
  if (state === 'behind' || state === 'down') return c.warn;
  return c.bad;
}

/** The node in use: a big row with a tick. */
function InUse({ status, custom }) {
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const used = status?.used;
  const kind = used?.kind === 'own' ? 'own' : used?.kind === 'custom' ? 'custom' : 'community';
  const params = used ? { h: groupNumber(used.height, settings.lang), ms: used.ms } : null;
  const sub = !used
    ? (status?.checkedAt ? (custom ? t('Your node does not answer right now.') : t('No node answers right now. The wallet tries again in a moment.')) : t('Checking the nodes…'))
    : kind === 'own' ? t('Network node · block {h} · {ms} ms', params)
      : kind === 'custom' ? t('Your node · block {h} · {ms} ms', params)
        : t('Community node · block {h} · {ms} ms', params);
  const host = used ? hostOf(used.url) : custom ? hostOf(custom) : t('No node in use');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, marginHorizontal: 20, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 18, backgroundColor: c.panel }}>
      <Dot size={9} color={used ? c.ok : status?.checkedAt ? c.bad : c.warn} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T kind="mono" weight={500} size={12.5} lines={1}>{host}</T>
        <T size={12} dim>{withVersion(sub, used)}</T>
      </View>
      {used ? <Icon name="check" size={18} strokeWidth={2.4} color={c.accent} /> : null}
    </View>
  );
}

export default function Nodes() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings, update } = useSettings();
  const chainId = w.network.chainId;
  const saved = settings.nodes?.[chainId] ?? {};
  const customOn = saved.mode === 'custom' && !!saved.url;
  const [tab, setTab] = useState(customOn ? 'custom' : 'auto');
  const [address, setAddress] = useState('');
  const [own, setOwn] = useState(saved.url ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [checking, setChecking] = useState(false);
  const status = w.nodeStatus;

  // The first visit compares the nodes, so the list is never empty for no reason.
  useEffect(() => {
    if (!w.pool.status().checkedAt) w.pool.pick().catch(() => {});
  }, [w.pool]);

  const checkNow = async () => {
    setChecking(true);
    try {
      await w.pool.pick();
    } finally {
      setChecking(false);
    }
  };

  const chooseTab = (v) => {
    setTab(v);
    setError(null);
    // Back to automatic at once; the address of the own node stays filled in for later.
    if (v === 'auto' && customOn) update({ nodes: { ...settings.nodes, [chainId]: { ...saved, mode: 'auto' } } });
  };

  const addCommunity = async () => {
    setBusy(true);
    setError(null);
    try {
      const reason = await w.pool.add(address);
      if (reason) setError(reasonText(t, reason, false, chainId));
      else {
        setAddress('');
        w.toast(t('Node added'));
      }
    } finally {
      setBusy(false);
    }
  };

  const applyOwn = async () => {
    const url = own.trim().replace(/\/+$/, '');
    setBusy(true);
    setError(null);
    try {
      const reason = CUSTOM_URL.test(url) ? await checkNode((...a) => fetch(...a), w.network, url) : 'address';
      if (reason) {
        setError(reasonText(t, reason, true, chainId));
        return;
      }
      update({ nodes: { ...settings.nodes, [chainId]: { mode: 'custom', url } } });
      w.toast(t('Your node is used now'));
    } finally {
      setBusy(false);
    }
  };

  const report = status?.report ?? [];
  const best = Math.max(0, ...report.filter((r) => r.state === 'ok').map((r) => r.height));
  const others = report.filter((r) => !r.used);

  return (
    <Screen title={t('Nodes')} refreshControl={tab === 'auto' ? <RefreshControl refreshing={checking} onRefresh={checkNow} tintColor={c.dim} /> : undefined}>
      <T size={14} dim style={{ marginHorizontal: 20, marginTop: 2, lineHeight: 21 }}>
        {t('The wallet reads Quinvium from public nodes that people run. A node is used only if it shows Chain ID {id} and the Quinvium genesis block. Signing stays on this phone.', { id: chainId })}
      </T>
      <Tabs
        value={tab}
        onChange={chooseTab}
        options={[{ value: 'auto', label: t('Automatic') }, { value: 'custom', label: t('My own node') }]}
        style={{ marginTop: 14, marginHorizontal: 20 }}
      />

      {tab === 'auto' ? (
        <>
          <Label style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 6 }}>{t('In use')}</Label>
          <InUse status={customOn ? null : status} />
          <Label style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 6 }}>{t('Found {n} · checked every 10 min', { n: status?.found ?? 0 })}</Label>
          <View style={{ marginHorizontal: 20, paddingHorizontal: 16, borderRadius: 18, backgroundColor: c.panel }}>
            {others.length ? others.map((r, i) => (
              <View key={r.url} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, borderBottomWidth: i < others.length - 1 ? 1 : 0, borderBottomColor: c.line }}>
                <Dot size={9} color={dotColor(c, r.state)} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T kind="mono" weight={500} size={12.5} lines={1}>{hostOf(r.url)}</T>
                  <T size={12} dim>{withVersion(r.kind === 'own' ? `${t('Network node')} · ${stateText(t, r, best, settings.lang)}` : stateText(t, r, best, settings.lang), r)}</T>
                </View>
              </View>
            )) : (
              <View style={{ minHeight: 56, justifyContent: 'center' }}>
                <T size={13} dim>{status?.checkedAt ? t('No other node found yet.') : t('Checking the nodes…')}</T>
              </View>
            )}
          </View>
          <Button kind="ghost" icon="refresh" title={checking ? t('Checking the nodes…') : t('Check nodes now')} busy={checking} onPress={checkNow} height={44} style={{ marginTop: 6, alignSelf: 'center' }} />

          <Label style={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: 6 }}>{t('Add a node')}</Label>
          <View style={{ flexDirection: 'row', gap: 8, marginHorizontal: 20 }}>
            <Field
              value={address}
              onChangeText={(v) => { setAddress(v); setError(null); }}
              placeholder="https://"
              mono
              keyboardType="url"
              textContentType="URL"
              returnKeyType="go"
              onSubmitEditing={addCommunity}
              accessibilityLabel={t('Node address')}
              style={{ flex: 1, minHeight: 48 }}
            />
            <Button kind="secondary" title={t('Add')} onPress={addCommunity} busy={busy} disabled={!address.trim()} height={48} style={{ backgroundColor: c.card2, paddingHorizontal: 18 }} />
          </View>
          {error ? <T size={12.5} color={c.bad} style={{ marginHorizontal: 24, marginTop: 8, lineHeight: 18 }} accessibilityLiveRegion="polite">{error}</T> : null}
          <T size={12} dim style={{ marginHorizontal: 24, marginTop: 8, lineHeight: 18 }}>
            {t('Running the Quinvium app with “Share node publicly” on? Its address works here too.')}
          </T>
          <T size={12} dim style={{ marginHorizontal: 24, marginTop: 6, lineHeight: 18 }}>
            {t('The wallet prefers the node with the newest Quinvium release. A community node is used when the network’s own node does not answer, or when it runs a newer release and shows the same blocks.')}
          </T>
        </>
      ) : (
        <>
          <T size={13.5} dim style={{ marginHorizontal: 20, marginTop: 14, lineHeight: 20 }}>
            {t('Use only your own node, for example the Quinvium app on your computer with “Share node publicly” on. The wallet then asks no other node.')}
          </T>
          {customOn ? (
            <>
              <Label style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 6 }}>{t('In use')}</Label>
              <InUse status={status} custom={saved.url} />
            </>
          ) : null}
          <Label style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 6 }}>{t('Node address')}</Label>
          <Field
            value={own}
            onChangeText={(v) => { setOwn(v); setError(null); }}
            placeholder="https://"
            mono
            keyboardType="url"
            textContentType="URL"
            returnKeyType="go"
            onSubmitEditing={applyOwn}
            accessibilityLabel={t('Node address')}
            style={{ marginHorizontal: 20, minHeight: 48 }}
          />
          {error ? <T size={12.5} color={c.bad} style={{ marginHorizontal: 24, marginTop: 8, lineHeight: 18 }} accessibilityLiveRegion="polite">{error}</T> : null}
          <Button
            title={customOn && own.trim().replace(/\/+$/, '') === saved.url ? t('Check again') : t('Use this node')}
            onPress={customOn && own.trim().replace(/\/+$/, '') === saved.url ? checkNow : applyOwn}
            busy={busy || checking}
            disabled={!own.trim()}
            style={{ marginTop: 14, marginHorizontal: 20 }}
            height={52}
          />
          <T size={12} dim style={{ marginHorizontal: 24, marginTop: 10, lineHeight: 18 }}>
            {t('The node must show Chain ID {id} and the Quinvium genesis block. Payments are still signed on this phone.', { id: chainId })}
          </T>
        </>
      )}
    </Screen>
  );
}

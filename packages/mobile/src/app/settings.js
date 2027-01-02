// Settings: the account, security, network and nodes, display, and removing the wallet from this phone.
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { shortAddress } from '../core/format.js';
import { local4 } from '../core/p2p4-local.js';
import { MAINNET, TESTNET } from '../core/networks.js';
import { biometricCheck } from '../platform/biometrics.js';
import { LANGUAGES } from '../i18n/index.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { accountName, useWallet } from '../state/wallet.js';
import { Button, Group, Row, Segments, Switch } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { Screen } from '../ui/Screen.js';
import { Sheet } from '../ui/Sheet.js';
import { Avatar, Dot } from '../ui/Shapes.js';
import { T } from '../ui/Text.js';

const LOCK_TIMES = [0, 1, 5, 15, 60];

export default function Settings() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings, update } = useSettings();
  const [lockSheet, setLockSheet] = useState(false);
  const [langSheet, setLangSheet] = useState(false);
  const language = LANGUAGES.find((l) => l.code === settings.lang) ?? LANGUAGES[0];
  // Each language named in the current one, under its own name in the list.
  const inLanguage = { en: t('English'), cs: t('Czech'), de: t('German'), es: t('Spanish'), fr: t('French'), ja: t('Japanese'), zh: t('Chinese'), ar: t('Arabic') };
  const bioName = w.bioKind === 'face' ? t('Face ID') : w.bioKind ? t('Fingerprint') : null;
  const node = w.nodeStatus;
  const custom = settings.nodes?.[w.network.chainId]?.mode === 'custom';
  const lockText = (m) => (m === 0 ? t('Immediately') : m === 60 ? t('After 1 hour') : t('After {n} min', { n: m }));

  const toggleBio = async (on) => {
    const reason = w.bioKind === 'face' ? t('Turn on Face ID') : t('Turn on fingerprint unlock');
    if (on && !(await biometricCheck(reason, { cancel: t('Cancel'), fallback: t('Use PIN') }))) return;
    update({ biometrics: on });
  };

  const remove = () => {
    const title = t('Remove the wallet from this phone?');
    const body = t('The keys are deleted from this phone. Your coins stay on the Quinvium network and come back with your recovery phrase. Without the phrase, they are lost.');
    const go = async () => {
      if (await w.authenticate(t('Remove the wallet'))) await w.wipe();
    };
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${title}\n\n${body}`)) go();
      return;
    }
    Alert.alert(title, body, [{ text: t('Cancel'), style: 'cancel' }, { text: t('Remove'), style: 'destructive', onPress: go }]);
  };

  return (
    <Screen title={t('Settings')}>
      <Pressable
        onPress={() => router.push('/accounts')}
        accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, marginTop: 6, marginHorizontal: 20, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: c.panel }}
      >
        <Avatar address={w.account?.address} size={38} />
        <View style={{ flex: 1, gap: 2 }}>
          <T weight={600} size={15}>{accountName(t, w.account)}</T>
          <T kind="mono" size={12} dim>{`${shortAddress(w.account?.address)} · ${t('{n} accounts', { n: w.accounts.length })}`}</T>
        </View>
        <Icon name="chevronRight" size={16} color={c.dim} />
      </Pressable>

      <Group label={t('Security')}>
        {bioName ? <Row title={bioName}><Switch value={!!settings.biometrics} onValueChange={toggleBio} label={bioName} /></Row> : null}
        <Row title={t('Auto-lock')} value={lockText(settings.autoLock)} chevron onPress={() => setLockSheet(true)} />
        <Row title={w.hasPhrase ? t('Recovery phrase') : t('Private key')} value={t('Show')} valueColor={c.accent} chevron last onPress={() => router.push('/backup')} />
      </Group>

      <Group label={t('Network')}>
        {local4 ? <Row title={t('Network')} value={local4.network.name} last /> : <>
          <Row title={t('Network')}>
            <Segments value={w.network.chainId} onChange={(id) => update({ chainId: id })} options={[{ value: MAINNET, label: t('Mainnet') }, { value: TESTNET, label: t('Testnet') }]} />
          </Row>
          <Row title={t('Nodes')} chevron last onPress={() => router.push('/nodes')}>
            <Dot color={node?.used ? c.ok : node?.checkedAt ? c.bad : c.warn} />
            <T size={14.5} dim style={{ marginLeft: 4 }}>{custom ? t('My own node') : `${t('Automatic')} · ${node?.found ?? 0}`}</T>
          </Row>
        </>}
      </Group>

      <Group label={t('Display')}>
        <Row title={t('Theme')}>
          <Segments value={settings.theme} onChange={(v) => update({ theme: v })} options={[{ value: 'light', label: t('Light') }, { value: 'dark', label: t('Dark') }, { value: 'auto', label: t('Auto') }]} />
        </Row>
        <Row title={t('Language')} value={language.name} chevron onPress={() => setLangSheet(true)} />
        <Row title={t('Amounts')} last>
          <Segments
            value={settings.coin}
            onChange={(v) => update({ coin: v })}
            options={[
              { value: 'code', label: w.network.symbol },
              { value: 'symbol', label: t('Quinvium sign'), render: (on) => <Text style={{ fontFamily: 'QuinviumSymbol', fontSize: 16, color: on ? c.text : c.dim }}>{''}</Text> },
            ]}
          />
        </Row>
      </Group>

      <Group label={t('About')}>
        <Row title={t('About Quinvium')} chevron onPress={() => router.push('/about?part=network')} />
        <Row title={t('About the wallet')} chevron onPress={() => router.push('/about?part=wallet')} />
        <Row title={t('Version')} value={Constants.expoConfig?.version ?? '1.2.0'} />
        <Row title={t('Open source code')} value="GitHub" chevron last onPress={() => Linking.openURL('https://github.com/Lakylife/quinvium')} />
      </Group>

      <Button kind="danger" title={t('Remove the wallet from this phone')} icon="trash" onPress={remove} style={{ marginTop: 24, marginHorizontal: 20 }} height={52} />

      <Sheet visible={langSheet} onClose={() => setLangSheet(false)} title={t('Language')}>
        <ScrollView style={{ marginTop: 6 }} bounces={false}>
          {LANGUAGES.map((l, i) => (
            <Pressable
              key={l.code}
              onPress={() => { update({ lang: l.code }); setLangSheet(false); }}
              accessibilityRole="button"
              accessibilityLabel={l.name}
              accessibilityState={{ selected: settings.lang === l.code }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, borderBottomWidth: i === LANGUAGES.length - 1 ? 0 : 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}
            >
              <View style={{ gap: 1 }}>
                <T size={15} weight={settings.lang === l.code ? 600 : 400}>{l.name}</T>
                {l.code !== settings.lang ? <T size={12} dim>{inLanguage[l.code]}</T> : null}
              </View>
              {settings.lang === l.code ? <Icon name="check" size={20} color={c.accent} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      </Sheet>

      <Sheet visible={lockSheet} onClose={() => setLockSheet(false)} title={t('Auto-lock')}>
        <T size={13.5} dim style={{ marginTop: 6, marginBottom: 8, lineHeight: 20 }}>{t('How long the wallet stays open when you leave the app.')}</T>
        {LOCK_TIMES.map((m, i) => (
          <Pressable
            key={m}
            onPress={() => { update({ autoLock: m }); setLockSheet(false); }}
            accessibilityRole="button"
            accessibilityState={{ selected: settings.autoLock === m }}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, borderBottomWidth: i === LOCK_TIMES.length - 1 ? 0 : 1, borderBottomColor: c.line }}
          >
            <T size={15}>{lockText(m)}</T>
            {settings.autoLock === m ? <Icon name="check" size={20} color={c.accent} /> : null}
          </Pressable>
        ))}
      </Sheet>
    </Screen>
  );
}

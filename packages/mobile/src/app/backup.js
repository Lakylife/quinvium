// Showing the recovery phrase or the private key again. Face ID or the PIN first, hidden until tapped, no screenshots,
// never copyable, and hidden again as soon as the app leaves the screen.
import { router } from 'expo-router';
import { usePrivateScreen } from '../platform/privacy.js';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { addressGroups } from '../core/format.js';
import { useT, useTheme } from '../state/settings.js';
import { accountName, useWallet } from '../state/wallet.js';
import { Button, Note, Tabs } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { Screen } from '../ui/Screen.js';
import { T } from '../ui/Text.js';
import { WordGrid } from './create.js';

function Cover({ onPress, label }) {
  const t = useT();
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: c.panel }}
    >
      <Icon name="eye" size={26} color={c.text} />
      <T weight={600} size={15}>{label}</T>
      <T size={12.5} dim>{t('Make sure nobody is watching your screen')}</T>
    </Pressable>
  );
}

export default function Backup() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  usePrivateScreen();
  const [secrets, setSecrets] = useState(null);
  const [tab, setTab] = useState(w.hasPhrase ? 'phrase' : 'key');
  const [shown, setShown] = useState(false);
  const isKeyAccount = w.account?.kind === 'key';

  // The owner confirms first; on cancel the screen closes.
  useEffect(() => {
    let gone = false;
    (async () => {
      const ok = await w.authenticate(w.hasPhrase ? t('Show the recovery phrase') : t('Show the private key'));
      if (gone) return;
      if (!ok) {
        router.back();
        return;
      }
      try {
        const s = await w.revealSecrets();
        if (!gone) setSecrets(s);
      } catch {
        if (!gone) router.back();
      }
    })();
    return () => { gone = true; };
    // Asked once per visit of the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the app hides the secrets again.
  useEffect(() => {
    if (w.appState !== 'active') setShown(false);
  }, [w.appState]);

  const words = secrets?.phrase ? secrets.phrase.split(' ') : [];
  const key = secrets?.key ?? null;

  return (
    <Screen
      title={tab === 'phrase' ? t('Recovery phrase') : t('Private key')}
      footer={<Button title={t('Done')} onPress={() => router.back()} />}
    >
      {w.hasPhrase ? (
        <Tabs
          value={tab}
          onChange={(v) => { setTab(v); setShown(false); }}
          options={[{ value: 'phrase', label: t('Recovery phrase') }, { value: 'key', label: t('Private key') }]}
          style={{ marginTop: 4, marginHorizontal: 20 }}
        />
      ) : null}

      <T size={14} dim style={{ marginHorizontal: 20, marginTop: 14, lineHeight: 21 }}>
        {tab === 'phrase'
          ? t('These 24 words restore every account of this wallet, in the Quinvium app, the browser extension or another phone.')
          : isKeyAccount
            ? t('This key is the only way to restore {name}. Keep a copy offline.', { name: accountName(t, w.account) })
            : t('The private key of {name} only. The recovery phrase covers all accounts.', { name: accountName(t, w.account) })}
      </T>

      {!secrets ? (
        <View style={{ marginTop: 16, marginHorizontal: 20, minHeight: 140, borderRadius: 20, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="lock" size={24} color={c.dim} />
          <T size={13} dim>{t('Confirm it is you to continue')}</T>
        </View>
      ) : tab === 'phrase' ? (
        <View style={{ marginTop: 16, marginHorizontal: 20, borderRadius: 20, backgroundColor: c.panel, overflow: 'hidden' }}>
          <WordGrid words={words} hidden={!shown} />
          {!shown ? <Cover onPress={() => setShown(true)} label={t('Tap to show the words')} /> : null}
        </View>
      ) : (
        <View style={{ marginTop: 16, marginHorizontal: 20, minHeight: 140, borderRadius: 20, backgroundColor: c.panel, overflow: 'hidden', padding: 18, justifyContent: 'center' }}>
          {key ? (
            <T kind="mono" weight={500} size={15} selectable={false} style={{ lineHeight: 26, letterSpacing: 0.4 }} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
              {addressGroups(key).join(' ')}
            </T>
          ) : <T size={13} dim>{t('This account has no private key on this phone.')}</T>}
          {!shown && key ? <Cover onPress={() => setShown(true)} label={t('Tap to show the key')} /> : null}
        </View>
      )}

      <Note icon="warning" style={{ marginTop: 14, marginHorizontal: 20 }}>
        {tab === 'phrase'
          ? t('Never type these words into a website or give them to anyone, including people who say they are from Quinvium.')
          : t('Anyone with this key can take the coins of this account. Never type it into a website or give it to anyone.')}
      </Note>
    </Screen>
  );
}

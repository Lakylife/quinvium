import { useEffect, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { useSettings, useT } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { PinPane } from '../ui/PinPane.js';
import { useStatusBar } from '../ui/Screen.js';

export default function Unlock() {
  const w = useWallet();
  const t = useT();
  const { settings } = useSettings();
  useStatusBar('light');
  const bio = settings.biometrics && w.bioKind ? w.bioKind : null;
  const asked = useRef(false);

  useEffect(() => {
    if (bio && !asked.current) {
      asked.current = true;
      w.unlockWithBiometrics();
    }
  }, [bio, w]);

  const forgot = () => {
    const go = () => w.wipe();
    const title = t('Restore with your phrase?');
    const body = t('This removes the wallet from this phone. You can restore it with your recovery phrase. Without the phrase, the coins are lost.');
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${title}\n\n${body}`)) go();
      return;
    }
    Alert.alert(title, body, [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Remove and restore'), style: 'destructive', onPress: go },
    ]);
  };

  return (
    <PinPane
      title={t('Quinvium is locked')}
      sub={bio === 'face' ? t('Enter your PIN or use Face ID') : bio ? t('Enter your PIN or use your fingerprint') : t('Enter your PIN')}
      onPin={w.unlock}
      bio={bio}
      onBio={w.unlockWithBiometrics}
      link={{ label: t('Forgot the PIN? Restore with your phrase'), onPress: forgot }}
    />
  );
}

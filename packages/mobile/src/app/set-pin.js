// Step 3: a PIN for this phone, entered twice, and Face ID / fingerprint if the phone has it. Then the wallet is saved.
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { weakPin } from '../core/pin.js';
import { biometricCheck } from '../platform/biometrics.js';
import { useT } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { brand } from '../theme/index.js';
import { Button } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { PinPane } from '../ui/PinPane.js';
import { useStatusBar } from '../ui/Screen.js';
import { T } from '../ui/Text.js';

export default function SetPin() {
  const w = useWallet();
  const t = useT();
  const insets = useSafeAreaInsets();
  useStatusBar('light');
  const [stage, setStage] = useState('enter');   // enter | repeat | bio | saving
  const [first, setFirst] = useState(null);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const face = w.bioKind === 'face';

  if (!w.getDraft() && stage !== 'saving') return <Redirect href="/welcome" />;

  const finish = async (biometrics, pin) => {
    setStage('saving');
    try {
      await w.finishSetup({ pin, biometrics });
    } catch (e) {
      setError(e?.message ?? String(e));
      setStage('enter');
    }
  };

  if (stage === 'saving') {
    return (
      <View style={{ flex: 1, backgroundColor: brand.pane, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <ActivityIndicator color={brand.honey} size="large" />
        <T size={15} color={brand.paneText}>{t('Setting up your wallet…')}</T>
      </View>
    );
  }

  if (stage === 'bio') {
    return (
      <View style={{ flex: 1, backgroundColor: brand.pane, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 12) + 22 }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <Icon name={face ? 'face' : 'fingerprint'} size={64} color={brand.honey} strokeWidth={1.6} />
          <T kind="display" weight={600} size={26} color={brand.paneText} center accessibilityRole="header">
            {face ? t('Use Face ID?') : t('Use your fingerprint?')}
          </T>
          <T size={15} color={brand.paneDim} center style={{ lineHeight: 22 }}>
            {face
              ? t('Unlock the wallet and confirm payments with Face ID. The PIN keeps working.')
              : t('Unlock the wallet and confirm payments with your fingerprint. The PIN keeps working.')}
          </T>
        </View>
        <Button
          title={face ? t('Use Face ID') : t('Use fingerprint')}
          onPress={async () => finish(await biometricCheck(face ? t('Turn on Face ID') : t('Turn on fingerprint unlock'), { cancel: t('Cancel'), fallback: t('Use PIN') }), first)}
        />
        <Button kind="pane" title={t('Not now')} onPress={() => finish(false, first)} style={{ marginTop: 10 }} />
      </View>
    );
  }

  return (
    <PinPane
      key={stage}
      title={stage === 'enter' ? t('Set a PIN') : t('Repeat the PIN')}
      sub={error ?? note ?? (stage === 'enter' ? t('6 digits. It locks the wallet on this phone.') : t('Type the same 6 digits again.'))}
      onPin={async (pin) => {
        if (stage === 'enter') {
          if (weakPin(pin)) return { ok: false, message: t('This PIN is easy to guess. Choose another one.') };
          setFirst(pin);
          setNote(null);
          setError(null);
          setStage('repeat');
          return { ok: true };
        }
        if (pin !== first) {
          setFirst(null);
          setNote(t('The PINs did not match. Set the PIN again.'));
          setStage('enter');
          return { ok: true };
        }
        if (w.bioKind) setStage('bio');
        else finish(false, pin);
        return { ok: true };
      }}
      link={{ label: t('The PIN only locks this phone. Your phrase is the real backup.') }}
    />
  );
}

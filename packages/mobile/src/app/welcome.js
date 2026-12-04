import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../state/settings.js';
import { brand } from '../theme/index.js';
import { Button } from '../ui/Controls.js';
import { Brand } from '../ui/Logo.js';
import { useStatusBar } from '../ui/Screen.js';
import { Honeycomb } from '../ui/Shapes.js';
import { T } from '../ui/Text.js';

export default function Welcome() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  useStatusBar('light');
  return (
    <View style={{ flex: 1, backgroundColor: brand.pane }}>
      <Honeycomb width={width} height={Math.round(Math.min(450, height * 0.53))} />
      <View style={{ paddingTop: insets.top + 24, paddingHorizontal: 24 }}><Brand /></View>
      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 12) + 22 }}>
        <T kind="display" weight={600} size={40} color={brand.paneText} style={{ lineHeight: 44, letterSpacing: -1.2 }} accessibilityRole="header">
          {t('Mined by people.')}{'\n'}
          <T kind="display" weight={600} size={40} color={brand.honey}>{t('Run by people.')}</T>
        </T>
        <T size={15} color={brand.paneDim} style={{ marginTop: 14, lineHeight: 22.5 }}>
          {t('A wallet for Quinvium. Your keys stay on this phone, so nobody else can move your coins.')}
        </T>
        <Button title={t('Create a new wallet')} onPress={() => router.push('/create')} style={{ marginTop: 28 }} />
        <Button kind="pane" title={t('I already have a wallet')} onPress={() => router.push('/restore')} style={{ marginTop: 10 }} />
        <T kind="mono" size={11.5} color={brand.paneDim} center style={{ marginTop: 22 }}>{t('No premine · Chain ID 52401 · Open source')}</T>
      </View>
    </View>
  );
}

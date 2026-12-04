// Scanning a QR code with an address or a payment link. Codes for another network are refused.
import * as Clipboard from 'expo-clipboard';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatExact } from '../core/amounts.js';
import { parsePayment } from '../core/payment.js';
import { useT } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { brand } from '../theme/index.js';
import { Button, IconButton } from '../ui/Controls.js';
import { useStatusBar } from '../ui/Screen.js';
import { T } from '../ui/Text.js';

export default function Scan() {
  const w = useWallet();
  const t = useT();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const [permission, requestPermission] = useCameraPermissions();
  const [problem, setProblem] = useState(null);
  const done = useRef(false);
  const lastBad = useRef(null);
  useStatusBar('light');

  const use = (text) => {
    if (done.current || text === lastBad.current) return;
    const p = parsePayment(text);
    if (!p || (p.chainId && Number(p.chainId) !== w.network.chainId)) lastBad.current = text;
    if (!p) {
      setProblem(t('This QR code has no Quinvium address.'));
      return;
    }
    if (p.chainId && Number(p.chainId) !== w.network.chainId) {
      setProblem(t('This QR code is for another network.'));
      return;
    }
    done.current = true;
    const amount = p.wei ? formatExact(BigInt(p.wei), { lang: 'en' }) : p.amount ?? null;
    if (params.back) {
      w.setScan({ to: p.to, amount });
      router.back();
    } else {
      router.replace({ pathname: '/send', params: { to: p.to, ...(amount ? { amount } : {}) } });
    }
  };

  const paste = async () => {
    const clip = await Clipboard.getStringAsync().catch(() => '');
    if (clip) use(clip.trim());
    else setProblem(t('The clipboard is empty.'));
  };

  const close = <IconButton name="close" label={t('Close')} color={brand.paneText} bg={brand.pane2} onPress={() => router.back()} />;

  if (!permission?.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: brand.pane, paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
        <View style={{ alignItems: 'flex-end' }}>{close}</View>
        <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
          <T kind="display" weight={600} size={24} color={brand.paneText} center>{t('Scan a QR code')}</T>
          <T size={15} color={brand.paneDim} center style={{ lineHeight: 22 }}>{t('The wallet needs the camera to read the code. Pictures are not saved or sent anywhere.')}</T>
        </View>
        {permission && !permission.canAskAgain
          ? <Button title={t('Open settings')} onPress={() => Linking.openSettings()} />
          : <Button title={t('Allow the camera')} onPress={requestPermission} />}
        <Button kind="pane" title={t('Paste an address instead')} onPress={paste} style={{ marginTop: 10 }} />
        {problem ? <T size={13} color="#f07070" center style={{ marginTop: 12 }}>{problem}</T> : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => use(data)}
      />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T kind="display" weight={600} size={20} color="#fff">{t('Scan')}</T>
          {close}
        </View>
        <View pointerEvents="none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 250, height: 250, borderRadius: 28, borderWidth: 3, borderColor: brand.honey }} />
          <T size={14} color="#fff" center style={{ marginTop: 18 }}>{problem ?? t('Point the camera at a Quinvium address')}</T>
        </View>
        <Button kind="pane" title={t('Paste an address instead')} onPress={paste} />
      </View>
    </View>
  );
}

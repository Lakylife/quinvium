// Receiving: the address as a QR code (the plain address, readable by any wallet) and as text in groups of four.
import * as Clipboard from 'expo-clipboard';
import { Share, View } from 'react-native';
import { addressGroups } from '../core/format.js';
import { useT, useTheme } from '../state/settings.js';
import { accountName, useWallet } from '../state/wallet.js';
import { Button, Note } from '../ui/Controls.js';
import { QrCode } from '../ui/QrCode.js';
import { Screen } from '../ui/Screen.js';
import { Avatar } from '../ui/Shapes.js';
import { T } from '../ui/Text.js';

export default function Receive() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const address = w.account?.address ?? '';
  const groups = addressGroups(address);

  const copy = async () => {
    await Clipboard.setStringAsync(address);
    w.toast(t('Address copied'));
  };

  return (
    <Screen title={t('Receive')}>
      <View style={{ alignItems: 'center', gap: 16, marginTop: 6, marginHorizontal: 20, paddingVertical: 24, paddingHorizontal: 20, borderRadius: 24, backgroundColor: c.panel }}>
        <View style={{ padding: 16, borderRadius: 18, backgroundColor: '#ffffff' }}>
          {address ? <QrCode value={address} size={225} label={t('QR code of the address')} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Avatar address={address} size={22} />
          <T weight={600} size={15}>{accountName(t, w.account)}</T>
        </View>
        <T kind="mono" weight={500} size={15} dim center selectable style={{ lineHeight: 24 }} accessibilityLabel={address}>
          <T kind="mono" weight={600} size={15}>{groups[0]}</T>
          {` ${groups.slice(1, 5).join(' ')}\n${groups.slice(5, -1).join(' ')} `}
          <T kind="mono" weight={600} size={15}>{groups.at(-1)}</T>
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, marginHorizontal: 20 }}>
        <Button kind="secondary" icon="copy" title={t('Copy address')} height={52} style={{ flex: 1 }} onPress={copy} />
        <Button kind="secondary" icon="share" title={t('Share')} height={52} style={{ flex: 1 }} onPress={() => Share.share({ message: address }).catch(() => {})} />
      </View>
      <Note icon="info" style={{ marginTop: 14, marginHorizontal: 20 }}>
        {t('Send only {symbol} and Quinvium tokens to this address, on the {network} network (Chain ID {chain}). Coins sent on another network will not show up here.', { symbol: w.network.symbol, network: w.network.name, chain: w.network.chainId })}
      </Note>
    </Screen>
  );
}

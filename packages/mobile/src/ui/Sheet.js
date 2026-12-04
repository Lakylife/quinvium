// A sheet that slides up from the bottom over a dimmed screen (the review before sending, account picker).
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT, useTheme } from '../state/settings.js';
import { IconButton } from './Controls.js';
import { T } from './Text.js';

export function Sheet({ visible, onClose, title, children }) {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrim }} onPress={onClose} accessibilityLabel={t('Close')} />
        <View accessibilityViewIsModal style={{ paddingTop: 10, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 14, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: c.panel, maxHeight: '92%' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.card2 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
            <T kind="display" weight={600} size={20} accessibilityRole="header">{title}</T>
            <IconButton name="close" label={t('Close')} color={c.dim} onPress={onClose} style={{ marginRight: -10 }} />
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

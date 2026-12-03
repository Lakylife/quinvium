// What the root layout shows above every screen: the PIN prompt, a short toast, and a cover when the app is in the
// background, so the app switcher never shows a balance or a phrase.
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { brand } from '../theme/index.js';
import { IconButton } from './Controls.js';
import { Mark } from './Logo.js';
import { PinPane } from './PinPane.js';
import { T } from './Text.js';

export function PinPrompt() {
  const w = useWallet();
  const t = useT();
  if (!w.prompt) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={() => w.answerPrompt(false)} statusBarTranslucent>
      <PinPane
        title={t('Enter your PIN')}
        sub={w.prompt.reason}
        onPin={async (pin) => {
          const r = await w.checkPin(pin);
          if (r.ok) w.answerPrompt(true);
          return r;
        }}
        top={<View style={{ alignItems: 'flex-end' }}><IconButton name="close" label={t('Cancel')} color={brand.paneText} bg={brand.pane2} onPress={() => w.answerPrompt(false)} /></View>}
      />
    </Modal>
  );
}

export function Toast() {
  const { toastText } = useWallet();
  const insets = useSafeAreaInsets();
  if (!toastText) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 90, alignItems: 'center' }}>
      <View style={{ paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999, backgroundColor: brand.pane }} accessibilityLiveRegion="polite">
        <T size={14} weight={500} color={brand.paneText}>{toastText}</T>
      </View>
    </View>
  );
}

export function PrivacyCover() {
  const { appState, status } = useWallet();
  if (appState === 'active' || status !== 'ready') return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: brand.pane, alignItems: 'center', justifyContent: 'center' }}>
      <Mark size={64} />
    </View>
  );
}

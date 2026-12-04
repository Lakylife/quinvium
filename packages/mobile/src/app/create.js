// Step 1 of a new wallet: 24 words to write on paper. Hidden until tapped, never copyable, no screenshots.
import { router } from 'expo-router';
import { usePrivateScreen } from '../platform/privacy.js';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { newPhrase } from '../core/wallet.js';
import { secureRandom } from '../platform/random.js';
import { useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { Button, Note } from '../ui/Controls.js';
import { Icon } from '../ui/Icon.js';
import { Screen } from '../ui/Screen.js';
import { T } from '../ui/Text.js';

export function WordGrid({ words, hidden }) {
  const { c } = useTheme();
  const rows = Math.ceil(words.length / 3);
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 12, gap: 8 }} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>
      {[0, 1, 2].map((col) => (
        <View key={col} style={{ flex: 1, gap: 4 }}>
          {Array.from({ length: rows }, (_, r) => {
            const i = col * rows + r;
            if (i >= words.length) return null;
            return (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, height: 32 }}>
                <T kind="mono" size={11} dim style={{ width: 18, textAlign: 'right' }}>{i + 1}</T>
                <T size={15} weight={500} color={hidden ? c.card2 : c.text} selectable={false}>{hidden ? '•••••' : words[i]}</T>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export default function Create() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  usePrivateScreen();
  const [phrase] = useState(() => {
    const d = w.getDraft();
    if (d?.phrase && !d.restored) return d.phrase;
    const p = newPhrase(secureRandom);
    w.setDraft({ phrase: p });
    return p;
  });
  const [shown, setShown] = useState(false);
  const words = phrase.split(' ');

  return (
    <Screen
      step={t('Step 1 of 3')}
      footer={(
        <>
          <Button title={t('I wrote them down')} disabled={!shown} onPress={() => router.push('/verify')} />
          <T size={12.5} dim center style={{ marginTop: 10 }}>{t('Next you confirm 3 of the words and set a PIN.')}</T>
        </>
      )}
    >
      <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 10 }}>
        <T kind="display" weight={600} size={26} style={{ lineHeight: 31, letterSpacing: -0.5 }} accessibilityRole="header">{t('Write down your recovery phrase')}</T>
        <T size={14} dim style={{ lineHeight: 21 }}>
          {t('These 24 words are your wallet. Write them on paper, in order, and keep them offline. Nobody can restore them for you: there is no company behind Quinvium.')}
        </T>
      </View>
      <View style={{ marginTop: 16, marginHorizontal: 20, borderRadius: 20, backgroundColor: c.panel, overflow: 'hidden' }}>
        <WordGrid words={words} hidden={!shown} />
        {!shown ? (
          <Pressable
            onPress={() => setShown(true)}
            accessibilityRole="button"
            accessibilityLabel={t('Tap to show the words')}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: c.panel }}
          >
            <Icon name="eye" size={26} color={c.text} />
            <T weight={600} size={15}>{t('Tap to show the words')}</T>
            <T size={12.5} dim>{t('Make sure nobody is watching your screen')}</T>
          </Pressable>
        ) : null}
      </View>
      <Note icon="warning" style={{ marginTop: 14, marginHorizontal: 20 }}>
        {t('Never type these words into a website or give them to anyone, including people who say they are from Quinvium.')}
      </Note>
    </Screen>
  );
}

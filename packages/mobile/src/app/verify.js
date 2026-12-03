// Step 2: three words from the paper, to be sure the copy is complete before the wallet depends on it.
import { Redirect, router } from 'expo-router';
import { usePrivateScreen } from '../platform/privacy.js';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { quizChoices, quizPositions } from '../core/wallet.js';
import { secureRandom } from '../platform/random.js';
import { useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { Button, Note } from '../ui/Controls.js';
import { Screen } from '../ui/Screen.js';
import { Label, T } from '../ui/Text.js';

export default function Verify() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  usePrivateScreen();
  const words = w.getDraft()?.phrase?.split(' ') ?? [];
  const [quiz] = useState(() => (words.length ? quizPositions(secureRandom, words.length).map((pos) => ({ pos, choices: quizChoices(words, pos, secureRandom) })) : []));
  const [answers, setAnswers] = useState({});
  if (!words.length) return <Redirect href="/welcome" />;
  const wrong = quiz.some((q) => answers[q.pos] && answers[q.pos] !== words[q.pos]);
  const done = quiz.every((q) => answers[q.pos] === words[q.pos]);

  return (
    <Screen step={t('Step 2 of 3')} footer={<Button title={t('Continue')} disabled={!done} onPress={() => router.push('/set-pin')} />}>
      <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 10 }}>
        <T kind="display" weight={600} size={26} style={{ lineHeight: 31, letterSpacing: -0.5 }} accessibilityRole="header">{t('Check your backup')}</T>
        <T size={14} dim style={{ lineHeight: 21 }}>{t('Pick the right word for each number from your paper. This shows the copy is complete.')}</T>
      </View>
      {quiz.map((q) => (
        <View key={q.pos} style={{ marginTop: 22, marginHorizontal: 20, gap: 10 }}>
          <Label>{t('Word #{n}', { n: q.pos + 1 })}</Label>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {q.choices.map((word) => {
              const picked = answers[q.pos] === word;
              const right = word === words[q.pos];
              const bg = picked ? (right ? c.soft : c.bad + '22') : c.panel;
              return (
                <Pressable
                  key={word}
                  onPress={() => setAnswers((a) => ({ ...a, [q.pos]: word }))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: picked }}
                  style={{ height: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: bg, justifyContent: 'center', borderWidth: picked ? 1.5 : 0, borderColor: right ? c.accent : c.bad }}
                >
                  <T size={15} weight={500}>{word}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {wrong ? (
        <Note tone="bad" icon="warning" style={{ marginTop: 22, marginHorizontal: 20 }}>
          {t('That is not the word on your paper. Check the paper, or go back and look at the words again.')}
        </Note>
      ) : null}
    </Screen>
  );
}

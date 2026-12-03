// Restoring a wallet from the recovery phrase of the Quinvium app or extension, or from one private key.
// The words are checked on the phone and never sent anywhere.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { usePrivateScreen } from '../platform/privacy.js';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { checkPhrase, cleanKey, isWord, suggestWords } from '../core/wallet.js';
import { useT, useTheme } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { Button, Field, Note, Tabs } from '../ui/Controls.js';
import { Screen } from '../ui/Screen.js';
import { T } from '../ui/Text.js';

const PRIVATE_INPUT = {
  autoComplete: 'off',
  importantForAutofill: 'no',
  textContentType: 'none',
  keyboardType: Platform.OS === 'android' ? 'visible-password' : 'default',
  contextMenuHidden: false,
};

export default function Restore() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  usePrivateScreen();
  const [mode, setMode] = useState('phrase');
  const [text, setText] = useState('');
  const [key, setKey] = useState('');
  const [keyError, setKeyError] = useState(null);

  const check = checkPhrase(text);
  const typing = text.length > 0 && !/\s$/.test(text);
  const last = typing ? check.words.at(-1) ?? '' : '';
  const suggestions = last && !(isWord(last) && suggestWords(last, 2).length === 1) ? suggestWords(last, 4) : [];
  const unknown = check.unknown.filter((i) => !(typing && i === check.words.length - 1));

  const pick = (word) => {
    const words = check.words.slice(0, -1);
    setText(`${[...words, word].join(' ')} `);
  };

  const paste = async () => {
    const clip = await Clipboard.getStringAsync().catch(() => '');
    if (clip) setText(`${clip.trim().toLowerCase().replace(/\s+/g, ' ')} `);
  };

  const next = () => {
    if (mode === 'phrase') {
      w.setDraft({ phrase: check.words.join(' '), restored: true });
      router.push('/set-pin');
      return;
    }
    try {
      w.setDraft({ key: cleanKey(key), restored: true });
      router.push('/set-pin');
    } catch {
      setKeyError(t('This is not a private key. It has 64 characters 0–9 and a–f.'));
    }
  };

  const status = check.valid
    ? t('{n} words · the phrase is complete', { n: check.count })
    : t('{n} of 24 words', { n: check.count });

  return (
    <Screen
      title={t('Restore a wallet')}
      footer={<Button title={t('Continue')} disabled={mode === 'phrase' ? !check.valid : key.trim().length < 64} onPress={next} />}
    >
      <Tabs
        style={{ marginHorizontal: 20, marginTop: 6 }}
        value={mode}
        onChange={setMode}
        options={[{ value: 'phrase', label: t('Recovery phrase') }, { value: 'key', label: t('Private key') }]}
      />
      {mode === 'phrase' ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 12 }}>
          <T size={14} dim style={{ lineHeight: 21 }}>{t('Type the 24 words from the Quinvium app or browser extension. Your accounts come back in the same order.')}</T>
          <Field
            value={text}
            onChangeText={setText}
            multiline
            placeholder={t('word word word …')}
            accessibilityLabel={t('Recovery phrase')}
            style={{ minHeight: 150, borderRadius: 18 }}
            inputStyle={{ fontSize: 16, lineHeight: 24 }}
            {...PRIVATE_INPUT}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T kind="mono" size={12} color={check.valid ? c.ok : c.dim}>{status}</T>
            <Pressable onPress={paste} accessibilityRole="button" style={{ height: 36, justifyContent: 'center', paddingHorizontal: 4 }}>
              <T weight={600} size={13.5} accent>{t('Paste')}</T>
            </Pressable>
          </View>
          {suggestions.length ? (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {suggestions.map((s) => (
                <Pressable key={s} onPress={() => pick(s)} accessibilityRole="button" style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: c.panel, justifyContent: 'center' }}>
                  <T weight={500} size={14}>{s}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
          {unknown.length ? (
            <T size={13} color={c.bad}>{t('Word {list} is not a recovery word. Check the spelling.', { list: unknown.map((i) => i + 1).join(', '), n: unknown.length })}</T>
          ) : !typing && check.count >= 12 && !check.valid && [12, 15, 18, 21, 24].includes(check.count) ? (
            <T size={13} color={c.bad}>{t('The words do not form a valid phrase. Check their order and spelling.')}</T>
          ) : null}
        </View>
      ) : (
        <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 12 }}>
          <T size={14} dim style={{ lineHeight: 21 }}>{t('Paste a private key (64 characters). It adds one account that is not covered by a recovery phrase, so keep a copy of the key.')}</T>
          <Field
            value={key}
            onChangeText={(v) => { setKey(v); setKeyError(null); }}
            multiline
            mono
            placeholder="0x…"
            accessibilityLabel={t('Private key')}
            style={{ minHeight: 100, borderRadius: 18 }}
            {...PRIVATE_INPUT}
          />
          {keyError ? <T size={13} color={c.bad}>{keyError}</T> : null}
        </View>
      )}
      <Note icon="shield" style={{ marginTop: 16, marginHorizontal: 20 }}>{t('The words are checked on this phone and never sent anywhere.')}</Note>
    </Screen>
  );
}

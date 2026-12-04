// The dark PIN screen: honeycomb, the mark, a title, dots and the keypad. Used to unlock, to set a PIN and to confirm.
import { useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../state/settings.js';
import { brand } from '../theme/index.js';
import { Brand } from './Logo.js';
import { PIN_DIGITS, PinDots, PinPad } from './PinPad.js';
import { Honeycomb } from './Shapes.js';
import { T } from './Text.js';

const waitText = (t, ms) => {
  const s = Math.ceil(ms / 1000);
  return s >= 60 ? t('Too many wrong PINs. Try again in {n} min.', { n: Math.ceil(s / 60) }) : t('Too many wrong PINs. Try again in {n} s.', { n: s });
};

/**
 * @param {object} p
 * @param {string} p.title
 * @param {string} [p.sub]
 * @param {(pin: string) => Promise<{ ok: boolean, wait?: number, left?: number, message?: string }>} p.onPin
 * @param {string} [p.bio] 'face' | 'fingerprint'
 * @param {() => void} [p.onBio]
 * @param {{ label: string, onPress?: () => void }} [p.link] the line under the keypad (plain text without onPress)
 * @param {React.ReactNode} [p.top] replaces the brand at the top (for example a close button)
 */
export function PinPane({ title, sub, onPin, bio, onBio, link, top, cells = 226 }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  const startWait = (ms) => {
    const until = Date.now() + ms;
    setWait(ms);
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      const left = until - Date.now();
      if (left <= 0) {
        clearInterval(timer.current);
        setWait(0);
        setError(null);
      } else setWait(left);
    }, 1000);
  };

  const change = async (next) => {
    setError(null);
    setPin(next);
    if (next.length !== PIN_DIGITS) return;
    setBusy(true);
    try {
      const r = await onPin(next);
      if (r?.ok) return;
      if (r?.wait > 0) startWait(r.wait);
      setError(r?.message ?? (r?.left > 0 ? t('Wrong PIN. {n} tries left before a pause.', { n: r.left }) : t('Wrong PIN')));
    } finally {
      setBusy(false);
      setPin('');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: brand.pane }}>
      <Honeycomb width={width} height={cells} seed={113412} />
      <View style={{ paddingTop: insets.top + 24, paddingHorizontal: 24 }}>{top ?? <Brand />}</View>
      <View style={{ flex: 1 }} />
      <View style={{ alignItems: 'center', paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 12) + 14 }}>
        <T kind="display" weight={600} size={26} color={brand.paneText} center style={{ letterSpacing: -0.5 }} accessibilityRole="header">{title}</T>
        {sub ? <T size={14} color={brand.paneDim} center style={{ marginTop: 6 }}>{sub}</T> : null}
        <View style={{ marginTop: 26 }}><PinDots length={pin.length} error={!!error && !pin.length} /></View>
        <T size={13} color={error ? '#f07070' : 'transparent'} center style={{ marginTop: 12, minHeight: 18 }} accessibilityLiveRegion="polite">
          {wait > 0 ? waitText(t, wait) : error ?? ' '}
        </T>
        <View style={{ marginTop: 14 }}>
          <PinPad value={pin} onChange={change} bio={bio} onBio={onBio} disabled={busy || wait > 0} />
        </View>
        {link?.onPress ? (
          <Pressable onPress={link.onPress} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', marginTop: 12 }}>
            <T size={13} color={brand.paneDim} center>{link.label}</T>
          </Pressable>
        ) : link ? (
          <View style={{ minHeight: 44, justifyContent: 'center', marginTop: 12 }}><T size={13} color={brand.paneDim} center>{link.label}</T></View>
        ) : <View style={{ height: 56 }} />}
      </View>
    </View>
  );
}

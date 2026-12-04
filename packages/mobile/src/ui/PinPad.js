// Six dots and a keypad on the dark pane. The key bottom left is Face ID / fingerprint when it is turned on.
import { Pressable, View } from 'react-native';
import { useT } from '../state/settings.js';
import { brand } from '../theme/index.js';
import { Icon } from './Icon.js';
import { T } from './Text.js';

export const PIN_DIGITS = 6;

export function PinDots({ length, error }) {
  const t = useT();
  return (
    <View accessible accessibilityLabel={t('{n} of 6 digits entered', { n: length })} style={{ flexDirection: 'row', gap: 14 }}>
      {Array.from({ length: PIN_DIGITS }, (_, i) => (
        <View key={i} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: error ? '#f07070' : i < length ? brand.honey : brand.pane3 }} />
      ))}
    </View>
  );
}

function Key({ label, onPress, children, plain, accessibilityLabel, disabled }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => ({
        width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', alignSelf: 'center',
        backgroundColor: plain ? 'transparent' : pressed ? brand.pane3 : brand.pane2, opacity: disabled ? 0.4 : 1,
      })}
    >
      {children ?? <T kind="display" weight={600} size={27} color={brand.paneText}>{label}</T>}
    </Pressable>
  );
}

/**
 * @param {object} p
 * @param {string} p.value digits typed so far
 * @param {(v: string) => void} p.onChange
 * @param {'face'|'fingerprint'|'iris'|null} [p.bio] shows the biometric key
 * @param {() => void} [p.onBio]
 */
export function PinPad({ value, onChange, bio, onBio, disabled }) {
  const t = useT();
  const press = (d) => { if (!disabled && value.length < PIN_DIGITS) onChange(value + d); };
  const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']];
  return (
    <View style={{ width: 300, gap: 12 }}>
      {rows.map((r) => (
        <View key={r.join('')} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14 }}>
          {r.map((d) => <Key key={d} label={d} onPress={() => press(d)} disabled={disabled} />)}
        </View>
      ))}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14 }}>
        {bio && onBio
          ? <Key plain onPress={onBio} accessibilityLabel={bio === 'face' ? t('Unlock with Face ID') : t('Unlock with fingerprint')} disabled={disabled}><Icon name={bio === 'face' ? 'face' : 'fingerprint'} size={30} color={brand.honey} /></Key>
          : <View style={{ width: 72 }} />}
        <Key label="0" onPress={() => press('0')} disabled={disabled} />
        <Key plain onPress={() => onChange(value.slice(0, -1))} accessibilityLabel={t('Delete')} disabled={disabled}><Icon name="backspace" size={26} color={brand.paneDim} /></Key>
      </View>
    </View>
  );
}

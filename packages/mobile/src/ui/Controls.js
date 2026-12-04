// Buttons, groups of rows, segmented switches and input fields.
import { ActivityIndicator, Platform, Pressable, Switch as RNSwitch, TextInput, View } from 'react-native';
import { useTheme } from '../state/settings.js';
import { brand, font } from '../theme/index.js';
import { Icon } from './Icon.js';
import { Label, T } from './Text.js';

/** primary: honey; secondary: a panel; pane: the dark secondary on dark screens; ghost: text only; danger: red text. */
export function Button({ title, onPress, kind = 'primary', icon, disabled, busy, style, height = 56, accessibilityLabel }) {
  const { c } = useTheme();
  const look = {
    primary: { bg: brand.honey, fg: brand.ink },
    secondary: { bg: c.panel, fg: c.text },
    pane: { bg: brand.pane2, fg: brand.paneText },
    ghost: { bg: 'transparent', fg: c.dim },
    danger: { bg: c.panel, fg: c.bad },
  }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [{
        height, borderRadius: 16, backgroundColor: look.bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
        opacity: disabled ? 0.45 : pressed ? 0.8 : 1, paddingHorizontal: 16,
      }, style]}
    >
      {busy ? <ActivityIndicator color={look.fg} /> : icon ? <Icon name={icon} size={20} color={look.fg} /> : null}
      <T weight={600} size={kind === 'ghost' ? 14 : 16} color={look.fg}>{title}</T>
    </Pressable>
  );
}

/** A round 44 pt icon button. */
export function IconButton({ name, onPress, label, color, bg, size = 44, iconSize = 20, style }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? 'transparent', opacity: pressed ? 0.6 : 1 }, style]}
    >
      <Icon name={name} size={iconSize} color={color ?? c.text} />
    </Pressable>
  );
}

export function Group({ label, children, style }) {
  const { c } = useTheme();
  return (
    <View style={style}>
      {label ? <Label style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 6 }}>{label}</Label> : null}
      <View style={{ marginHorizontal: 20, paddingHorizontal: 16, borderRadius: 18, backgroundColor: c.panel }}>{children}</View>
    </View>
  );
}

/** A row in a group: a label on the left, a value or control on the right. */
export function Row({ title, value, onPress, chevron, last, children, valueColor, accessibilityLabel }) {
  const { c } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 50, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      <T size={14.5} style={{ flexShrink: 1 }}>{title}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
        {children}
        {value !== undefined && value !== null ? <T size={14.5} color={valueColor ?? c.dim} lines={1} style={{ flexShrink: 1 }}>{value}</T> : null}
        {chevron ? <Icon name="chevronRight" size={16} color={valueColor ?? c.dim} /> : null}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {body}
    </Pressable>
  );
}

/** Small segments inside a row (Mainnet / Testnet, Light / Dark / Auto). */
export function Segments({ options, value, onChange }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            style={{ height: 30, paddingHorizontal: 10, borderRadius: 8, backgroundColor: on ? c.card2 : 'transparent', alignItems: 'center', justifyContent: 'center' }}
          >
            {o.render ? o.render(on) : <T size={12.5} weight={on ? 600 : 500} color={on ? c.text : c.dim}>{o.label}</T>}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Two big tabs on a grey track (Recovery phrase / Private key, Automatic / My own node). */
export function Tabs({ options, value, onChange, style }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 13, backgroundColor: c.card2 }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, height: 40, borderRadius: 10, backgroundColor: on ? c.panel : 'transparent', alignItems: 'center', justifyContent: 'center' }}
          >
            <T weight={600} size={14} color={on ? c.text : c.dim}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Switch({ value, onValueChange, label }) {
  const { c } = useTheme();
  return (
    <RNSwitch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={label}
      trackColor={{ false: c.card2, true: brand.honey }}
      thumbColor="#ffffff"
      ios_backgroundColor={c.card2}
    />
  );
}

/** A text field on a panel, with optional buttons on the right. */
export function Field({ value, onChangeText, placeholder, mono, big, right, multiline, inputRef, style, inputStyle, ...rest }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', gap: 4, minHeight: big ? 64 : 56, paddingLeft: big ? 16 : 14, paddingRight: 6, borderRadius: 14, backgroundColor: c.panel }, style]}>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.dim}
        multiline={multiline}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        style={[{
          flex: 1, minWidth: 0, color: c.text, paddingVertical: multiline ? 14 : 0,
          fontFamily: big ? font('display', 600) : mono ? font('mono', 500) : font('sans', 400),
          fontSize: big ? 28 : mono ? 13 : 15,
          ...(big ? { letterSpacing: -0.5 } : null),
          ...(multiline ? { textAlignVertical: 'top', alignSelf: 'stretch' } : null),
          ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null),
        }, inputStyle]}
        {...rest}
      />
      {right}
    </View>
  );
}

/** A tinted note: info (honey), warning or error. */
export function Note({ children, icon = 'info', tone = 'soft', style }) {
  const { c } = useTheme();
  const bg = tone === 'bad' ? (c.bad + '22') : c.soft;
  const fg = tone === 'bad' ? c.bad : c.accent;
  return (
    <View style={[{ flexDirection: 'row', gap: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: bg }, style]}>
      <Icon name={icon} size={18} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T size={13} style={{ lineHeight: 19.5 }}>{children}</T> : children}</View>
    </View>
  );
}

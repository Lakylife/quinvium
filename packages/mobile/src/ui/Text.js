// Text in the three type families of the design. `kind`: sans (default), display (Sora) or mono (IBM Plex Mono).
import { Text as RNText } from 'react-native';
import { useSettings, useTheme } from '../state/settings.js';
import { font } from '../theme/index.js';

export function T({ kind = 'sans', weight = 400, size = 15, color, dim, accent, upper, center, lines, style, children, ...rest }) {
  const { c } = useTheme();
  const { settings } = useSettings();
  const fg = color ?? (dim ? c.dim : accent ? c.accent : c.text);
  // Arabic letters join each other: spacing between letters would pull the words apart.
  const joined = settings.lang === 'ar';
  return (
    <RNText
      numberOfLines={lines}
      style={[{
        fontFamily: font(kind, weight), fontSize: size, color: fg,
        ...(upper ? { textTransform: 'uppercase', letterSpacing: size * 0.08 } : null),
        ...(center ? { textAlign: 'center' } : null),
      }, style, joined ? { letterSpacing: 0 } : null]}
      {...rest}
    >
      {children}
    </RNText>
  );
}

/** The small mono labels above groups: BALANCE, NETWORK FEE… */
export const Label = ({ children, style, color }) => (
  <T kind="mono" weight={500} size={10.5} dim upper color={color} style={style}>{children}</T>
);

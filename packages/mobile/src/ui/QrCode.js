// The receive code with the Quinvium tile in the middle (error correction H keeps it readable).
import { useMemo } from 'react';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { qrLayout } from '../core/qr.js';
import { MARK_PATH } from './Logo.js';

export function QrCode({ value, size = 230, label }) {
  const l = useMemo(() => qrLayout(value), [value]);
  const k = l.box / 64;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${l.size} ${l.size}`} accessibilityRole="image" accessibilityLabel={label}>
      <Rect width={l.size} height={l.size} fill="#ffffff" />
      <Path d={l.path} fill="#0b1622" />
      <Rect x={l.start - 0.6} y={l.start - 0.6} width={l.box + 1.2} height={l.box + 1.2} rx={1.4} fill="#ffffff" />
      <G transform={`translate(${l.start} ${l.start}) scale(${k})`}>
        <Rect width="64" height="64" rx="14.4" fill="#0B1622" />
        <Path d={MARK_PATH} fill="#FFCD02" transform="translate(7.13 7.13) scale(0.78)" />
      </G>
    </Svg>
  );
}

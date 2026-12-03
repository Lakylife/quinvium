// Hexagons of the Hive look: account avatars, activity icons, the honeycomb on dark screens and the block strip.
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';
import { avatarColors } from '../core/format.js';

const hexPoints = (w, h, inset = 0.03) => [
  [0.25 * w, inset * h], [0.75 * w, inset * h], [w, 0.5 * h], [0.75 * w, (1 - inset) * h], [0.25 * w, (1 - inset) * h], [0, 0.5 * h],
].map((p) => p.join(',')).join(' ');

let gradients = 0;

/** A hexagon with something centred on it. */
export function Hex({ size = 38, height, color, children, style }) {
  const h = height ?? size;
  return (
    <View style={[{ width: size, height: h, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Svg width={size} height={h} style={{ position: 'absolute' }} pointerEvents="none">
        <Polygon points={hexPoints(size, h)} fill={color} />
      </Svg>
      {/* A view of its own keeps the content above the hexagon on every platform (on the web, absolute comes first). */}
      <View>{children}</View>
    </View>
  );
}

/** The two-coloured hexagon of an account, the same colours as in the desktop app and the extension. */
export function Avatar({ address, size = 34, style }) {
  const [a, b] = avatarColors(address);
  const id = useMemo(() => `av${++gradients}`, []);
  return (
    <Svg width={size} height={size} style={style} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0.5" stopColor={a} />
          <Stop offset="0.5" stopColor={b} />
        </LinearGradient>
      </Defs>
      <Polygon points={hexPoints(size, size)} fill={`url(#${id})`} />
    </Svg>
  );
}

/** A stretched hexagon for one block in the strip on the home screen. */
export function BlockShape({ width, height = 36, color }) {
  const pts = [[0.12 * width, 0], [0.88 * width, 0], [width, height / 2], [0.88 * width, height], [0.12 * width, height], [0, height / 2]].map((p) => p.join(',')).join(' ');
  return (
    <Svg width={width} height={height} style={{ position: 'absolute' }} pointerEvents="none">
      <Polygon points={pts} fill={color} />
    </Svg>
  );
}

/** Honeycomb behind the dark screens (welcome, lock). Deterministic, so it does not jump between renders. */
export function Honeycomb({ width, height, seed = 52401 }) {
  const cells = useMemo(() => {
    let s = seed;
    const rnd = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const out = [];
    const cols = Math.ceil(width / 40.5) + 1;
    const rows = Math.ceil(height / 46.8) + 1;
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        const x = Math.round(-22 + col * 40.5);
        const y = Math.round(-24 + row * 46.8 + (col % 2 ? 23.4 : 0));
        const p = rnd();
        if (y + 43 > height) continue;
        const fill = p < 0.07 ? '#FFCD02' : p < 0.13 ? 'rgba(255, 205, 2, 0.55)' : p < 0.2 ? 'rgba(255, 205, 2, 0.22)' : '#15171a';
        out.push({ x, y, fill, key: `${col}-${row}` });
      }
    }
    return out;
  }, [width, height, seed]);
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      {cells.map((c) => (
        <Polygon key={c.key} points={[[c.x + 12.5, c.y], [c.x + 37.5, c.y], [c.x + 50, c.y + 21.5], [c.x + 37.5, c.y + 43], [c.x + 12.5, c.y + 43], [c.x, c.y + 21.5]].map((p) => p.join(',')).join(' ')} fill={c.fill} />
      ))}
    </Svg>
  );
}

export const Dot = ({ color, size = 7, style }) => <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;

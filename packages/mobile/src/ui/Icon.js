// Line icons drawn with react-native-svg, 24 × 24 like the design.
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const ICONS = {
  back: <Path d="m15 18-6-6 6-6" />,
  chevronDown: <Path d="m6 9 6 6 6-6" />,
  chevronRight: <Path d="m9 18 6-6-6-6" />,
  scan: <Path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />,
  // A gear with six teeth (drawn for this app): tips on a circle of radius 10, roots on 7.5.
  settings: <><Path d="M9.81 4.83L10.09 2.18A10 10 0 0 1 13.91 2.18L14.19 4.83A7.5 7.5 0 0 1 17.11 6.51L19.55 5.44A10 10 0 0 1 21.46 8.74L19.31 10.31A7.5 7.5 0 0 1 19.31 13.69L21.46 15.26A10 10 0 0 1 19.55 18.56L17.11 17.49A7.5 7.5 0 0 1 14.19 19.17L13.91 21.82A10 10 0 0 1 10.09 21.82L9.81 19.17A7.5 7.5 0 0 1 6.89 17.49L4.45 18.56A10 10 0 0 1 2.54 15.26L4.69 13.69A7.5 7.5 0 0 1 4.69 10.31L2.54 8.74A10 10 0 0 1 4.45 5.44L6.89 6.51A7.5 7.5 0 0 1 9.81 4.83Z" /><Circle cx="12" cy="12" r="3" /></>,
  send: <Path d="M7 17 17 7M8 7h9v9" />,
  receive: <Path d="M17 7 7 17M16 17H7V8" />,
  clock: <><Circle cx="12" cy="12" r="9" /><Path d="M12 7v5l3 2" /></>,
  copy: <><Rect x="9" y="9" width="11" height="11" rx="2" /><Path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>,
  paste: <><Rect x="8" y="3" width="8" height="4" rx="1" /><Path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" /></>,
  share: <Path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />,
  check: <Path d="M20 6 9 17l-5-5" />,
  close: <Path d="M18 6 6 18M6 6l12 12" />,
  info: <><Circle cx="12" cy="12" r="9" /><Path d="M12 16v-4M12 8h.01" /></>,
  warning: <Path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01" />,
  shield: <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  eye: <><Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><Circle cx="12" cy="12" r="3" /></>,
  face: <Path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M3 17v2a2 2 0 0 0 2 2h2M9 9v1M15 9v1M12 9v4h-1M9 16c1.5 1 4.5 1 6 0" />,
  fingerprint: <Path d="M12 10a2 2 0 0 0-2 2c0 1-.1 2.5-.3 4M14 13.1c0 2.4 0 6.4-1 8.9M17.3 21c.1-.6.4-2.3.5-3M2 12a10 10 0 0 1 18-6M2 16h.01M21.8 16c.2-2 .1-5.4 0-6M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .3-2M8.7 22c.2-.7.4-1.3.6-2M9 6.8a6 6 0 0 1 9 5.2v2" />,
  backspace: <Path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6" />,
  external: <Path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  refresh: <Path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />,
  lock: <><Rect x="4" y="11" width="16" height="10" rx="2" /><Path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  edit: <Path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  trash: <Path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />,
  node: <><Rect x="3" y="4" width="18" height="7" rx="1.5" /><Rect x="3" y="13" width="18" height="7" rx="1.5" /><Path d="M7 7.5h.01M7 16.5h.01" /></>,
  flash: <Path d="M13 2 3 14h9l-1 8 10-12h-9z" />,
  block: <Path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7zM3.5 7 12 11.5 20.5 7M12 11.5v10" />,
  globe: <><Circle cx="12" cy="12" r="9" /><Path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></>,
  bell: <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />,
  swap: <Path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4 4-4-4 4-4" />,
};

export function Icon({ name, size = 22, color = '#000', strokeWidth = 2, style }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style} pointerEvents="none">
      {ICONS[name] ?? null}
    </Svg>
  );
}

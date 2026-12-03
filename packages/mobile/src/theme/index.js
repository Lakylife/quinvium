// The Hive look of the desktop app: honey on black and white, Sora for headings, IBM Plex for text and numbers.
// Light is the default; dark is pure black.

export const brand = {
  honey: '#FFCD02',
  ink: '#101215',
  pane: '#0e0f11',
  pane2: '#1a1c20',
  pane3: '#26292e',
  paneText: '#f4f4f5',
  paneDim: '#9a9ea6',
  night: '#0B1622',
  pending: '#e0a030',
  green: '#3fd08f',
};

export const palettes = {
  light: {
    bg: '#e9ebee', panel: '#ffffff', card: '#eef0f2', card2: '#e3e6ea', line: '#dde1e5', text: '#101215', dim: '#5d6570',
    accent: '#765800', soft: '#fff4c2', ok: '#138a5c', bad: '#c23d3d', warn: '#9a6400', scrim: 'rgba(0, 0, 0, 0.5)',
  },
  dark: {
    bg: '#000000', panel: '#0c0c0d', card: '#151517', card2: '#1d1e21', line: '#1f2023', text: '#f2f2f3', dim: '#9b9ea5',
    accent: '#FFCD02', soft: '#221b00', ok: '#3fd08f', bad: '#f07070', warn: '#e0a030', scrim: 'rgba(0, 0, 0, 0.7)',
  },
};

/** Font families by role and weight, as loaded in the root layout. */
export const fonts = {
  display: { 400: 'Sora_400Regular', 600: 'Sora_600SemiBold' },
  sans: { 400: 'IBMPlexSans_400Regular', 500: 'IBMPlexSans_500Medium', 600: 'IBMPlexSans_600SemiBold' },
  mono: { 400: 'IBMPlexMono_400Regular', 500: 'IBMPlexMono_500Medium', 600: 'IBMPlexMono_600SemiBold' },
};

export const font = (kind = 'sans', weight = 400) => fonts[kind][weight] ?? fonts[kind][400];

// The receive code: error correction level H (30 % of the code can be lost) with the Quinvium mark covering about 6 % in
// the middle, the same as the browser extension. The screen draws the dark modules as one SVG path.
import QRCode from 'qrcode/lib/core/qrcode.js';

export const MARGIN = 2;
const MARK_SHARE = 0.24;   // side of the mark relative to the code

export function qrLayout(text) {
  const code = QRCode.create(String(text), { errorCorrectionLevel: 'H' });
  const n = code.modules.size;
  const box = Math.ceil(n * MARK_SHARE) | 1;   // odd, so it sits exactly in the middle
  const start = (n - box) / 2;
  const dark = (r, c) => !!code.modules.get(r, c);
  const inMark = (r, c) => r >= start && r < start + box && c >= start && c < start + box;
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (dark(r, c) && !inMark(r, c)) path += `M${c + MARGIN} ${r + MARGIN}h1v1h-1z`;
  }
  return { n, size: n + MARGIN * 2, box, start: start + MARGIN, path, dark, inMark };
}

/**
 * Gray pixels of the code as a camera sees it, with the mark area filled (`fill` 0 = black, 255 = white).
 * Only for tests: the code is checked by decoding these pixels.
 */
export function qrPixels(text, scale = 6, fill = 0) {
  const { n, size, dark, inMark } = qrLayout(text);
  const px = size * scale;
  const data = new Uint8ClampedArray(px * px * 4).fill(255);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = inMark(r, c) ? fill : dark(r, c) ? 0 : 255;
      if (v === 255) continue;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const i = (((r + MARGIN) * scale + y) * px + (c + MARGIN) * scale + x) * 4;
          data[i] = data[i + 1] = data[i + 2] = v;
        }
      }
    }
  }
  return { data, width: px, height: px };
}

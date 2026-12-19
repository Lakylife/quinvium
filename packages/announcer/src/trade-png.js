// The trade card (src/trade-card.js) as a PNG, made in memory with resvg (WebAssembly). Nothing is written to a disk or to
// the Worker's storage: the bytes go out with the Telegram and Discord message and are dropped right after.
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { tradeCardSvg } from './trade-card.js';

let ready = null;

/**
 * A function that turns a completed trade into { data, name, type }. `wasm` is resvg's WebAssembly (a compiled module in the
 * Worker, the file's bytes on a server) and `fonts` the TTF files of assets/fonts (resvg reads no WOFF2 and no system fonts).
 */
export function pngRenderer({ wasm, fonts }) {
  const buffers = fonts.map((f) => new Uint8Array(f));
  return async (d) => {
    ready ??= initWasm(wasm).catch((e) => { ready = null; throw e; });
    await ready;
    const svg = new Resvg(tradeCardSvg(d), { font: { fontBuffers: buffers, loadSystemFonts: false, defaultFontFamily: 'Sora' } });
    try {
      return { data: svg.render().asPng(), name: `quinvium-p2p-trade-${d.id}.png`, type: 'image/png' };
    } finally {
      svg.free?.();
    }
  };
}

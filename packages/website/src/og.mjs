// Creates src/og.png (social preview 1200×630) and src/apple-touch-icon.png (180×180). Needs Playwright.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const logo = readFileSync(join(here, 'logo.svg'), 'utf8');
const mark = 'M26.33 36.92L28.75 39.63L37.24 48.48L46.52 58.68L58.57 58.68L46.87 45.48L40.38 38.28L39.46 37.49L38.88 37.14L38.03 36.92L30.54 36.92L30.47 36.85L30.32 36.92L28.9 36.92L28.83 36.85L28.68 36.92ZM32.39 2.75L30.75 2.75L30.04 2.89L29.04 3.18L28.04 3.68L18.55 9.88L8.64 16.59L7.71 17.23L7.21 17.8L6.57 18.66L5.78 20.16L5.64 20.73L5.43 21.8L5.43 42.42L5.71 43.99L6.35 45.55L6.99 46.41L8.28 47.7L15.34 52.4L27.4 60.39L28.54 60.96L29.9 61.25L32.04 61.18L32.89 60.96L34.1 60.39L41.31 55.19L35.82 49.05L35.6 49.12L32.61 51.26L31.82 51.69L31.46 51.83L30.47 51.83L29.61 51.48L21.26 45.77L15.98 42.27L15.27 41.49L14.84 40.63L14.56 39.56L14.56 25.15L14.7 24.51L15.06 23.65L15.34 23.3L16.2 22.44L26.33 15.73L30.39 13.02L31.39 12.74L31.82 12.74L32.61 12.95L34.89 14.38L38.6 16.95L46.09 21.94L47.37 23.08L47.73 23.8L47.94 24.87L47.94 40.2L47.73 41.42L47.37 42.13L46.52 42.92L51.94 48.98L52.08 49.19L52.23 49.19L54.51 47.62L55.36 46.98L55.94 46.41L56.86 44.98L57.15 44.2L57.43 42.7L57.43 21.8L57.22 20.59L56.93 19.66L56.36 18.59L55.79 17.8L54.94 16.95L53.22 15.73L38.88 6.1L34.68 3.46L33.82 3.04Z';
// The social preview in the site's look: the yellow of the home page, the headline and the miniature mine on a graphics card.
const data = (f, type) => `data:${type};base64,${readFileSync(join(here, f)).toString('base64')}`;
const og = `<html><head><style>
@font-face { font-family: Instrument; src: url(${data('fonts/instrument-sans-latin.woff2', 'font/woff2')}) format('woff2'); font-weight: 400 700; }
@font-face { font-family: Geist Mono; src: url(${data('fonts/geist-mono-latin.woff2', 'font/woff2')}) format('woff2'); }
body { margin: 0; width: 1200px; height: 630px; background: #ffcd02; color: #0b0c0e; font-family: Instrument, Arial, sans-serif; overflow: hidden; position: relative; }
.t { position: absolute; left: 72px; top: 64px; }
.k { display: flex; align-items: center; gap: 14px; font: 500 22px "Geist Mono", ui-monospace, monospace; letter-spacing: 1px; margin-bottom: 30px; }
.k svg { width: 40px; height: 40px; }
h1 { margin: 0 0 22px; font-size: 74px; font-weight: 700; letter-spacing: -0.045em; line-height: 0.98; }
p { margin: 0; font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
img { position: absolute; right: -215px; bottom: -48px; width: 1180px; }
</style></head><body>
<img src="${data('img/hero_day.webp', 'image/webp')}" alt="">
<div class="t"><div class="k">${logo.replace('width="64" height="64"', '')}QUINVIUM · QU</div>
<h1>The blockchain mined<br>on graphics cards</h1>
<p>Proof of work · Full EVM · No premine, no owner</p></div>
</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(og); await p.waitForTimeout(300); await p.screenshot({ path: join(here, 'og.png') });
await p.setViewportSize({ width: 180, height: 180 });
await p.setContent(`<html><body style="margin:0;background:#0b1622">${logo.replace('width="64" height="64"', 'width="180" height="180"')}</body></html>`);
await p.screenshot({ path: join(here, 'apple-touch-icon.png') });
await b.close();
console.log('og.png a apple-touch-icon.png hotové');

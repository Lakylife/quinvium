// Copies the code the browser shares with the Quinvium Wallet extension and the Quinvium app into src/vendor, which is
// not in git: the wallet and its translations, the app's fonts and its icon. npm start runs it first.
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const packages = join(here, '..', '..');
const vendor = join(here, '..', 'src', 'vendor');

export const WALLET_FILES = ['background.js', 'popup.js', 'popup.css', 'i18n.js', 'qrcode.js', 'jsqr.js', 'jsqr.js.LICENSE.txt', 'qr-tools.js', 'quinvium-symbol.ttf', 'ethers.umd.min.js'];

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('prepare.mjs')) {
  rmSync(vendor, { recursive: true, force: true });   // nothing from an older copy may stay
  mkdirSync(join(vendor, 'wallet'), { recursive: true });
  for (const f of WALLET_FILES) copyFileSync(join(packages, 'extension', f), join(vendor, 'wallet', f));
  mkdirSync(join(vendor, 'fonts'), { recursive: true });
  const fonts = join(packages, 'desktop', 'src', 'renderer', 'fonts');
  for (const f of readdirSync(fonts)) copyFileSync(join(fonts, f), join(vendor, 'fonts', f));
  copyFileSync(join(packages, 'desktop', 'assets', 'icon.png'), join(vendor, 'icon.png'));
  console.log('Copied the shared wallet, fonts and icon to src/vendor');
}

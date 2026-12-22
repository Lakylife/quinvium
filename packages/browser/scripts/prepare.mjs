// Copies the code the browser shares with the Quinvium Wallet extension and the Quinvium app into src/vendor, which is
// not in git: the wallet and its translations, the Explorer's P2P page and the app's fonts. The browser has its own icon (src/assets, build/).
// npm start and scripts/package.mjs run it first.
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const packages = join(here, '..', '..');
const vendor = join(here, '..', 'src', 'vendor');

export const WALLET_FILES = ['background.js', 'p2p-wallet.js', 'safety.js', 'popup.js', 'popup.css', 'i18n.js', 'qrcode.js', 'jsqr.js', 'jsqr.js.LICENSE.txt', 'qr-tools.js', 'p2p-alerts.js', 'quinvium-symbol.ttf', 'ethers.umd.min.js'];

// What the Explorer's index.html and its P2P page load. config.js is the browser's own (src/pages/assets/p2p-config.js).
export const P2P_FILES = ['index.html', 'app.js', 'styles.css', 'contracts.json', 'deployments.json', 'docs.js', 'ethers.umd.min.js', 'i18n.js', 'i18n-more.js', 'p2p-alerts.js', 'profiles.js', 'qrcode.js', 'coin.svg', 'logo.svg', 'quinvium-symbol.ttf'];

export function prepare() {
  rmSync(vendor, { recursive: true, force: true });   // nothing from an older copy may stay
  mkdirSync(join(vendor, 'wallet'), { recursive: true });
  for (const f of WALLET_FILES) copyFileSync(join(packages, 'extension', f), join(vendor, 'wallet', f));
  const explorer = join(packages, 'explorer', 'public');
  mkdirSync(join(vendor, 'p2p', 'fonts'), { recursive: true });
  for (const f of P2P_FILES) copyFileSync(join(explorer, f), join(vendor, 'p2p', f));
  for (const f of readdirSync(join(explorer, 'fonts'))) copyFileSync(join(explorer, 'fonts', f), join(vendor, 'p2p', 'fonts', f));
  mkdirSync(join(vendor, 'fonts'), { recursive: true });
  const fonts = join(packages, 'desktop', 'src', 'renderer', 'fonts');
  for (const f of readdirSync(fonts)) copyFileSync(join(fonts, f), join(vendor, 'fonts', f));
  console.log('Copied the shared wallet, P2P page and fonts to src/vendor');
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('prepare.mjs')) prepare();

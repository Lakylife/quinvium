#!/bin/bash
# Builds all Windows packages into the release/ folder. Requires Node 24, Rust and mingw-w64.
set -euo pipefail
# Rust from rustup (has the x86_64-pc-windows-gnu target) before Rust from Homebrew, which does not.
[ -d "$HOME/.cargo/bin" ] && export PATH="$HOME/.cargo/bin:$PATH"
# Source paths in binaries without the user name (Rust panic messages), see release 2.14.0.
export RUSTFLAGS="--remap-path-prefix=$HOME=/build ${RUSTFLAGS:-}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/release"
# Leave pending and finalized releases intact, including packages from other build hosts.
if [ -e "$OUT" ] && [ -n "$(ls -A "$OUT")" ]; then
  echo "Move the existing release/ staging directory aside before building a new release." >&2
  exit 1
fi
WORK="$(mktemp -d)"
VERSION="$(node -p "require('$ROOT/packages/desktop/package.json').version")"
FUSE=NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
NODE_VERSION="v$(node -p 'process.versions.node')"
trap 'rm -rf "$WORK"' EXIT

echo "== Contracts"
(cd "$ROOT/packages/contracts" && node build.js >/dev/null)

echo "== Miner for Windows"
(cd "$ROOT/packages/miner" && cargo build --release --target x86_64-pc-windows-gnu 2>&1 | tail -1)

echo "== Node in one file and the app files"
(cd "$ROOT/packages/desktop" && node scripts/prepare.mjs win | tail -1)

echo "== App for Windows"
rm -rf "$ROOT/packages/desktop/release"
(cd "$ROOT/packages/desktop" && npx electron-builder --win --x64 --publish never 2>&1 | tail -2)

echo "== Standalone node for Windows"
cd "$WORK"
curl -fsS -o node.exe "https://nodejs.org/dist/$NODE_VERSION/win-x64/node.exe"
EXPECTED="$(curl -fsS "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" | awk '$2 == "win-x64/node.exe" {print $1}')"
ACTUAL="$(shasum -a 256 node.exe | awk '{print $1}')"
[ "$EXPECTED" = "$ACTUAL" ] || { echo "The checksum of node.exe does not match"; exit 1; }
cp "$ROOT/packages/desktop/build/quintium-node.cjs" "$ROOT/packages/desktop/build/vm-worker.cjs" .
cat > sea.json <<'JSON'
{ "main": "quintium-node.cjs", "output": "sea.blob", "disableExperimentalSEAWarning": true, "useSnapshot": false, "useCodeCache": false, "assets": { "vm-worker.cjs": "vm-worker.cjs" } }
JSON
node --experimental-sea-config sea.json >/dev/null
"$ROOT/node_modules/.bin/postject" node.exe NODE_SEA_BLOB sea.blob --sentinel-fuse "$FUSE" >/dev/null

echo "== Packages"
mkdir -p "$OUT" "$WORK/quintium"
mv node.exe "$WORK/quintium/quintium-node.exe"
cp "$ROOT/packages/miner/target/x86_64-pc-windows-gnu/release/quintium-miner.exe" "$WORK/quintium/"
cp -R "$ROOT/packages/explorer/public" "$WORK/quintium/explorer"
cp "$ROOT"/scripts/windows/* "$WORK/quintium/"
(cd "$WORK" && zip -qr "$OUT/Quinvium-Node-Miner-$VERSION-Windows-x64.zip" quintium)
# The node alone, without the miner (antivirus programs flag miners): the file winget installs (Quinvium.Node,
# scripts/winget-manifest.mjs). winget puts this folder on PATH, so the command is quinvium-node and the Explorer is found next to it.
mkdir -p "$WORK/quinvium-node"
cp "$WORK/quintium/quintium-node.exe" "$WORK/quinvium-node/quinvium-node.exe"
cp -R "$ROOT/packages/explorer/public" "$WORK/quinvium-node/explorer"
cp "$ROOT/scripts/windows-node/README.txt" "$WORK/quinvium-node/"
for f in start-node-mainnet.bat start-node-testnet.bat quinvium.cmd; do
  sed 's/quintium-node\.exe/quinvium-node.exe/g' "$ROOT/scripts/windows/$f" > "$WORK/quinvium-node/$f"
done
(cd "$WORK" && zip -qr "$OUT/Quinvium-Node-$VERSION-Windows-x64.zip" quinvium-node)
cp "$ROOT/packages/desktop/release/Quinvium-$VERSION-Windows-x64.exe" "$ROOT/packages/desktop/release/Quinvium-$VERSION-Windows-x64.zip" "$OUT/"
(cd "$ROOT/packages/extension" && zip -qr "$OUT/Quinvium-Wallet-Chrome-$VERSION.zip" manifest.json background.js content.js inpage.js popup.html popup.css mobile.css fonts qrcode.js jsqr.js jsqr.js.LICENSE.txt qr-tools.js safety.js chain-crypto.js chain-crypto.js.LICENSE.txt other-chains.js quinvium-symbol.ttf popup.js i18n.js ethers.umd.min.js icons/16.png icons/48.png icons/128.png)
# macOS and the portable source archive come from separate steps. Never publish a partial fingerprint.
echo "Staging only. Add the portable node archive and macOS package, then run:"
echo "  node scripts/release-files.mjs create release"
echo "See docs/RELEASING.md for platform verification and approvals."
ls -la "$OUT"

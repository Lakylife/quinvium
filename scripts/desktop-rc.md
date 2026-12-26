# Local desktop packaging on an Intel Mac

Use this for an unsigned local inspection build from a trusted Git checkout. It never quits a running app, replaces an installation, launches the result, signs code or publishes artifacts. The existing `install-mac.sh` performs installation and launch, so the inspection workflow does not invoke it.

## Inputs

Use a reviewed commit with clean build inputs, Node 24 x64, matching workspace dependencies, Xcode command line tools, Rust and the cached dependencies in the miner lockfile. The unpacked Intel Electron distribution must already be in `node_modules/electron/dist`. A dependency install that skipped lifecycle scripts may have only the Electron package metadata.

The release version must agree in the node's exported version, desktop package, desktop lock entry, embedded CLI package and extension manifest. For a 2.21.1 candidate, update these inputs together before packaging. The miner and the workspace root use separate version numbers.

## Build and inspect

Run these commands from the repository root. Only the last command starts a build. Pick a new folder under an existing parent outside the checkout, Applications and your user Library.

```sh
node --test scripts/desktop-rc.test.mjs
node scripts/desktop-rc.mjs --check
node scripts/desktop-rc.mjs --out "$HOME/Quinvium-inspection-2.21.1"
```

The check reports the actual source version and commit. It verifies local runtime metadata and architecture. It does not test the Rust cache, compile the code or confirm that macOS will launch it. The folder name cannot change the version.

Packaging extracts the committed inputs to a unique scratch directory, links the installed dependencies and builds the miner with Cargo frozen. It prepares the wallet, embedded node and workers, then uses electron-builder with a local runtime and publication disabled. The script checks the app ID, version, executable architectures and required resources before moving `Quinvium.app` into the new folder. It only removes its own scratch directory. On failure an empty output folder may remain. Use a fresh name on retry.

**Keep the app closed during inspection.** This is the normal Quinvium launcher. Opening it directly can use the existing Aether profile, wallet and mainnet. For interactive testing use a separate disposable macOS account or an isolated test machine with no real wallet or funds. The existing desktop test harness uses its own profile and ports. No network isolation is implied by the packaging command.

## Release boundary

This workflow produces an unsigned app directory. It does not create an official release ZIP. Windows packaging in `scripts/release.sh` edits the launcher metadata before distribution. The default desktop configuration leaves Windows signing disabled and macOS identity unset. Follow [the native signing and verification steps](../docs/RELEASING.md) on dedicated hosts before creating any final archives or checksums. The existing `release-platform.mjs` verifies the expected identity after signing. No keys belong in this checkout.

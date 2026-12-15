# Recording a release on the chain

The app downloads a new version only when three places agree:

1. `SHA256SUMS.txt` attached to the GitHub release,
2. the same list on quinvium.com (`/downloads/<version>/SHA256SUMS.txt`),
3. a record of the SHA-256 of the GitHub `SHA256SUMS.txt` in the Notary system contract
   (`0xae00000000000000000000000000000000000001`) made by a release address listed in
   `RELEASE_NOTARIES` in `packages/desktop/src/release-check.cjs`.

GitHub and quinvium.com hang on the same GitHub account. The release address is a separate key that never touches GitHub
or the build computer, so someone who takes over the account still cannot get a forged installer past the app.
The app reads the record from its own node; no outside server has a say. Releases up to and including the version in
`ONCHAIN_AFTER` were published before this check and are not asked for it.

## Steps after publishing a release

1. Upload `SHA256SUMS.txt` to GitHub exactly as `scripts/release.sh` wrote it. The script prints its fingerprint as
   `== Chain record: SHA-256 of SHA256SUMS.txt = 0x…`.
2. Open https://explorer.quinvium.com, Apps → Notary → Record.
3. Choose the file `SHA256SUMS.txt` (or paste the fingerprint), note `Quinvium <version> SHA256SUMS`.
4. Connect the wallet with the release address and confirm. The fee is a fraction of a cent.
5. Check with Notary → Verify: status Valid, recorded by the release address.

Until the record is in a block, the app says that the release is not confirmed on the chain yet and opens nothing.

## A bad release

If a published file turns out to be wrong or the account was abused, the release address revokes the record
(Notary → Revoke). Every app then refuses to open that download and tells the user not to install it.

## The release key

- A separate address used for nothing else, with its recovery phrase kept offline.
- A small balance for fees (about 0.1 QU lasts for years).
- Adding or replacing an address is a change of `RELEASE_NOTARIES` in a pull request and reaches users with the next
  version, so a new key is trusted only by apps that already trust the code that names it.

# npm and winget

The node alone is published in two more places. Both take the files of a release; neither has its own version.

## npm: `quinvium-node`

`scripts/npm-node.mjs` builds the package into `dist/npm-node` (the node's `src`, the Explorer in `src/explorer`,
`site-manifest.json`, and `npm-shrinkwrap.json` cut from the repository's `package-lock.json`). Every pull request
packs it, installs the packed file into an empty folder and starts a mainnet node from it (`.github/workflows/npm.yml`).

A release tag `vX.Y.Z` publishes it from the workflow through npm trusted publishing: GitHub proves to npm which
repository and workflow is asking, so no npm token is stored anywhere, and npm shows provenance (the commit and the
workflow run) on the package page. A version already on npm is skipped.

One-time setup by the owner of the npm account (2FA stays with them):

1. The first version is published by hand, because trusted publishing can only be set up on a package that exists:
   `git pull && node scripts/npm-node.mjs && npm login && npm publish ./dist/npm-node --access public`.
2. On npmjs.com: the package → Settings → Trusted publishing → GitHub Actions: organization or user `Lakylife`,
   repository `quinvium`, workflow filename `npm.yml`, no environment. A new trusted publisher that has not published
   within 48 hours expires and has to be added again, so set it up shortly before a release.
3. Optionally, in the same settings: "Require two-factor authentication and disallow tokens", so only the workflow and
   the owner with 2FA can publish.

## winget: `Quinvium.Node`

`scripts/release.sh` builds `Quinvium-Node-X.Y.Z-Windows-x64.zip`: the one-file node `quinvium-node.exe`, the Explorer,
`quinvium.cmd` and start scripts, without the miner. winget installs this zip and puts its folder on PATH, so
`quinvium-node` and `quinvium` work in a new terminal.

After the release is published:

1. `node scripts/winget-manifest.mjs X.Y.Z --date YYYY-MM-DD` reads the hash from the release's `SHA256SUMS.txt` and
   writes `dist/winget/manifests/q/Quinvium/Node/X.Y.Z/` (three YAML files).
2. Copy that folder into a fork of https://github.com/microsoft/winget-pkgs at the same path and open a pull request.
   Microsoft's checks install the package in a clean Windows; a moderator merges it, usually within days.
   On Windows, `winget validate <folder>` and `winget install --manifest <folder>` check it beforehand.
3. Later versions are the same three files with a new version, URL and hash.

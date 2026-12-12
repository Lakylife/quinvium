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

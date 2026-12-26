# Windows testnet update handoff

The desktop still requires its embedded Ed25519 update key. A new key requires a separately reviewed client trust change and a trusted rollout first. Without the matching offline key, stop after review. Keep update, platform, Notary and reviewer credentials separate. These commands do not change mainnet policy or publish anything.

Use Node 24 and a separately authenticated checkout on each host. Never run tools from the transfer medium.

1. On a clean Windows cross-build host with the project's build dependencies, use the desktop version from the approved checkout and a fresh private output directory outside the checkout and all web roots. Append `--with-exe` only if required for the existing test feed.

   ```sh
   node scripts/publish-update.mjs build "$VERSION" "$INPUT" "$NOTES"
   ```

2. Have reviewers verify the build provenance, inner app version, archive contents, platform, notes and exact checksums. Obtain the approved SHA-256 of the entire `manifest.json` independently as `APPROVED` (64 lowercase hex digits). The value printed by the builder alone cannot authenticate its own output. Transfer only the unsigned manifest and ZIP to the offline host.

3. On the disconnected host, inspect the manifest and verify the ZIP before signing. With OpenSSL 3 installed, `KEY` is the path to the dedicated offline Ed25519 key. Use a new path for `RAW`. A hardware signer can instead sign the exact manifest bytes directly using Ed25519 and produce the same 64 raw bytes.

   ```sh
   node scripts/offline-update.mjs review "$INPUT" "$APPROVED"
   node scripts/offline-update.mjs sign "$INPUT" "$APPROVED" "$KEY" "$RAW"
   ```

4. Return only the raw signature. On the publication host use the original unsigned input, independently approved digest and a fresh private output directory.

   ```sh
   node scripts/offline-update.mjs stage "$INPUT" "$APPROVED" "$RAW" "$OUTPUT"
   ```

   On success the folder contains the ZIP, `manifest.json` and the Base64 `manifest.sig` expected by the existing Windows updater. Discard incomplete outputs on error. Test the package and rollback on isolated testnet machines before any separate manual release decision. Never serve a work folder directly.

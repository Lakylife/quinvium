# Quinvium Wallet for iOS and Android

A wallet for Quinvium on the phone: create or restore a wallet, send and receive QU, see tokens and activity. It does not
mine. One codebase for iPhone and Android, written with React Native and [Expo](https://expo.dev).

The wallet uses the same recovery phrase and the same accounts (`m/44'/60'/0'/0/n`) as the Quinvium app and the browser
extension, so a phrase restored here shows the same accounts in the same order.

## What it does

- A new wallet with a 24-word recovery phrase, a check of three words, and a 6-digit PIN.
- Restore from a recovery phrase (12–24 words) or from one private key.
- Send QU with three fee levels (slow, normal, fast), a review before signing, and Face ID, fingerprint or the PIN to
  confirm. A payment that waits too long can be sped up or cancelled.
- Receive with a QR code and the address in groups of four characters; scan QR codes and `quinvium:` / `ethereum:`
  payment links.
- Activity: payments, token transfers, pool payouts and mining rewards per day, ten at a time ("Show more" or scrolling
  to the end shows the next ten).
- The coin and each token have their own page: balance, totals from the node's index, and their activity. A token shows
  its contract address and decimals.
- The latest blocks open a block page: miner, reward, fees, space used and the block's transactions, with the previous
  and next block.
- The P2P market of QU for USDT on BNB Chain, read only: the last price and the last 24 hours, the open offers to sell
  and to buy, completed trades, and the account's own trades with the next step and its open offers. Trading itself is
  done in the Quinvium Explorer (P2P), which keeps the buyer's secret in the browser; the wallet opens it. The buyer's
  USDT lock is read from BNB Chain's public endpoints.
- More accounts from the same phrase, with names kept on the phone.
- Nodes: the node with the newest Quinvium release first, then the network's node; community nodes when it does not
  answer or runs an older release, or only a node of your own.
- About: what Quinvium is, its rules (chain ID, block time, reward, halving, supply cap), the latest block and the node
  in use with its version, and what this wallet is (keys, nodes, privacy, license).
- English (default), Czech, German, Spanish, French, Japanese, Chinese and Arabic; light and dark look, amounts as QU or
  with the Quinvium sign. The layout stays left to right in Arabic too.

## Security

- Keys never leave the phone. The recovery phrase and keys are in the iOS Keychain or the Android Keystore
  (`expo-secure-store`, readable only while the phone is unlocked, never in a backup or on another phone). Android
  backups of the app are turned off.
- The PIN is stored only as a salted PBKDF2-SHA256 hash. After five wrong PINs the wallet waits (30 s up to 1 hour).
- Face ID or fingerprint is optional and the PIN always works.
- The wallet locks after leaving the app (at once up to 1 hour, 5 minutes by default) and covers its screen in the app
  switcher.
- Screens with the recovery phrase or a private key block screenshots and screen recording. The phrase is never copied
  to the clipboard.
- A reinstalled app starts empty (the iOS Keychain would otherwise keep the old wallet).
- A node is used only when it shows chain ID 52401 and the Quinvium genesis block. The node with the newest release comes
  first (`web3_clientVersion`, counted only up to the newest release named in the website's `nodes.json`). While the
  network's own node answers, a community node replaces it only when it runs a newer release, shows the same settled
  block and is not behind it; otherwise community nodes are used only when the network's own node does not answer, and a
  node on another branch than the others is skipped. A node can at worst refuse a payment or show wrong data: signing
  happens on the phone.

## Try it on a phone

You need Node.js 22 or newer on the computer.

```bash
cd packages/mobile
npm ci
npx expo start
```

Then, depending on the phone:

- **Expo Go**, the quickest way. It needs Expo Go for SDK 58: from the App Store or Google Play once the store version
  supports SDK 58, or for Android straight from [expo.dev/go](https://expo.dev/go). Scan the QR code from the terminal
  with the Camera app on an iPhone, or in Expo Go on Android. The phone and the computer must be on the same Wi-Fi;
  otherwise start with `npx expo start --tunnel`.
- **iOS Simulator** on a Mac: press `i` in the terminal and Expo installs the right Expo Go in the simulator.
- **The wallet itself** on a connected phone: `npx expo run:ios --device` (macOS with Xcode; a free Apple ID is enough
  for your own iPhone, Xcode then has to install the app again after 7 days) or `npx expo run:android --device`.

Expo Go is for trying the app. It runs every Expo project in one shared app, so keep only small amounts in a wallet made
there. Face ID works only in the wallet's own build; in Expo Go the PIN works, and the fingerprint on Android.

## Publishing

The native projects are generated from `app.json` and are not kept in the repository. Publishing needs a developer
account in each store: the Apple Developer Program (99 USD a year; the App Store accepts wallets only from accounts of
organizations) and Google Play (25 USD once). The app identifier is `com.quinvium.wallet` on both platforms. Signing
keys never go into the repository.

### Google Play

The Android build is made with [EAS Build](https://docs.expo.dev/build/introduction/) (`eas.json`). Google Play signs
the app it delivers (Play App Signing); EAS keeps the upload key, so it never sits on a computer or in the repository.

```bash
cd packages/mobile
npx eas-cli login                                # a free Expo account
npx eas-cli init                                 # once: links the project and writes extra.eas.projectId to app.json
npx eas-cli build -p android --profile production   # a signed .aab for Google Play (versionCode counts up by itself)
npx eas-cli build -p android --profile preview      # an .apk to install on a phone directly
```

The first `.aab` is uploaded by hand in Play Console (Test and release → Closed testing). Later builds can go there with
`npx eas-cli submit -p android --profile production`, which needs a Google service account key; it lands as a draft on
the closed testing track (`alpha`).

What Play Console asks for:

- Privacy policy: https://quinvium.com/privacy/
- App content → Financial features: *Cryptocurrency wallet*, and "my app is a non-custodial software wallet". The wallet
  holds no funds for anyone and the P2P market in the app is read only; trading happens in the Explorer.
- Data safety: nothing is collected or shared. Keys stay on the phone, there are no accounts, analytics or crash reports;
  nodes only answer requests and the camera reads QR codes on the phone.
- Permissions in the build: internet, camera (QR codes) and biometrics. Storage, overlay and microphone permissions are
  blocked in `app.json`.
- A new personal developer account must run a closed test with at least 12 testers for 14 days in a row before it can
  publish to everyone.

## Tests

```bash
npm test         # wallet, amounts, dates, payment links, fees, PIN, QR codes, nodes, blocks, transfers, activity, P2P, translations
npm run bundle   # builds the iOS and Android bundles, so a broken import shows up before a release
```

The wallet logic in `src/core` has no React in it and is tested with Node against fake nodes (`test/fake-chain.mjs`).
The test vectors are the public Hardhat test accounts.

## Code

| Folder | What is in it |
|---|---|
| `src/core` | Wallet logic: phrase and accounts, amounts, payment links, fees, transfers, activity, the P2P market, node choice, PIN, QR codes |
| `src/platform` | Secure storage, storage, Face ID / fingerprint, random numbers, screen privacy |
| `src/state` | Settings and the wallet of this phone (React context) |
| `src/app` | Screens ([Expo Router](https://docs.expo.dev/router/introduction/)); which ones exist depends on whether there is a wallet and whether it is locked |
| `src/ui` | Components of the Hive look: hexagons, buttons, the PIN pad, the QR code |
| `src/i18n` | Translations. Texts are English in the code; each language has a file (`cs.js`, `de.js`…) and the tests fail when a text has no translation |

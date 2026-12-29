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
- The P2P market of QU for USDT on BNB Chain, with trading (since 1.2.0): the last price and the last 24 hours, the
  open offers to sell and to buy, completed trades; a tap on an offer takes it, New offer posts one (a sale holds its QU
  in the exchange, a purchase its USDT in a deposit on BNB Chain), and each running trade is a card with its one next
  step (lock USDT, lock QU, claim, take back), the same steps and checks as the Quinvium Explorer. The wallet signs both
  chains with the account's key; steps that lock coins or reveal the secret read the trade again from the network's own
  node. The buyer's secret is derived from the account key and kept in the iOS Keychain / Android Keystore, so a wallet
  restored from the phrase finds it again. A bell on the home screen shows trades where someone waits for you; the
  progress of a step shows in a notice that goes away by itself.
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

## P2PExchange4 development fixture

Follow [the local two-chain setup](../../docs/P2PEXCHANGE4-LOCAL.md) with a fresh simulator and disposable test
wallets. Use only the temporary test addresses you want funded. Never give the launcher a private key or recovery
phrase. In an Expo development build, set the shell variable `EXPO_PUBLIC_P2P4_LOCAL` to the launcher's public JSON
and export it before starting Metro. Restart Metro when the fixture changes.

The fixture fixes both RPC endpoints to loopback, checks development chain IDs 52414 and 52415, verifies both genesis
blocks and checks exchange and vault bytecode. The iOS simulator can access host loopback. An Android emulator needs
loopback forwarding for both ports. The option is disabled in production builds. A restarted fixture creates a
different pair of chains.

A sell offer creates four slots backed by secrets in the mobile wallet. Use **Add trade slots** in **My trades** when
they run out. The buyer can pay the QU network fee directly or explicitly request a relay for a quoted fee. The seller
checks the actual token lock before claiming. After the seller claims the test tokens, either party can submit the
transaction releasing QU to the buyer. Each step needs user approval. Refunds after expiry also need a transaction.

To exercise both directions with fresh nodes and no connected device, install the locked dependencies at the
repository root and in this directory, then run `node test/p2p4-local.mjs` here.

## Publishing

The native projects are generated from `app.json` and are not kept in the repository. Publishing needs a developer
account in each store: the Apple Developer Program (99 USD a year; the App Store accepts wallets only from accounts of
organizations) and Google Play (25 USD once). The app identifier is `com.quinvium.wallet` on both platforms. Signing
keys never go into the repository.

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

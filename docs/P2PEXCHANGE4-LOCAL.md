# P2PExchange4 local integration

This development setup runs the proposal in [#231](https://github.com/Lakylife/quinvium/pull/231) on two temporary chains. It uses disposable test accounts and mock assets. It does not change the mainnet exchange address, genesis allocations, default wallet network or live announcement settings.

## Start two test networks

Use a fresh development profile and Node.js 24. From the repository root, install the locked dependencies and run the short self-check.

```sh
npm ci --ignore-scripts
npm ci --prefix packages/mobile --ignore-scripts
node scripts/p2p4-local.mjs --check
```

For an interactive session, first create two disposable wallets in isolated test profiles. Pass only their public test addresses. Never use a real wallet or enter a recovery phrase on a web page.

```sh
node scripts/p2p4-local.mjs --fund "$TEST_SELLER_ADDRESS" --fund "$TEST_BUYER_ADDRESS"
```

The launcher creates fresh chains on loopback with IDs 52414 and 52415. Each supplied address starts with gas on both networks and 1,000 dUSDT on 52415. The exchange is configured only for the test vault. The launcher checks both contracts against the compiled runtime hashes, serves a temporary copy of the Explorer and prints its URL and a mobile development setting. Blocks arrive about every 15 seconds. Ctrl+C stops the session. A new run changes the addresses and genesis hashes.

- **Explorer** — Open the printed local URL ending in `/p2p?exchange=4`. Configure the test wallet with the two printed loopback RPC URLs. Use separate browser profiles for the two roles. Keep the seller's original profile until settlement. Its random secrets are stored locally and cannot be restored from an account address.
- **Mobile development client** — Use an isolated simulator with access to the host loopback addresses. In `packages/mobile`, export the printed `EXPO_PUBLIC_P2P4_LOCAL` value before starting Expo with `npx expo start --offline --clear`. Restart the development server when the test network changes. Production builds ignore this option. An ordinary phone's loopback points to the phone itself.
- **Relay** — A node on 52414 accepts the new signed take only for its configured exchange and checks it against local state. The signed take uses the version 2 domain and binds the counter-chain deadline. The relay fee is deducted at settlement. A buyer with no QU still needs test gas on 52415 and another person to submit the signed take and the final QU claim. The relay integration test covers that case without giving the buyer any QU at genesis.

## Verify the order of events

1. The seller posts a sale with unused hashlocks. Each take consumes one hashlock. The seller can replenish the list.
2. Taking the offer locks the QU immediately for eight hours. The counter lock ID in the trade is an expected identifier. It is not proof of a payment.
3. The buyer approves the exact token amount if needed and locks it in the test vault. The token deadline is between two and five hours after the take. The clients check the sender, recipient, token, amount, secret hash, lock state and deadlines on both networks.
4. The seller collects the payment and reveals the secret on the counter chain. The clients stop offering collection in the final hour of the payment window. Either party can then submit the QU claim for the buyer. This last transaction must reach the QU chain before its deadline.
5. The local announcement check requires a filled sale and matching claimed locks on both chains. It does not send a message. If the seller never collects, the buyer can request the token refund after expiry. After eight hours the QU refund can return the unsold QU to the offer. Refunds require transactions.

A buyer can leave QU tied up for eight hours without depositing the token. Claims, chain availability, wallet recovery and relay participation need independent review before any public deployment. The local tests do not establish production readiness.

## Automatic collection (Explorer only)

The seller must collect each payment in time, or the trade expires. The Explorer can do this step without the seller's wallet. In **My trades**, choose **Turn on** under *Automatic collection*.

- The page creates a helper key in this browser, and the seller's wallet sends it fee money for about 20 claims. Anyone may send a claim, and the vault pays only the seller's address, so the helper never holds a payment.
- Before each claim the page runs the same checks of both networks as the **Collect payment** button. It also works while the seller's wallet is locked.
- It works only while the page is open in the browser profile that posted the offer. A closed page, a sleeping computer or an offline node stops it, and the trade then expires as before. A public version would have to run in the desktop app or next to the seller's node.
- Someone who can read the browser's storage can take the fee money. They could already read the seller's secrets there.
- It collects the payment only. The buyer or anyone else still submits the QU claim.
- **Turn off** returns the unused fee money and deletes the helper key.

## Run the integration tests

```sh
node --test packages/contracts/test/p2p*.test.js packages/node/test/signed-calls*.test.js
node --test packages/announcer/test/p2p.test.js packages/explorer/test/p2p-v4-state.test.mjs
node packages/mobile/test/p2p4-local.mjs
npm test --prefix packages/mobile
npx playwright install chromium
node packages/explorer/test/p2p-v4.mjs
```

All test signers are generated for these test runs. No production RPC, release keys, public deployment or paid transaction is required.

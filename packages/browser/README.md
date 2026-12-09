# Quinvium Browser (prototype)

A web browser with the Quinvium wallet and `.qu` names built in. It is an ordinary Chromium browser for every website,
and it knows Quinvium: the address bar opens `.qu` names, addresses, transactions and blocks, the home page shows the
network live, and websites find the wallet without an extension. It does not mine; the Quinvium app does.

This is the first prototype. It runs from source with `npm start`; there are no installers yet.

## What it does

- Tabs, an address bar with search (DuckDuckGo), back, forward, reload, zoom, full screen and the usual shortcuts
  (Cmd/Ctrl+T, W, L, R, Shift+Cmd/Ctrl+E for the wallet).
- The address bar understands Quinvium: `jan.qu` opens the name's page, `0x…` with 40 hex digits opens the address in
  the Explorer, with 64 hex digits the transaction, and `#113074` the block. Anything else is a website or a search.
  Schemes typed by hand other than http and https (`javascript:`, `file:`, `data:`) are searched for, never opened.
- Quinvium Home (`quinvium://home`) on every new tab: the latest blocks as they come, block time, the network's
  hashrate estimated from the difficulty, which node the data comes from, and tiles to the Explorer, P2P exchange,
  Swap, pools, mining and `.qu` names.
- A `.qu` name page (`quinvium://name/jan.qu`): the address the name points to, its balance, expiry, owner, whether it
  is the address's primary name and its avatar NFT, read from the AetherNames contract. "Send QU" opens the wallet with
  the address filled in. A free, expired or invalid name says so and what can be done.
- The Quinvium wallet in a pane on the right: the same wallet as the Chrome extension and the Quinvium app (create,
  restore, send, receive, tokens, activity, more accounts, settings). Its encrypted vault is a file of the browser,
  separate from the app's and the extension's wallet.
- Websites get the wallet as `window.ethereum` and `window.quinvium` (EIP-1193) and announced by EIP-6963 as
  "Quinvium Wallet", so dApps that work with MetaMask or the extension work here too. Every connection, signature and
  transaction is approved in the wallet pane.
- English (default) and Czech, from the system's language; light look by default and a true black dark look.

## Security

- Every website runs in its own sandboxed renderer with context isolation, in a storage partition of its own
  (`persist:web`). The wallet runs in another sandboxed view with its own partition (`persist:wallet`) that websites
  cannot reach.
- A website only relays requests. The browser takes the site from the frame that sent the request, never from the
  request, and only a tab's main frame gets the wallet: frames inside a page get none.
- Approvals show in the wallet pane, which a page cannot draw over, and the tab of the site that asks comes to the
  front. Closing the pane rejects what is waiting.
- The recovery phrase is encrypted with the password (PBKDF2-SHA256, AES-GCM) in `wallet.json` in the browser's data
  folder, readable only by the user. Unlocked, it stays in the wallet pane's memory only.
- Websites cannot open the browser's own pages, local files or other schemes, and cannot open new windows (a pop-up
  becomes a tab). Permissions such as camera, microphone, location, notifications and devices are refused.
- The browser's own pages have a strict Content-Security-Policy (only their own scripts, no inline code) and get chain
  data from the browser as JSON. Avatars are shown only when the picture is stored on chain, so nobody learns who looks
  at a profile.
- Chain data comes from the Quinvium app on the same computer first (`127.0.0.1:8545`), then from
  rpc.quinvium.com and rpc-backup.quinvium.com. A node is used only after it shows chain ID 52401 and, for the local
  node, once it has caught up.
- No Electron or app token in the user agent, no spell-check dictionaries from Google, no telemetry.

## Run it

Node 24 (as the rest of the repository).

```sh
cd packages/browser
npm install
npm start
```

`npm start` first copies the shared wallet from `packages/extension`, and the fonts and icon from `packages/desktop`,
into `src/vendor` (not in git). With the Quinvium app running on the same computer, the home page and name pages read
from its node.

Tests (no Electron needed): `npm test`.

## How it is built

| Part | File |
|---|---|
| Main process: window, tabs, menus, permissions, the bridge between websites and the wallet | `src/main.cjs` |
| The window's tab strip and toolbar | `src/ui/` |
| The wallet pane: the extension's wallet with a layer instead of Chrome's APIs | `src/wallet/` |
| The provider websites get (EIP-1193, EIP-6963) | `src/preload-page.cjs` |
| Built-in pages `quinvium://home`, `name`, `error` and their server | `src/pages/`, `src/internal.cjs` |
| Chain data for those pages: blocks, names, avatars | `src/chain.cjs`, `src/rpc.cjs` |
| What the address bar does with what was typed; texts in English and Czech | `src/shared/` |

## Not yet

- Installers, signing and automatic updates.
- Websites on `.qu` names (the name page says they come later), Tor, extensions, history and bookmarks pages.
- Permission prompts: this prototype refuses camera, microphone, location and notifications instead of asking.
- Downloads use the system's save dialog; there is no downloads list yet.
- Windows opened by a page (`window.open`) become tabs; a page cannot talk to the window it opened.

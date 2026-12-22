# Quinvium Browser (prototype)

A web browser with the Quinvium wallet and `.qu` names built in. It is an ordinary Chromium browser for every website,
and it knows Quinvium: the address bar opens `.qu` names, addresses, transactions and blocks, the home page shows the
network live, and websites find the wallet without an extension. It does not mine; the Quinvium app does.

This is a prototype. It runs from source with `npm start`, and `scripts/package.mjs` builds the archives of a release
for macOS, Windows and Linux; a copy installed from them updates itself with one click.

## What it does

- Tabs, an address bar with search (DuckDuckGo), back, forward, reload, zoom, full screen and the usual shortcuts
  (Cmd/Ctrl+T, W, L, R, Shift+Cmd/Ctrl+E for the wallet).
- Three kinds of windows: normal; private (Shift+Cmd/Ctrl+N), whose cookies, cache and storage live in memory and are
  gone when the last private window closes; and Tor (Alt+Cmd/Ctrl+N), private and with every request through Tor, which
  also opens `.onion` addresses. An `.onion` address typed or clicked elsewhere opens in a Tor window. Private and Tor
  windows have their own colours, record no history and have no wallet.
- Bookmarks: the star in the address bar (Cmd/Ctrl+D), a bookmarks bar under it (Shift+Cmd/Ctrl+B shows or hides it)
  and a bookmark manager (`quinvium://bookmarks`) to rename, reorder and delete. On the first start the bar has the
  Explorer and quinvium.com.
- History of normal windows (`quinvium://history`, Cmd+Y or Ctrl+H), grouped by day, with search and deleting single
  visits. Clear browsing data (Shift+Cmd+Backspace or Ctrl+Shift+Delete): history of the last hour, day, week, four
  weeks or all of it, and all cookies, site data and cache. The wallet, bookmarks and settings stay, and so do the secrets
  of P2P trades, which unlock the coins of a running trade.
- The connection ("VPN", `quinvium://settings`): directly, through Tor for all browsing (free), or through a SOCKS5,
  HTTP or HTTPS proxy of the user's VPN provider, with a name and password for HTTP and HTTPS proxies. It applies to
  normal and private windows and to the wallet; Tor windows always go through Tor. A chip in the toolbar shows it.
- Its own icon: a globe in the Quinvium hexagon (`build/icon.svg`, with `.icns`, `.ico` and `.png` made from it).
- The address bar understands Quinvium: `jan.qu` opens the name's page, `0x…` with 40 hex digits opens the address in
  the Explorer, with 64 hex digits the transaction, and `#113074` the block. Anything else is a website or a search.
  Schemes typed by hand other than http and https (`javascript:`, `file:`, `data:`) are searched for, never opened.
- Quinvium Home (`quinvium://home`) on every new tab: the latest blocks as they come, block time, the network's
  hashrate estimated from the difficulty, which node the data comes from, and tiles to the Explorer,
  Swap, pools, mining and `.qu` names.
- A `.qu` name page (`quinvium://name/jan.qu`): the address the name points to, its balance, expiry, owner, whether it
  is the address's primary name and its avatar NFT, read from the AetherNames contract. "Send QU" opens the wallet with
  the address filled in. A free, expired or invalid name says so and what can be done.
- The Quinvium wallet in a pane on the right: the same wallet as the Chrome extension and the Quinvium app (create,
  restore, send, receive, tokens, activity, more accounts, settings). Its encrypted vault is a file of the browser,
  separate from the app's and the extension's wallet.
- P2P trading (`quinvium://p2p`, from the home page, the menu or the wallet's P2P button): the whole P2P market of QU for
  USDT on BNB Chain, with the order book, new offers and the user's own trades. It is the Explorer's P2P page, copied into
  the browser at build time, so it needs no website; it reads Quinvium and BNB Chain nodes itself, and every step is approved
  in the wallet pane. A number on the wallet button counts the trades that wait for the user. Links to blocks, addresses
  and transactions open explorer.quinvium.com in a new tab. Private and Tor windows have no wallet, so P2P opens in a normal one.
- Websites get the wallet as `window.ethereum` and `window.quinvium` (EIP-1193) and announced by EIP-6963 as
  "Quinvium Wallet", so dApps that work with MetaMask or the extension work here too. Every connection, signature and
  transaction is approved in the wallet pane.
- English by default, whatever the computer's language; Czech, German, Spanish, French, Japanese, Chinese and Arabic
  (right to left) are picked in Settings, and the wallet pane follows. Light look by default and a true black dark look.
- Updates with one click: a button in the toolbar says when a new version is ready, downloads it, checks it and
  restarts the browser in it with the same tabs (see "Updates and releases").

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
- Of the browser's own pages only `quinvium://p2p` talks to the wallet, as a site of its own that asks for every step; it has
  no access to history, bookmarks or settings. The secret of a trade is written to the disk before its coins are sent.
- Websites cannot open the browser's own pages, local files or other schemes, and cannot open new windows (a pop-up
  becomes a tab). Permissions such as camera, microphone, location, notifications and devices are refused.
- The browser's own pages have a strict Content-Security-Policy (only their own scripts, no inline code) and get chain
  data from the browser as JSON. Avatars are shown only when the picture is stored on chain, so nobody learns who looks
  at a profile.
- Chain data comes from the Quinvium app on the same computer first (`127.0.0.1:8545`), then from
  rpc.quinvium.com and rpc-backup.quinvium.com. A node is used only after it shows chain ID 52401 and, for the local
  node, once it has caught up.
- No Electron or app token in the user agent, no spell-check dictionaries from Google (Electron downloads them for
  every new session on Windows and Linux, even with spell checking off; the browser turns that off for every session),
  no telemetry.

### Tor, private windows and the connection

- Tor is a tor program run by the browser with its own data folder and a free port on 127.0.0.1, configured as a
  client only and ending with the browser. It comes from, in this order: a copy the browser downloaded earlier, Tor
  Browser installed on the computer, tor from a package manager, a Tor already running on 9150 or 9050, or a download
  of the Tor Expert Bundle from dist.torproject.org. A download is used only after its OpenPGP signature checks out
  against the Tor Browser developers' key, whose fingerprint is in the code (`EF6E 286D DA85 EA2A 4BA7 DE68 4E2C 6E87
  9329 8290`, from support.torproject.org; the key itself comes from the Tor Project's WKD), and its SHA-256 matches
  the Tor Project's list. The check (`src/openpgp.cjs`) refuses SHA-1, revoked and expired keys and subkeys that do not
  sign the primary key back. The archive is unpacked by the browser's own reader, which refuses any path that would
  leave its folder.
- Until Tor is connected, a Tor window's requests go to a closed port and fail; the browser never falls back to a
  direct connection. The same holds for "through Tor" in the connection setting, and a damaged proxy setting fails
  closed too.
- Electron's `setProxy` resolves before the network service uses the new route, so the first request of a new window
  could still go directly (seen in tests). The browser loads nothing in a window, starts nothing in the wallet and
  fetches nothing for a page until the window's session answers with its new route (`resolveProxy`).
- Chromium resolves the names in `<link rel=dns-prefetch>` itself, outside any proxy. DNS prefetching is off in every
  window (`--blink-settings=dnsPrefetchingEnabled=false`), so a page in a Tor window cannot make the computer look up
  names. In a test with a network log, a Tor window made no DNS lookup at all.
- Behind Tor or a proxy, WebRTC only goes through the proxy (`disable_non_proxied_udp`): no local or public address
  appears in its candidates, also from a frame. Tor windows also do not give pages `RTCPeerConnection`.
- Website icons are fetched by the browser along the tab's own route and shown as data: images; the window itself never
  loads anything from the network. Tor windows do not send the computer's own addresses (`127.0.0.1`) around Tor.
- A proxy password is encrypted with the system's key store (Keychain, DPAPI, libsecret). On a computer without one it
  is kept only until the browser quits.
- A Tor window is not Tor Browser: it hides the IP address and the visited sites from the network, but it does not
  resist browser fingerprinting as well. The Tor page says so and links to Tor Browser.

## Updates and releases

The browser looks for a new version 20 seconds after it starts and then every 6 hours (Settings, Updates; it can be
turned off there, and "Check for updates" is in the menu). It asks GitHub for the newest release of this repository
whose tag is `browser-vX.Y.Z`; the app's own releases (`vX.Y.Z`) are left alone. The request goes the same way as the
browser's normal windows (directly, through Tor or through the user's proxy). A copy run from the source code never
looks; it is updated with git.

When there is a newer version, a button appears in the toolbar. One click and the browser:

1. downloads the archive for this system (`Quinvium-Browser-X.Y.Z-macOS-arm64.zip` or `-macOS-x64.zip`,
   `-Windows-x64.zip`, `-Linux-x64.tar.gz`) and the release's `SHA256SUMS.txt`;
2. takes the archive only when three places agree, as the Quinvium app does (`docs/RELEASING.md`): the checksum in
   `SHA256SUMS.txt` on GitHub, the same list on quinvium.com (`/downloads/browser/X.Y.Z/SHA256SUMS.txt`), and a record
   of the SHA-256 of the GitHub list in the Notary contract made by a release address in `RELEASE_NOTARIES`
   (`src/updater.cjs`, the same key as the app's), read from the user's own node first. A revoked record stops it;
3. unpacks the archive and checks that it is this browser in the new version (on a Mac also the bundle identifier
   `org.aether.browser` and an intact signature);
4. quits, and a small script waits for it, moves the old version aside, puts the new one in its place and starts it.
   If the new version cannot be put in place, the old one goes back. The tabs of normal windows open again; private and
   Tor windows are closed first, and the browser asks before it closes them.

Nothing is installed when any check fails; the button says so and Settings tells which check it was.

### Publishing a version

1. Raise `version` in `package.json` (and `package-lock.json`), add the changes to the CHANGELOG.
2. Build the archives into one folder: on a Mac `node scripts/package.mjs --out release` (with `--arch` for the other
   Mac processor if wanted), and for Windows and Linux with `--platform`, `--arch` and `--electron` pointing at the
   unpacked Electron of that system (the comment at the top of the script says where it comes from); the Windows
   program gets the browser's icon, name and version through resedit (a dev dependency, plain JavaScript, no Wine).
   The last one writes `SHA256SUMS.txt` for all archives of the version and prints its fingerprint for the chain
   record.
3. Publish a GitHub release with the tag `browser-vX.Y.Z`, the archives and `SHA256SUMS.txt`, and do not mark it as the
   latest release (`--latest=false`), so that the app's download links keep pointing at the app.
4. Put the same `SHA256SUMS.txt` on the website at `packages/website/src/downloads/browser/X.Y.Z/SHA256SUMS.txt` and
   build it (`node packages/website/src/build.mjs`), in a pull request like the app's downloads.
5. Record the fingerprint with the release address in Explorer, Apps, Notary (`docs/RELEASING.md`), note
   `Quinvium Browser X.Y.Z SHA256SUMS`.

The browser is not signed with Apple's or Microsoft's certificates yet. On a Mac the archive has an ad hoc signature;
macOS may ask once to allow Quinvium Browser to update itself (System Settings, Privacy and Security, App Management).

## Run it

Node 24 (as the rest of the repository).

```sh
cd packages/browser
npm install
npm start
```

`npm start` first copies the shared wallet from `packages/extension` and the fonts from `packages/desktop` into
`src/vendor` (not in git). With the Quinvium app running on the same computer, the home page and name pages read
from its node.

Tests (no Electron needed): `npm test`. A whole P2P trade in the real browser against two local chains: `node test/p2p-trade.mjs`
(needs the repository's and this package's `npm ci`, `npm run vendor` first, and on Linux without a screen `xvfb-run`).

## How it is built

| Part | File |
|---|---|
| Main process: windows, tabs, menus, permissions, routes, the bridge between websites and the wallet | `src/main.cjs` |
| Tor: finding, downloading (signature checked), starting and stopping tor | `src/tor.cjs`, `src/openpgp.cjs` |
| Settings, history and bookmarks on disk; the connection setting | `src/profile.cjs`, `src/proxy.cjs` |
| The window's tab strip and toolbar | `src/ui/` |
| The wallet pane: the extension's wallet with a layer instead of Chrome's APIs | `src/wallet/` |
| The provider websites get (EIP-1193, EIP-6963) | `src/preload-page.cjs` |
| Built-in pages `quinvium://home`, `name`, `error`, `tor`, `history`, `bookmarks`, `settings` and their server | `src/pages/`, `src/internal.cjs` |
| Chain data for those pages: blocks, names, avatars | `src/chain.cjs`, `src/rpc.cjs` |
| Updates: finding, checking, unpacking and swapping a new version | `src/updater.cjs` |
| What the address bar does with what was typed; texts in eight languages | `src/shared/` |
| The archives of a release and their checksums | `scripts/package.mjs` |

## Not yet

- Installers (a disk image or a setup program) and signing with Apple's and Microsoft's certificates.
- Websites on `.qu` names (the name page says they come later), extensions, Tor bridges for networks that block Tor,
  bookmark folders and importing bookmarks from other browsers.
- Permission prompts: this prototype refuses camera, microphone, location and notifications instead of asking.
- Downloads use the system's save dialog; there is no downloads list yet.
- Windows opened by a page (`window.open`) become tabs; a page cannot talk to the window it opened.

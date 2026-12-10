# Changelog

## Unreleased

- Announcer assistant: an admin who posts anonymously can call @quinviumbot. Telegram sends an anonymous admin's messages from the bot account @GroupAnonymousBot, and the assistant ignored every bot, so an admin's `Kobold Pool @quinviumbot` under a member's question got no answer. An admin's note under a member's question now hands it over: the answer goes under the question, to the member and in the member's language; a bare `@quinviumbot` under a message also answers under that message. A message edited within an hour so that it mentions the bot is answered once, and no message is answered twice. A full-width ？ counts as a question mark for auto-answers. No consensus change.

## 2.18.2 (10 December 2026)

- Pools: the official Quinvium Pool keeps running. Its server moved to a new machine on 8 December 2026 with the same addresses and contract, so it does not end on 12 December as announced in 2.18.0; the website and docs list it again next to community pools. No consensus change.
- Node: a node on a small server keeps answering while it reads the state from a slow disk. The state nodes used lately stay in memory (a sixteenth of the computer's memory, 16 to 128 MB), a long read of the state lets waiting RPC requests, Stratum shares and network messages through every 20 ms, the same question at the same block is computed once for every caller (statistics and activity at most every 5 s), and behind a proxy (--trust-proxy) a request that waited more than 15 s, or whose client has gone, is answered 503 without being computed. The Caddy example limits rpc.quinvium.com to 16 requests at a time and keeps WebSockets out of the count. On 9 December 2026 the public server (1 GB of memory, a 6.3 GB database) read its disk at 10 MB/s without a break, fell behind and left rpc.quinvium.com without an answer for minutes at a time, while over 100 requests nobody waited for any more stood in its queue. No consensus change.
- Network: the public server's seed address by IP is now 34.138.190.182 (the pool, the seed and rpc.quinvium.com moved there from 72.61.21.209 on 8 December 2026). A seed address that answers with another valid key is only not used as a seed; the node no longer bans the address for an hour. On 8 December that ban cut the old server off from every node and froze rpc.quinvium.com for half an hour. rpc-backup.quinvium.com skips the main server while it is more than 20 blocks behind the community nodes, not only while it does not answer. No consensus change.
- Desktop: Quit in the Dock or in the window's menu no longer stops the node and mining. Quit in the Dock, Cmd+Q and Quit or Exit in the window's menu now only close the window, like its close button, and the app keeps running in the menu bar (macOS) or next to the clock (Windows, Linux) with its node and, if it was mining, its miner. Quinvium ends completely only through Quit Quinvium in the icon's menu, an update that restarts it, a log out, restart or shut down, and SIGTERM, which `scripts/install-mac.sh` now sends instead of an AppleScript Quit. No consensus change.
- Website: quinvium.com in a new look, yellow and black with miniature 3D scenes. The home page opens with a camera flight over a mine on a graphics card (rendered frames scrubbed by the scroll) and ends at the chain of the latest blocks; it has the network's live numbers, a mining demo in the browser, the supply curve and the twelve built-in contracts. About, Whitepaper, Tokenomics, Security, Roadmap, FAQ, Quinvium Wallet, Ecosystem, Download, Mining, Developers, Contact, Disclaimer and Privacy are redone with their own scroll scenes (the roadmap rides along a rail, the security page runs the cheating attempts that the tests make). Every text is in the eight languages, Arabic right to left, in light and dark; the pages keep the strict Content-Security-Policy (no inline styles or scripts) and the live data still falls back to community nodes. Quinvium Wallet is the only wallet the site names, and the whitepaper says the same (version 1.1, Wpayin removed). New social preview image. No consensus change.
- Explorer: a new look on every page, from the approved design: the Inter font, light mode by default and a truly black dark mode, the network switch as an icon, a Charts page with 14 charts from the node, a P2P order book with one Connect wallet button, and icons for the community links in the footer (#164, #166, #167, #173). The app carries its own copy of the Explorer, so it gets the new look with this release. No consensus change.
- Security (web audit of 8 December 2026): the Explorer on a Quinvium domain reads only from the network's own node while that node answers. A community node no longer takes over by reporting a newer release: a node reports its release itself and could show the right old blocks while it lies about new ones (this replaces the preference from #147; with the network's node down, community nodes still serve the page as before). The P2P steps that lock coins or reveal the buyer's secret read the trade again from the network's own node (or the visitor's own node) and refuse with a message when none answers; the seller's QU lock runs from the earlier of the two chains' clocks; a buyer's signed steps go to the network's own node; Add network gives the wallet the network's public RPC, never the node the page happens to read from. Stricter Content-Security-Policy on the website and in the Explorer (`object-src`, `base-uri`, `form-action`), and `security.txt` on quinvium.com; SECURITY.md covers the website, the Explorer and the public RPC. No consensus change.
- Security (web audit of 8 December 2026): buying on the P2P page with no QU at all is paused until the exchange can give the buyer QU for the fee. The buyer's claim, signed for the seller to send, waited at the nodes with the secret in it: a dishonest seller could read it there, take the USDT on BNB Chain and never send the claim, so the QU went back to them. The page now asks a buyer for a little QU before taking an offer and before claiming, and signs neither step for them; the record of the buyer's USDT lock can still be signed. The app carries its own copy of the Explorer, so the change reaches the app with its next release. No consensus change.
- Ops: rpc-backup.quinvium.com no longer waits for a main server that does not answer. A server that fails the check or a request is skipped until the next check a minute later; the check asks the server at the same time as the community nodes and runs in the background, and a health check gives each node 3 s. On 9 December 2026 the server did not answer for hours and wallets using the backup address timed out: every request waited 6 s for it, the first one after a pause 13 to 20 s. Now only a fresh Worker waits for its first check, about 3 s. The Worker is deployed by hand from `ops/cloudflare`. No consensus change.
- Explorer: the P2P page in the approved new look. One market card (the pair, the last price, the 24 h figures and the price history), an order book with price, amount and total in three columns under their headings and a depth bar for each level, the new offer form, one Trades card with the completed trades and your own, and How a swap works in three titled steps. Before, the rows of the book were squeezed to the left and did not line up under the columns. The quick transaction preview (the eye icon) is 330 px wide with one line per value, so the block, the time and the addresses no longer break into single characters, and it opens above the icon when there is no room below. In the Quinvium app the page keeps the app's own look, with selling in red and buying in green. No consensus change.

## 2.18.1 (7 December 2026)

- P2P: the app trades on the new exchange (0x1A10…53e6). The app carries its own copy of the Explorer, and up to 2.18.0 that copy still used the previous exchange, so offers posted from the app did not show on explorer.quinvium.com/p2p (#152). The P2P page now also shows how many offers are still open on the previous exchange and opens them, so they can be taken, cancelled or finished (#160). No consensus change.
- Desktop: starts at login in the menu bar by default, so the node keeps up with the network (#154). No consensus change.
- Explorer: names the miners.science Stratum pool in the hashrate split (#157). Ops: scripts to move the pool server to a free small server (#156). No consensus change.

## 2.18.0 (5 December 2026)

- P2P exchange: a buyer who has no QU yet can buy. Taking an offer, recording the USDT lock and claiming the QU cost a Quinvium fee, so a new buyer with 0 QU could not trade. Now their wallet only signs these steps (EIP-712, nothing is paid), any Quinvium node checks the signed step, keeps it until its deadline and passes it to the other nodes, and the seller's Explorer page sends it as the seller's own transaction. The seller gets the fee the buyer signed (about twice the network fee) out of the QU the buyer receives, only when the trade completes. New contract version P2PExchange (`takeFor`, `reportCounterLockFor`, `claimFor`); the Explorer keeps working with the current contract until the new one is deployed. Nodes: RPC `quinvium_sendSignedCall` and `quinvium_signedCalls` and a new P2P message for capable peers. The mobile wallet tells a seller when a buyer's signed step waits. No consensus change.
- Pool server: payouts go to the miners owed the most. The server paid at most 24 miners per round and always took the first 24 in the order they joined, so in a busy pool those were owed the minimum again every 5 minutes and a miner who joined later was never paid by the server (two miners of the official pool were owed over 900 QU each). Their coins were never lost: Withdraw on the pool page always paid them. No consensus change.
- Explorer and wallet: under every button that sends a transaction a notice says sent, confirmed (with the block) or failed (with the reason), with a link to the transaction, instead of a bare hash (#148). No consensus change.
- Explorer: reads from the node with the newest release first (#147). No consensus change.
- Mobile: Quinvium Wallet for iOS and Android, a wallet without mining, with asset and block pages, eight languages and a read-only P2P overview (#145, #146). No consensus change.
- Pools: the official Quinvium Pool ends on 12 December 2026; the website and docs point miners to community pools, and the Explorer hides pools without a server or idle for 48 hours (#143, #144). No consensus change.
- Node: faster catch-up, and the app stays responsive while its node syncs (#142). No consensus change.
- P2P: the page checks the BNB for the fee on BNB Chain before lock, claim and refund, and says how much is needed (#141); the announcer posts new offers and completed trades to their own Telegram topic (#140). No consensus change.
- Website: privacy page (#138). Security: ws 8.23.1 in the node and updated build dependencies (#139). No consensus change.

## 2.17.0 (3 December 2026)

- Node: pruned state. The app's node keeps the state of only the newest 1,024 blocks; blocks, history and the Explorer indexes stay. On a copy of the mainnet database the data went from 16.4 GB to 2.7 GB; the first start of 2.17.0 prunes once (about 18 minutes), and the write-ahead log is capped at 64 MB. A request for older state gets a clear error. Standalone nodes keep the full state unless started with `--prune` (#130). No consensus change.
- P2P exchange: trade QU for USDT on BNB Smart Chain by atomic swaps, with no operator holding coins. Contracts P2PExchange on Quinvium `0x0e6c033bc271fef6c93b2ad7c0766306bee01aee` and AtomicSwap on BNB Smart Chain `0x52008F45B1b72B565755165FD94CbA971949716f`; an Explorer page with the order book and candles from completed swaps, and in the app the page takes the app's look (#126, #127, #128, #131, #132). No consensus change.
- App: the password is asked only on the app's lock screen, with a new lock option "Only when the app starts" (#129); the app says when the chosen pool does not answer and mines solo through its own node meanwhile (#124). No consensus change.
- Announcer: foreign links and channel forwards from members are deleted in the community group (#121); the assistant never mentions its hourly limit and allows 30 answers an hour in HELP & SUPPORT (#123). No consensus change.
- App: new "Hive" look (#119). A block tape across the top shows the last 16 blocks: the newest in honey, your own blocks in black, and a click opens the block in the Explorer. The wallet is now a permanent black pane on the left, with Mining, Network, Explorer and Settings as large tabs on the right; the sidebar collapse is gone. Swap and Bridge are no longer in the menu and open from the wallet's buttons. Mining shows a honeycomb of shares and blocks, Network shows the block height and "No company runs Quinvium", and the lock screen is split with "Mined by people. Run by people." Light mode is the default and dark mode is true black. All new texts are in the 7 languages. No consensus change.
- Explorer: a pool's page shows in about 1.5 s instead of 8–17 s. Independent reads run at once, the page no longer waits for the pool server check, and per-miner values fill in as they arrive (#108). No consensus change.
- Build: cross-spawn 7.1.2 in the build tools (electron-builder), fixing a command injection on Windows when spawning batch files (#118). No consensus change.

## 2.16.3 (1 December 2026)

- Node: a node shared from the app no longer stays without peers for good. A connection attempt that timed out kept one of the 8 outbound slots forever (it was destroyed without an error, which never freed it), so after a few addresses that did not answer (a computer waking from sleep, a changed Wi-Fi, a firewall dropping packets) the node never dialled again. Two community nodes sat at 0 peers for a day and for five days while still answering RPC. No consensus change.
- Seeds: new seed names `seeds.quinvium.com` (mainnet) and `testnet-seeds.quinvium.com` (testnet). A GitHub Action every 30 minutes adds every community node reachable from outside on the P2P port and removes one gone in two runs in a row, so new nodes find the network without our server. No consensus change.
- App: when a pool's operator moves its server (setUrl on the pool page), the app follows the address on chain and restarts mining with it; the official pool offer uses the address on chain too. No consensus change.
- Community RPC: `nodes.json` lists only community nodes near the best head that agree with the majority on a settled block, and the backup RPC `rpc-backup.quinvium.com` can serve from community nodes alone. No consensus change.
- Announcer: can run as a Cloudflare Worker on the free plan (cron, Telegram webhook, Durable Object for its state), without a server. No consensus change.

- Announcer assistant: the bot posted its own reasoning into 🆘 HELP & SUPPORT once ("Mode: help, and the message says only … I should reply …" before the answer). The model now answers in JSON through structured outputs and only the `reply` field is posted; anything else is never posted. In HELP & SUPPORT it no longer tells people to write in HELP & SUPPORT, and its limit, error and refusal notices there do not send them to the topic they are in. No consensus change.
- Announcer assistant: a bare `@quinviumbot` in a topic now makes the bot read that topic's recent messages (at most 15 from the last 3 hours, kept only in memory) and answer the open questions about Quinvium that nobody has answered yet, in one reply that names each person, or say in one line that nothing needs an answer. Its own earlier answers are part of what it reads. No consensus change.
- Announcer assistant: a bare `@quinviumbot` written as a reply to a member's message now answers that member's message. Before, the mention without text of its own was dropped as an empty question, so an admin could not hand an older question to the bot. No consensus change.
- Announcer assistant: in 🆘 HELP & SUPPORT the bot now answers every member message, not only questions that name QU or Quinvium. Before, a support question such as "my wallet shows 0 after sync" got no answer, because it did not mention QU and the topic was not known to the bot. An admin links the topic once with `/topic help`; there the bot replies to each member (not to admins, bots or commands) without the per-topic cooldown or SKIP, within the per-user and daily limits, also with `ASSISTANT_AUTO=off`. A message from an admin in that topic is logged as not answered. No consensus change.
- Announcer assistant: it now also answers group members' questions about QU or Quinvium that nobody addressed to it (for example "Is there a reference price for QU coins now?"), as a reply in the same topic. A message must look like a question and name QU or Quinvium (or combine mining, pool, wallet or node with coin, token or chain); never for admins or bots, never in the closed topics, at most once a minute per topic, and the model can decline with SKIP. `ASSISTANT_AUTO=off` turns it off. The FAQ has a new section on the price and value of QU: no official or reference price, no exchange listing by the project, no company, token sale or premine, coins only from mining. No consensus change.
- App: the update check on GitHub (Settings, App updates) now goes through Chromium's network stack, which uses the system proxy and the Windows or macOS certificate store, and falls back to Node's fetch only when that cannot connect. On a PC whose antivirus inspects HTTPS or that sits behind a proxy the check failed with a bare "Update failed: fetch failed"; it now finds the new version, and when it still cannot reach GitHub it says why (certificate not trusted, name not resolved, timeout, connection blocked, GitHub rate limit) with the error code. The download of a new version uses the same path and is still opened only when its checksum matches GitHub and quinvium.com. No consensus change.
- Announcer: optional community assistant. With `ANTHROPIC_API_KEY` set, @quinviumbot answers questions that mention it or reply to it in the Quinvium Community group, and private messages from group members, with Claude Haiku 5.5 at low effort. Its knowledge is `packages/announcer/assistant/FAQ.md` (condensed from the docs) in a cached system prompt, plus live numbers from the announcer's last snapshot. It never answers in Announcements, the mining feed or Rules, gives no price or financial advice and never asks for keys. At most 5 answers per user per hour and 150 a day (`ASSISTANT_DAILY_LIMIT`); each answer logs its tokens and estimated cost. No consensus change.
- Announcer: with `COMMUNITY_CHAT_ID` set, Telegram posts go to the topics of the Quinvium Community group instead of the channel @Quinvium, which the bot no longer posts to (`TELEGRAM_ANNOUNCE_TO=channel` switches back). Announcements get releases, halvings, milestones, records, the daily summary and urgent network alerts; Nodes & RPC gets a node on another branch, its all-clear and new node count milestones; Mining & Pools gets new miners, pools, hashrate swings, the majority warning and the 6-hour digest; nothing goes to Rules & Links. An admin links each topic with `/topic <key>`. New members are welcomed by name in General chat (one message per 10 minutes) and the "joined" service messages are deleted. Limits unchanged. No consensus change.
- Node watch: fewer false "A node follows another branch" warnings. A peer is now compared 6 blocks below the lower of the two heads, so a node that comes back online or lags with an orphaned block on top is no longer judged by that block, and a different block counts only when the peer gives one on two answers in a row (at least 2 minutes apart). A single different answer is shown as `suspect` in `quinvium_watch` and is neither logged nor sent to Telegram. A real split is still reported, about 2 minutes later than before. No consensus change.
- Announcer: after a warning that a node follows another branch, Telegram now also gets an all-clear ("All checked nodes follow the same chain again") once every checked peer has agreed for 15 minutes. A peer that flaps between branches in the meantime gives no new warning and restarts the 15 minutes, so one problem costs at most two of the 20 daily Telegram messages; the all-clear is not merged into the 6-hour digest. The warning now says that the channel will post again. No consensus change.
- Explorer: clearer miner counts. On the Miners page the tile "Miners in total" is now "Reward addresses (all time)", because it counts distinct block reward addresses over the whole history and a whole pool is one address; the Czech and English page subtitle again says the count covers the whole history (an older "From the last 1000 blocks" text had come back and overrode it). On a pool page the tile "Miners in the window" is now "Miners in the last {n} min" with the pool's actual window length, and keeps the old wording when the length is not known. All 8 languages. No consensus change.
- Node: a WebSocket `logs` subscription with malformed options (for example `{"address": 1}`) is refused with error -32602; before, the next block with a log made block insertion report a failure although the block was stored, so the miner got `accepted: false` and sync stopped. A subscription whose delivery fails is now removed, and chain observers (`head`, `reorg`, `deep-reorg`, `finality-violation`) can no longer change the outcome of block insertion (audit finding A-1, 24 November 2026). No consensus change.
- Explorer and app: a pool's server address (set by the operator on chain) is used in copyable miner commands, the Stratum address and the miner process only when it is a plain address: http or https, a host of letters, digits, dots and dashes or a bracketed IPv6 address, an optional port and a simple path, no query, fragment, spaces or credentials, at most 128 characters. Otherwise the pool page shows a warning instead of commands, the Mining page does not suggest the pool and the app does not mine through it (audit finding A-3, 24 November 2026). No consensus change.
- Node, peer network (audit findings A-2 and A-5, 24 November 2026):
  - A branch beyond the finality limit is first checked only cheaply (linkage, height, time, LWMA difficulty, quick proof check) while its work is summed. Ethash runs on its headers only once that work is enough, so a long branch of minimum-difficulty headers is refused without a single Ethash computation. The refusal pause now covers the peer's whole /24 (IPv4) or /64 (IPv6) network and doubles with each repeated refusal, up to 6 hours.
  - When every inbound slot is taken, a newcomer is no longer always turned away. Among inbound peers the 8 connected longest and the 4 that most recently delivered an accepted block are protected, as are LAN peers and pinned seeds; of the rest, the address group with the most connections loses its newest peer. New option `--max-inbound` (default 32).
  - No consensus change.
- RPC: a request counts as coming from this computer only when its Host header names this computer (localhost, 127.0.0.1, [::1], one of its own interface addresses or the address the RPC server is bound to). A web page whose own domain was rebound to 127.0.0.1 (DNS rebinding) had a matching Origin and was treated as local; it is now a foreign caller that reads the chain but cannot control the node, over HTTP and WebSocket. A request without Host (HTTP/1.0 tools) is unchanged (audit finding A-6, 24 November 2026).
- Operations: `ops/caddy/Caddyfile` has a commented block for host names proxied by Cloudflare (`trusted_proxies` with Cloudflare's ranges, `client_ip_headers Cf-Connecting-Ip`, `header_up X-Forwarded-For {client_ip}`), and Running a public node explains the firewall and why the node takes the last X-Forwarded-For entry (audit finding A-7). The live server is not changed.
- No consensus change.

## 2.16.2 (18 November 2026)

- The official pool moves to `0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8` (version 2); the version 2 pool factory is `0x0c381536835836Fb1AFFEc95BA9121d388E5D90c`. Miners keep connecting to `pool.quinvium.com`.
- App on weaker computers: mining does not start without a usable graphics card, enough card memory for the current epoch, RAM or disk, each with its own message; Stop always stops the miner; node and miner run at lower priority; the node's sync stage is shown (#66).
- Windows installer: the program folder is Quinvium; an earlier Aether or Quintium folder is replaced (#63).
- Wallet: a strong password generator with show and hide and copy when creating an account (#64).
- App: a clearer offer to share the node publicly (#65).
- Fixes from the independent review of 18 November 2026:
  - Node: a long network split that forked right at a checkpoint (or above it, when the peer's headers started with shared blocks) was refused as "below a checkpoint"; the fork point is now where the peer's headers leave our chain, and only a fork below the checkpoint is refused.
  - RPC: with `--trust-proxy`, proxy headers count only from the proxy on this computer; a request from a web page other than the node's own Explorer is a foreign caller and cannot control the node. The wallet never passes node-control or mining methods from a page.
  - Mempool: a transaction rejected for a full queue no longer pushes out anyone else's.
  - Bridge: a delivered transfer is closed only once the delivery is confirmed; a queued transfer is not paid in another token after its route was remapped (new error `RouteChangedWhileQueued`); Bitcoin validator settings left out of the configuration keep their defaults and nonsense stops the validator at start.
  - Wallet: the EIP-712 type shown is the one the schema signs; a page naming another type is refused before the dialog.
  - App: update descriptions are cut off at 16 KiB while they arrive.
- Pools that pay their server's gas from the mined rewards (version 2: `AetherPool2` and `PoolFactory2`). The operator names the server account; its gas for shares, payouts and closing rounds comes back after each call, priced at most at the base fee plus 2 gwei, only from coins not yet distributed and at most 1 % of the pool's income. The factory is an ordinary contract deployed from the Explorer and trusted only when its code matches the build. Node (`aether_poolVersion`, pool lists), pool server, Explorer, app and CLI recognise these pools. No consensus change.

## 2.16.1 (18 November 2026)

- Miner: switches to the backup node after 3 failed requests (about 20 s instead of minutes) and reports its hashrate to the node in use (#44).
- Pool server: refuses the pool's own address and the zero address as a payout address (#47).
- Explorer: pool charts (#46), who is mining now on the Miners page (#48), address pages load in under a second again (#45).
- Container image of the full node for amd64 and arm64, published with every release as `ghcr.io/lakylife/quinvium-node` (`ops/docker/Dockerfile`, workflow `docker`; guide in Running a public node).
- Explorer on a domain falls back to the node on the visitor's own computer (127.0.0.1, default port of the network, chain ID and genesis checked) when none of the network's nodes answers; it is never asked while they do. The node answers the browser's private network preflight.
- Explorer: the home page hides pool share transactions (a switch shows them), the Miners subtitle matches the whole-history numbers, an unknown address shows Page not found, and Swap and Bridge move under More, marked soon, on networks where they do not run.
- Node: coin supply as a plain number for coin trackers (`/api/supply/total`, `/circulating`, `/max`); mainnet checkpoint at block 20 000.
- Explorer: contract source verification without a server. The source is compiled in the browser by the official Solidity compiler (checked against its published SHA-256) and compared with the code on chain and with the creation transaction; a match is published on chain in the new ownerless Source registry contract (deployed by a user from the Explorer), and every visitor checks it again on the contract's Code tab.

## 2.16.0 (16 November 2026)

- English is the default language everywhere: node log, errors, RPC and Stratum messages, miner output, app log and package descriptions. Czech stays a translation (`QUINTIUM_LANG=cs`, or the app window in Czech).
- The network keeps working without our servers: home nodes open only the node port in the router by UPnP (`--upnp`, switch "Accept connections from other nodes"); the public server is also a seed by IP address; the Chrome wallet, the website and the Explorer switch to verified community nodes (chain ID and genesis checked) when the main RPC is down; `nodes.json` with community nodes is saved into the GitHub Pages sites.
- The app asks once, at the first mining start, whether to share the node publicly, and warns when mining earns nothing (the node does not answer, has no peers, sees no new block, or the card computes nothing).
- The node and the miner stop together with the app (`--exit-with-parent`), so a crash no longer leaves a node holding the ports.
- Explorer: a "Who serves the data" card on the Network page with the visitor's own node; documents `quinvium_publicNodes`, `quinvium_setPublicUrl`, `--tunnel-port`, `--upnp` and `--exit-with-parent`.
- Security fixes from the review of 16 November (#39): RPC limits for heavy calls, public node list, Explorer node choice, pool and Stratum flooding.
- P2P: a seed is no longer banned for a slow sync, second mainnet seed (#38, issue #37).

### Earlier, unreleased until now

- Miner: `--fallback <url,…>` keeps mining solo through your own node when the pool stops answering and returns to the pool when it answers again; the app passes its own node.
- Community nodes: the app's "Share node publicly" (off by default) opens a Cloudflare quick tunnel to a local-only tunnel port of the node (`--tunnel-port`; every request there is foreign, limited per `Cf-Connecting-IP`, no mining or control methods). The node announces the address to its peers signed by its node key (`PUBLIC_NODES`, short validity); every node checks an address itself before listing it in `quinvium_publicNodes`. The Explorer falls back to those nodes when its configured nodes do not answer. cloudflared is downloaded only from the official release, pinned by version and SHA-256. Draft Cloudflare Worker for one stable address in `ops/cloudflare/`.
- Explorer: .qu name registration can be finished later, step 2 is its own click, the first name becomes primary; primary names in lists, on the address page and in the wallet menu.
- Explorer and wallet: the currency can be shown as QU or as the Quinvium symbol (Profile settings in the Explorer, Settings in the wallet).
- Profile pictures as NFTs: Quinvium Avatars (on-chain SVG, mint for the network fee) and the Profiles contract; a picture shows only while the address owns the NFT. Both contracts are deployed from the Explorer's Profile card.

## 2.15.2 (15 November 2026)

- App and Chrome wallet in eight languages: English, Czech, German, Spanish, French, Japanese, Chinese and Arabic (right to left).
- New lock screen: a centred card with the mark, show/hide password, a Caps Lock hint and what keeps running in the background.
- Receive: the QR code carries the Quinvium mark in the middle (error correction H, it still scans).
- Send: an asset picker with icons, balances and search; the recipient can be read from a QR code with the camera (app) or from a photo.
- Notifications: found blocks, incoming payments, mining that stopped by itself and new versions, each can be switched off in Settings.
- Updates: the app checks GitHub for a new version, shows what is new and downloads the build; it opens it only when its SHA-256 matches the checksum lists on GitHub and quinvium.com. Installing stays with the user.
- Menu bar / tray and the Mining page show all blocks found by the payout address, not only this session.
- Whitepaper PDF with a cover, key facts, contents, running header and page numbers.
- Nodes watch each other: every two minutes at most, a node asks each peer for its block a few blocks below the head (the answer must carry valid work). A different block means the peer follows another branch; the node logs a warning and reports it in `quinvium_watch`. Deep reorganisations are recorded too. Peers are named by their key, never by IP address.
- Nodes check the public website and Explorer every 6 hours: each file at quinvium.com, explorer.quinvium.com and testnet.quinvium.com must match the protected main branch on GitHub or this node's release (`site-manifest.json`). A change made outside GitHub is logged as "the website differs from the release". `--no-site-check` turns it off.
- Explorer with several nodes compares their blocks and uses only nodes that agree with the majority; a node on another branch is named in a notice. The Network page shows the node's watch.
- Announcer: Telegram alerts for a changed website file, a peer on another branch and deep reorganisations, each once, and an all-clear.
- Explorer in Japanese, Chinese (Simplified) and Arabic (right-to-left); green dot on `/pools` for miners with a block in the last hour.

## 2.15.1 (14 November 2026)

- Miner: JSON-RPC over `https://`, so the app and the miner can mine into pools behind HTTPS such as the official pool `https://pool.quinvium.com`. Before, mining into a pool stopped with "address must start with http://".
- Pools guide (`docs/POOLS.md`), official pool details, clearer solo miners on the Explorer Pools page.

## 2.15.0 (14 November 2026)

- Desktop app runs in the background: closing the window keeps the node and mining running. A Q icon in the macOS menu bar or next to the Windows clock shows the network, block height and hashrate, starts or stops mining, opens the window, sets "Start at login" and quits the app.
- Mainnet is the default network. The choice of network is remembered; testnet can be selected under Node settings.
- The Explorer and the wallet inside the app follow the running node after switching networks (before, the Explorer kept asking the old port, for example "node at http://127.0.0.1:8546 is not responding").

## 2.14.2 (14 November 2026)

- Desktop app: the built-in wallet uses the app's own node again. In 2.14.1 it tried the public RPC, which the app's security policy blocks, and showed "Node https://rpc.quinvium.com is not reachable".
- Explorer `/pools`: the largest share and the majority warning are computed from the last hour, not from the selected period.
- Explorer: fork signalling card on the Network page (`quinvium_signals`).
- Public RPC no longer returns the IP addresses of connected peers to foreign callers.
- New logo: the letter Q as a hexagon in Quinvium yellow `#FFCD02`, drawn from the glyph in `assets/brand/Quinvium-Symbol.ttf`. App, wallet, Explorer and website icons are regenerated.
- Currency identity: name Quinvium, ticker QU, symbol in the `Quinvium Symbol` font (U+E000), shown on the website's Tokenomics page.

## 2.14.1 (14 November 2026)

- Mainnet can be selected in the desktop app (it was disabled in 2.14.0 and earlier).
- The Chrome wallet uses the public nodes `rpc.quinvium.com` and `rpc1.quinvium.com` when there is no local node.
- New blocks are tagged `Quinvium` instead of `aether`.

## 2.14.0 (13 November 2026)

- **Mainnet launch** on 14 November 2026 00:00 CET, genesis `0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39`, initial difficulty 2^27.
- Remote app updates are switched off on mainnet until the update-signing key is kept off the development machine.
- Testnet restarted from zero as testnet-5 (genesis `0x4845f69c…d121`) with the Quinvium name in on-chain texts; contracts at the same addresses.
- Public seed `seed.quinvium.com` with a pinned node key for mainnet and testnet.

## 2.13.x (13 November 2026)

- Renamed from Quintium to Quinvium. The `quintium` command, `quintium_*` RPC and `window.quintium` keep working next to `quinvium`, `quinvium_*` and `window.quinvium`.
- Public testnet node and Explorer on quinvium.com; the Explorer chooses its RPC by hostname.
- `AETHER_NO_SEEDS=1` keeps test nodes away from the real network.

## 2.12.x (12–13 November 2026)

- Access from the internet: UPnP, public address detection, double NAT and CGNAT detection.
- Fixes from the internal review of 13 November 2026: caller-aware RPC for public nodes, rate limits, `--trust-proxy`.
- AirSwap SwapERC20 v4.3 P2P settlement contract on testnet.

## 2.11.x (4–10 November 2026)

- Fixes from the internal reviews of 7, 8 and 10 November 2026 (see [docs/REVIEW.md](docs/REVIEW.md)): deep-reorg rule with twice the work, side-branch sync, signed update platform, Ed25519 node identity with pinned seeds, hash announcements, `--no-mining-rpc`, `/health`.
- Command line `quintium`/`quinvium` in English and Czech.

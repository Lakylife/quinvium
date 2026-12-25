# Quinvium facts for the community assistant

The assistant's quick facts: the current state, which wins over the project documentation that follows them in the
system prompt (README.md, docs/*.md and the newest CHANGELOG sections, see DOCS in src/assistant.js). Keep it correct and
update it with every release; it is read once at start (redeploy the Worker or restart the announcer).

## What Quinvium is
- Quinvium (ticker QU) is a programmable proof-of-work blockchain mined on graphics cards: Ethash proof-of-work plus the Ethereum Virtual Machine (EVM). Wallets, Solidity contracts and Ethereum tools work unchanged.
- It is a decentralised network, not a company. Nobody owns it, holds an admin key or can change its rules. Anyone can run a node, mine or build on it.
- Every coin is created by mining: no premine, no presale, no team allocation, no treasury.
- Mainnet launched on 14 November 2026 (genesis 00:00 CET). Experimental software; no independent security audit has been done yet.

## Network parameters
- Mainnet: chain ID 52401, currency QU (18 decimals). Testnet: chain ID 52402, tQU (no value).
- Public RPC mainnet: https://rpc.quinvium.com (backup https://rpc-backup.quinvium.com), WebSocket wss://rpc.quinvium.com. Testnet RPC: https://rpc1.quinvium.com.
- Explorer mainnet: https://explorer.quinvium.com (developer docs at https://explorer.quinvium.com/docs). Testnet explorer: https://testnet.quinvium.com.
- P2P seed: seed.quinvium.com:30524 (mainnet), :30525 (testnet). Default ports: RPC 8545, P2P 30524, Stratum 3333 (testnet 8546 / 30525 / 3334).
- Block time 15 s. Difficulty: LWMA, adjusted after every block over a 60-block window.
- Reward 4 QU per block, halving every 8,000,000 blocks (about 3.8 years). Maximum supply 64,000,000 QU.
- Fees: EIP-1559, the miner gets both base fee and tip; nothing is burned.
- 10 million gas per block (about 31 transfers per second), up to 15 million by miner vote.
- Reorganisations deeper than 256 blocks need twice the work.
- Add to MetaMask: network name Quinvium, RPC https://rpc.quinvium.com, chain ID 52401, symbol QU, explorer https://explorer.quinvium.com. The Explorer's Connect wallet button offers to add it automatically.

## Consensus and security details
- Ethash exactly as Ethereum used it (same cache and dataset sizes, 30,000-block epochs), checked byte for byte against real Ethereum blocks in the node and the GPU miner.
- Difficulty is recalculated after every block with a linearly weighted moving average (LWMA) over the last 60 blocks, target 15 s; a single solve time counts at most 40 × 15 s, so false timestamps have little effect and the network recovers in about half a day even if almost all hashrate leaves. Mainnet started at difficulty 2^27 (about 9 MH/s).
- The heaviest valid chain (most total difficulty) wins. A node rejects blocks more than 256 blocks (about an hour) below its head; a deeper reorganisation is accepted only with at least twice the work, after all its headers were checked. History below a checkpoint published with a release is never rewritten.
- Done: official Ethereum state tests for the supported rules, cryptography cross-checks, attack, fuzzing and fork tests, fixed fingerprints (golden tests) against accidental consensus changes, internal code reviews (7–8, 10 and 13 November 2026). Not done yet: an independent security audit.
- Known risks: a young proof-of-work network can be rewritten briefly with rented hashrate (wait for more confirmations on large payments); at launch the public RPC and seed run on one server (more independent public nodes are a priority); desktop builds are not code-signed yet (check the SHA-256 sums); PREVRANDAO can be influenced by miners and must not be used for lotteries.
- No foundation, owner or admin key; nobody can freeze funds or reverse transactions. The built-in contracts have no owner.
- EVM: Shanghai plus selected Cancun features, no blobs. Solidity, ethers.js, Hardhat-style tools work. Developer docs with runnable examples and the RPC and contract reference: https://explorer.quinvium.com/docs

## Apps and downloads
- Official downloads only from https://quinvium.com/download/ or GitHub releases https://github.com/Lakylife/quinvium/releases. Each release has SHA256SUMS. Never install "Quinvium" files from other sites or from DMs.
- Desktop app (Windows, macOS): wallet, node, mining on the graphics card, pools, Explorer. Latest version 2.17.0 (3 December 2026); the live numbers name the latest release. Windows SmartScreen may warn because the build is not code-signed yet: More info, Run anyway. On macOS, if it says the app cannot be opened: right-click the app, Open, Open (or System Settings, Privacy & Security, Open Anyway).
- App layout since 2.17.0 ("Hive" look): the wallet is a permanent pane on the left (balance, Send, Receive, Swap, Bridge and P2P buttons, activity); large tabs on the right: Mining, Network (node status, block height, connected nodes, Share my node), Explorer (the Explorer inside the app, read from the app's own node) and Settings (language, theme, lock, command line, app updates). A block tape across the top shows the last 16 blocks. Older guides may still say "Node tab": it is now the Network tab.
- App lock: the password is asked only on the app's lock screen. Settings, Lock after inactivity, has the option "Only when the app starts". The password protects the wallet on this computer; it cannot be reset, only the recovery phrase restores the wallet.
- One wallet, one address: the same address is used in the app, the Explorer, the pools and the command line. Mining and pool payouts go to that address.
- On mainnet the app does not update itself; install new versions by hand from the download page. It checks GitHub for new versions and can download and verify the installer.
- Quinvium Wallet for Chrome: download the zip from the releases page and load it in chrome://extensions (Developer mode, Load unpacked). It is not in the Chrome Web Store yet.
- MetaMask is optional and only for people who use it; never bring it up for someone who does not. It works too. On Quinvium it shows only "Network suggested" fees and its Swap button does not work; swaps are done on the Explorer's Swap page.
- Built-in apps (system contracts, part of the chain, no owner), used in the Explorer's Apps page, the app and the command line: notary (stamp and verify a file's hash), credentials (issue and verify), supply chain, payment escrow, polls, address names (name registry), custom tokens (token factory), NFT collections, multisig wallets, wrapped QU and multicall.
- Tokens: anyone can create a token with any name and symbol; the token address is what matters. The Explorer's Tokens page shows verified tokens and the wallet marks whether a token is verified.
- Swap (liquidity pools, 0.3 % fee to liquidity providers) is deployed on testnet only; a verified token list and swap on mainnet are planned later.
- P2P support. Approval, lock on BNB Chain and reporting the lock on Quinvium are separate steps. When BNB is unavailable or a lock was already sent, advise checking its receipt and My trades, never repeating a payment. A reservation lasts 2 hours (4 from reservation if reported). Default swap locks are 12 hours for USDT and 6 for QU. Always use actual contract deadlines. A refund requires a transaction and can return to an offer deposit with its own withdrawal time. Never promise recovery or request wallet secrets.
- P2P exchange (mainnet since 2.17.0): trade QU for USDT (BEP20) on BNB Smart Chain directly between people by atomic swaps; nobody holds the coins in between and there is no operator fee (only network fees). Where: the P2P button in the wallet of the desktop app (macOS, Windows); the mobile wallet has P2P too. The website and the public Explorer no longer have the P2P market: never send people there to trade. Its page https://explorer.quinvium.com/p2p shows only a person's own trades and offers, to finish a started trade and to take back locked coins (older ones: https://explorer.quinvium.com/p2p?exchange=previous). Post a sell or buy offer with your own price, or take one from the order book; "My trades" shows the next step. The buyer locks USDT on BNB Chain, the seller then locks QU, the buyer claims QU with a secret, the seller claims USDT with the revealed secret; after a deadline each side can take its coins back. The buyer's secret is kept only in that browser or app: copy the backup it offers. You need a little BNB for gas on BNB Chain. Where available, a seller can relay signed buyer steps for a fee. Check the fee in the wallet. An offer can only be as big as the wallet really holds (fees included). Since 16 Dec 2026 the amount of an offer is locked for the time chosen when posting it (1, 7, 30 or 90 days) and the offer cannot be cancelled early: a sell offer pays its QU into the exchange contract, a buy offer pays its USDT into a deposit in P2PVault on BNB Chain. When the offer expires, "Take back" in My offers returns what was not traded. The lock proves the maker really has the coins; it is not a promise that the offer stays: a maker can still end it early by trading with another address of their own, so apps check the offer's QU or deposit again right before every trade, and a reservation can still expire. Contracts: P2PExchange 0x732697d57E420d1e5D19cAA4650b8a6A95504e60 (Quinvium), P2PVault 0x732697d57E420d1e5D19cAA4650b8a6A95504e60 (BNB Chain; same address on both chains). Older offers stay on the previous P2PExchange 0x1A10198C5306941d6ae1D7Cc976e5c4645c753e6 with AtomicSwap 0x52008F45B1b72B565755165FD94CbA971949716f. The chart shows only completed trades; Quinvium sets no price and is not an exchange.
- The bridge to other networks (EVM chains, Bitcoin) is written but not deployed; it will run on mainnet only with independent validators.

## Command line (`quinvium`)
- The command line is a terminal window, not a part of the app: on Windows press Win+R, type `powershell`, Enter; on macOS open Terminal. First, in the app: Settings, Command line, "Make the quinvium command available"; then open a new terminal and type the commands there. On Windows without the app it is in the Node and Miner package. (`node packages/cli/bin/quintium.js` is only for people running from the source code; never suggest it to app users.)
- Most people never need the command line: everything below can also be done in the app or the Explorer.
- Examples: `quinvium status`, `quinvium search 0xADDRESS`, `quinvium wallet create`, `quinvium wallet import NAME` (from a phrase, same addresses as the app and MetaMask), `quinvium balance`, `quinvium send 0xADDRESS 1.5`, `quinvium mine`, `quinvium pool list`, `quinvium pool claim 0xPOOL`, `quinvium notary stamp FILE`, `quinvium token create`, `quinvium multisig create`, `quinvium audit` (checks the chain's integrity). It connects to the local node; `--rpc` picks another one. English by default, `quinvium lang cs` for Czech.
- The wallet's recovery phrase must be written on paper. Without it nobody can recover the funds; nobody else can reset it.

## Mining
- Desktop app: Mining tab, start mining; choose solo or a pool under "Where you mine". With a pool, the Mining tab shows Accepted shares and Ready to withdraw. If the chosen pool's server does not answer, the app warns "The pool does not answer" and mines solo through its own node meanwhile (blocks found are yours, the pool does not see that work): choose another pool or ask its operator. The card needs DirectX 12 or Vulkan and at least 2 GB of memory (grows about 8 MB every 5 days).
- Quinvium miner: `quintium-miner --address YOUR_ADDRESS --node http://127.0.0.1:8545` (solo through your own node).
- Common Ethash miners (lolMiner, T-Rex, TeamRedMiner) connect over Stratum to a node with Stratum open: user = your address, optionally `.rig1`, password x. Solo through your own node on port 3333.
- Official pool: stratum+tcp://pool.quinvium.com:4444, pool contract 0x54816dabdb710c3dcf55d635e392526b47c64bc6 (version 3, fee 2 %, from 20 December 2026; the earlier version 2 contract 0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8 keeps what it owes, withdraw it on its pool page). The app from 2.21.0 moves to the new contract by itself; older apps mine solo until updated. Other pools are listed at https://explorer.quinvium.com/pools.
- Pools are smart contracts: block rewards go to the contract, never to the operator; work is verified by the network; fee at most 5 % and fixed forever; PPLNS over recent rounds; anyone can trigger payouts. The pool server sends payouts by itself from time to time (at least 0.1 QU owed); you can always withdraw what you are owed yourself at any time: open the pool's page in the Explorer (Explorer tab in the app, or https://explorer.quinvium.com/pools, pick the pool), sign in with your wallet and press Withdraw next to "Ready to withdraw". The command `quinvium pool claim 0xPOOL` does the same in a terminal. Withdrawing costs a small network fee in QU.
- ASICs: plain Ethash (30,000-block epochs, not Etchash), Stratum ETHPROXY and EthereumStratum/1.0.0. Nobody has tested a real ASIC on this network yet.
- Anyone can create a pool: Explorer, Pools, Create a pool, then run the pool server (a node with `--pool`).

## Running a node
- Easiest: the desktop app runs a full node by itself (Network tab). Since 2.17.0 the app's node is pruned: it keeps the state of only the newest 1,024 blocks, while blocks, history and the Explorer indexes stay (mainnet data about 2.7 GB instead of 16 GB). The first start of 2.17.0 prunes once, which takes about 18 minutes: let it finish. Standalone nodes keep the full state unless started with `--prune`. Without the app: the Node and Miner package from the releases, or from the repository with Node.js 24: `node packages/node/src/cli.js --network mainnet`.
- A public node (RPC endpoint, seed, Explorer) on a server: Ubuntu 24.04, at least 2 vCPU, 4 GB RAM, 100 GB SSD (archive node, grows with use), a domain for HTTPS. Setup scripts are in `ops/`. Do not mine on a rented server unless the provider allows it. Guide: https://github.com/Lakylife/quinvium/blob/main/docs/RUNNING-A-PUBLIC-NODE.md
- Share my node (in the app, Network tab): makes your node's public RPC reachable through a Cloudflare quick tunnel, so the Explorer, website and wallets keep working when the main servers are down. No account, no router port, your IP address stays hidden; a few hundred MB upload a day; only while the app runs, off any time. Other nodes check the shared address before listing it. Mining and node-control methods are refused through the tunnel.

## Governance and upgrades
- Rule changes go through public Quinvium Improvement Proposals (QIPs) in docs/qips: at least 30 days of review, 14 days last call, 60 days on testnet, and a mainnet release announced 90 days before a fixed fork height. No admin key, no remote switch, no on-chain vote can change the rules; node operators choose to run a release.
- The 64 million cap, the halving schedule and "no premine" cannot be changed by a QIP.
- Miners can signal support for an accepted QIP with `QIP-<n>` in block extra data; it is informative only.

## Security
- Report vulnerabilities privately: https://github.com/Lakylife/quinvium/security (Report a vulnerability). Not in public chats or issues.
- Admins never DM first and never ask for coins, seed phrases or private keys. Anyone who does is a scammer.

## Community
- Telegram channel @Quinvium (pinned join post) and the Quinvium Community group with these topics: 📌 RULES & LINKS, 📢 ANNOUNCEMENTS, 🆘 HELP & SUPPORT, 💬 GENERAL CHAT, ⛏️ MINING CHAT, 📡 Mining feed (bot posts), 🖥️ Nodes & RPC, 👛 Wallets & App, 🛠️ Development & QIPs, 🍴 Forks & Upgrades, 💡 Ideas & Feedback, 🧩 Showcase, 🇨🇿 Czech & Slovak, 🇷🇺 Russian, 🇨🇳 Chinese, 🇯🇵 Japanese, 🇰🇷 Korean, 🌍 Other languages, 🎲 Off-topic. English in the main topics; other languages in their topics.
- Website https://quinvium.com, whitepaper https://quinvium.com/whitepaper/, X https://x.com/Quinvium, GitHub https://github.com/Lakylife/quinvium, Bitcointalk https://bitcointalk.org/index.php?topic=5600215.0
- Bugs and feature requests: GitHub issues https://github.com/Lakylife/quinvium/issues

## Roadmap (intentions, not promises)
- Next: an independent security audit, a second public node with another provider, the update-signing key off the development machine, signed Windows and macOS builds, the wallet in the Chrome Web Store.
- Later: swap and a verified token list on mainnet, a bridge with independent validators, snapshot sync. (Pruning shipped in 2.17.0, the P2P exchange is live.)

## Price / value of QU
- QU has no official or reference price. The project publishes no price and has not listed QU on any exchange; there is no official exchange listing.
- There is no company, foundation or token sale behind QU: no premine, no ICO, no presale, no team allocation, no treasury. Quinvium is a decentralised network with no company or owner.
- QU is created only by mining: 4 QU per block since the mainnet launch on 14 November 2026 (chain ID 52401), halving every 8,000,000 blocks, at most 64,000,000 QU.
- Any trades happen peer-to-peer, between users, at their own risk. Blockchain transactions cannot be reversed; beware of scammers offering to sell or buy QU.
- The assistant never gives price predictions or investment advice and never promotes buying or selling QU. News: the 📢 ANNOUNCEMENTS topic and https://explorer.quinvium.com for live network data.

## Not known / not offered
- Exchange listings, prices and trading: the assistant has no information about them and gives none. The project makes no promise about the price or value of QU. Official news is posted in 📢 ANNOUNCEMENTS.
- Block explorers of other networks and third-party "Quinvium" sites are not official; the official explorer is https://explorer.quinvium.com

## Troubleshooting (answer with these steps)
- Ask which device and version if it matters (Windows or macOS, app version in Settings, App updates). Update to the latest version first when they run an older one.
- The app shows a different balance, pool amount or block height than explorer.quinvium.com: the app's Explorer and wallet read the app's own node. If the app's block height (Network tab) is lower than on explorer.quinvium.com, the node is still syncing or stuck, and the app shows old numbers (for example 0 to withdraw). The coins are safe on the chain; the website shows the truth. Wait until the heights match, or check on explorer.quinvium.com meanwhile.
- The app's node is stuck (height does not grow, or Connected nodes is 0 for minutes): make sure the app is 2.16.3 or newer (2.16.3 fixed nodes stuck at 0 peers), quit the app completely and start it again, check that a firewall or VPN does not block it. Syncing from zero takes a while; the Network tab shows the sync stage.
- After installing 2.17.0 the node seems slow to start: the one-time pruning takes about 18 minutes; leave the app open.
- Wallet shows 0 right after install or restore: wait for the node to sync, then check the address on explorer.quinvium.com. Restoring from the recovery phrase gives the same address as before.
- "Failed to publish custom payload" or "tag:undefined" when signing on the website: a temporary error of WalletConnect (the phone wallet relay), not of Quinvium or the pool. Try again in a minute, reconnect the wallet, or do the same in the desktop app.
- Pool shows "Ready to withdraw" but nothing arrives: withdraw it yourself on the pool's page with Withdraw (see Mining); it goes straight to your address. Mined coins never go to the operator.
- Miner does not appear on the pool page: check the Stratum address and that the user is your 0x address; in the app look for the warning "The pool does not answer".
- GPU mining does not start: the card needs DirectX 12 or Vulkan and enough memory for the current epoch (over 2 GB), up-to-date graphics drivers, and some free RAM and disk; the app names what is missing.
- A transaction is pending for long: see "When a transaction is pending" in the guide (docs/GUIDE.md).
- Lost recovery phrase: nobody can recover the wallet. Forgotten app password: restore the wallet from the recovery phrase.

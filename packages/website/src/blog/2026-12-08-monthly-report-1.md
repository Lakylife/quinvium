---
title: "Monthly report #1: 14 November – 8 December 2026"
date: 2026-12-08
scene: halving
description: The first 25 days of Quinvium mainnet in numbers: 142,000 blocks, about 50 GH/s, the largest pool down from 95 % to 45 %, what shipped and what comes next.
---

*Update, 11 December: since this report the pool server, the seed node and rpc.quinvium.com have moved to a new server. Nothing changed for miners or wallet users. See also [Quinvium 2.18.2 and a network update](/blog/quinvium-2-18-2/).*

Quinvium mainnet has been running for 25 days, so here is the first monthly report: numbers straight from the chain, what went well, what did not, and what changed. Data as of block 142,000 (8 December, about 21:10 CET). You can check every number in the [Explorer](https://explorer.quinvium.com) or over the public RPC.

## The chain in numbers

- **142,000 blocks**, average block time **15.14 s** (target 15 s). The daily average stayed between 14.9 and 15.4 s every single day.
- **568,000 QU** mined, 0.89 % of the 64,000,000 cap. No premine: every coin so far is a 4 QU block reward.
- **1,137 QU** in transaction fees, all paid to miners. Fees are not burned.
- About **315,000 transactions**, now about 18,000 a day. To be honest, almost all of them are pool share proofs that the pools post on chain; ordinary transfers are still rare.
- **197 addresses** hold QU, and **59 addresses** have found at least one block.
- About **25 nodes** are connected to the main public node, most of them already on 2.18. **5 community nodes** are shared publicly from the app.

## Hashrate and pools

Share of the network hashrate (the work in mined blocks) by period:

| Period | Avg hashrate | Quinvium Pool | Kobold Pool | miners.science | Solo |
|:--|--:|--:|--:|--:|--:|
| 14–20 Nov | 3.2 GH/s | 31.5 % | – | – | 68.5 % |
| 21–27 Nov | 36.5 GH/s | 92.3 % | – | – | 7.6 % |
| 28 Nov – 4 Dec | 47.6 GH/s | 95.3 % | 1.4 % | – | 3.3 % |
| 5–8 Dec | 42.4 GH/s | 61.7 % | 24.1 % | 12.8 % | 1.5 % |
| **Last 24 hours** | **50.1 GH/s** | **44.7 %** | **34.0 %** | **19.6 %** | **1.6 %** |

The highest daily average so far was 70.3 GH/s on 25 November. Difficulty is now about 0.65 T.

## The weak spot of this month: one pool

In the third week one pool carried 95 % of the hashrate. On 1 December we wrote that the network no longer depends on a central server. That was true for the website, the Explorer and wallets, but not for mining: on 3 December the server behind that pool went offline, and for **26 minutes no block was found** (block 113,074 at 19:09 CET, the next one at 19:35), because almost all miners were mining through that one server. Blocks resumed as soon as it was back. It is the clearest example of why one pool must not carry a network.

Since then the split has changed a lot, thanks to two pools with their own independent operators:

- **Kobold Pool**: 0 % fee, PPLNS through its own pool contract, so rewards go from the contract straight to miners. Server `qu.koboldpool.com:3780`, pool page [koboldpool.com/qu](https://koboldpool.com/qu/).
- **miners.science**: a Stratum pool paid out by its operator. Server `stratum.miners.science`, port 6336 for solo (0.35 %) or 6346 for PPLNS (0.85 %). Details: [miners.science/coin/qu](https://miners.science/coin/qu).

In the last 24 hours the largest pool had 45 %. That is much better, but still too close to half. If you can, pick a smaller pool, mine solo through your own node, or run your own pool. Creating one is a single transaction from the Explorer, see [docs/POOLS.md](https://github.com/Lakylife/quinvium/blob/main/docs/POOLS.md). Live split: [explorer.quinvium.com/pools](https://explorer.quinvium.com/pools).

## Change of plan: Quinvium Pool stays

The 2.18.0 release notes and the website said that Quinvium Pool would end on 12 December, together with its old server. Instead, on 8 December the pool server moved to a new, much smaller server. Nothing changes for its miners: same address `stratum+tcp://pool.quinvium.com:4444`, same contract, same 1 % fee. The reason behind the original plan still stands, though: please do not all mine in one pool.

## Running without a central server

The rented server that carried the pool, the seed node and the public RPC at launch goes away on 12 December. Everything the mainnet needs has already moved:

- The pool server, the seed node and rpc.quinvium.com have run on one small new server since 8 December.
- The website and the Explorer are static pages on GitHub Pages and read the chain from nodes.
- The Telegram bot runs as a Cloudflare Worker, without a server.
- New nodes find peers through seeds.quinvium.com, a DNS list of community nodes that a GitHub Action keeps up to date, and through a second seed node run by a community member.
- The website, the Explorer and the mobile wallet switch to community nodes when the main node does not answer. rpc-backup.quinvium.com spreads requests over community nodes and checks that each one is on the right chain, up to date and in agreement with the others. The desktop app always uses its own node.

More shared nodes make all of this stronger. In the desktop app it is one switch: *Share node publicly*.

## What shipped this month

12 releases (2.14.1 to 2.18.1) and about 150 merged pull requests, all public on GitHub. The main steps:

- **14–15 Nov**: mainnet launch. 2.15: the app keeps mining in the background, from the menu bar or the tray.
- **16–18 Nov**: 2.16: community nodes (*Share node publicly*), the network keeps working without the main server, a Docker image of the node, and pools that pay their server's gas from the mined rewards.
- **23 Nov**: chain ID 52401 is in the open EVM chain list, so [Chainlist](https://chainlist.org/?search=quinvium) adds Quinvium to MetaMask in one click.
- **26–27 Nov**: Telegram community group with topics. A help bot answers questions in HELP & SUPPORT.
- **1 Dec**: the call for proposals for the first network upgrade opened.
- **2–3 Dec**: 2.17.0: P2P exchange QU ↔ USDT by atomic swap, a pruned node (16.4 GB → 2.7 GB) and the new "Hive" look.
- **4 Dec**: Quinvium Wallet for iOS and Android (a wallet without mining) is in the repository. Store releases are not out yet.
- **5–7 Dec**: 2.18.0 and 2.18.1: faster catch-up after a restart, a sent / confirmed / failed notice under every button that sends a transaction, the app starts at login so its node stays in sync, and a new version of the exchange contract.
- **8 Dec**: the Explorer got a new, cleaner look (more pages follow).
- **8 Dec**: the fifth security review covered the website and the Explorer, and its fixes are live: stricter checks of community nodes, a Content Security Policy and security.txt. Buying on P2P without holding any QU (new in 2.18.0) is switched off until the next version of the exchange contract, because the review found a way for a dishonest seller to cheat such a buyer. No trade was affected.

## P2P market

Since the exchange opened on 2 December, 25 offers have been posted and **1 swap has been completed** (2,663 QU for 2.66 USDT on 3 December). It is early days. The exchange is two contracts and a web page, nobody stands in between, and prices are set only by the people who post offers: [explorer.quinvium.com/p2p](https://explorer.quinvium.com/p2p).

## What's next

- **12 December**: the old server goes away. Miners and wallet users do not need to change anything.
- **Until 31 December**: ideas for Upgrade 1, the first network upgrade, are collected in [GitHub Discussions](https://github.com/Lakylife/quinvium/discussions/114) and in the Forks & Upgrades topic on Telegram. A shortlist follows in early January, then the public QIP process with its fixed minimum times.
- The next app release brings the new seed address and the new Explorer pages.
- A new version of the P2P exchange contract, so that buyers with no QU can trade safely again.

## How you can help

- Spread the hashrate: a smaller pool, solo, or your own pool.
- Run the desktop app ([quinvium.com/download](https://quinvium.com/download/)) with *Share node publicly* on, and open port 30524 so other nodes can connect.
- Post your ideas for Upgrade 1, review the code, report bugs, or help newcomers in the Telegram group.

Reminder: Quinvium has no company, no owner and no marketing budget. Please do not send offers for paid listings, promotion or market making. The answer is always no.

**Links:** [Website](https://quinvium.com) · [Explorer](https://explorer.quinvium.com) · [Source (MIT)](https://github.com/Lakylife/quinvium) · [Whitepaper](https://quinvium.com/whitepaper/) · [X](https://x.com/Quinvium) · [Telegram channel](https://t.me/Quinvium) · [Community group](https://t.me/+imRoGpC_LTRjNmI0) · [Bitcointalk ANN](https://bitcointalk.org/index.php?topic=5600215.0)

*Experimental software, provided as is. Not investment advice.*

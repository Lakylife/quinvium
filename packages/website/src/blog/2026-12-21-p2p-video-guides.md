---
title: Two video guides for P2P trading
date: 2026-12-21
scene: lock
description: Watch a whole QU for USDT trade from the first offer to the last claim, and learn how to take back locked USDT on BscScan yourself if a seller never answers.
image: /video/p2p-trade.jpg
---

P2P trading lets two people swap **QU for USDT on BNB Chain** straight from their own wallets. No company holds the coins, only smart contracts do. Two short videos now show how it works, with English voice and subtitles. You also find them on the [P2P page of the Explorer](https://explorer.quinvium.com/p2p).

## A whole trade, step by step

![A whole P2P trade, step by step](/video/p2p-trade.jpg)

[Watch on YouTube](https://youtu.be/UCLsooFGS_k) · [Watch here (3:25)](/video/p2p-trade.mp4)

The video follows one trade from start to end. The seller uses the Explorer in a browser and the buyer uses the Quinvium desktop app:

1. **The seller posts an offer.** The QU goes into the exchange contract and stays locked there until the offer expires, so every offer in the book is real.
2. **The buyer takes it.** The trade is reserved for the buyer for two hours.
3. **The buyer locks USDT on BNB Chain.** The wallet asks to approve the USDT, to lock it, and then to record the lock on Quinvium so the seller can see it.
4. **The seller locks QU for the buyer.** A bell tells the seller when the buyer's USDT is locked.
5. **The buyer claims the QU.** This reveals the secret of the trade on the chain.
6. **The seller claims the USDT** with that secret.

Each side can get the other's coins only with the secret, and every lock has a deadline. If the other side stops, your coins come back to you.

## Take back locked USDT on BscScan

![Take back locked USDT on BscScan](/video/p2p-refund.jpg)

[Watch on YouTube](https://youtu.be/-_ugqWGSFe0) · [Watch here (2:33)](/video/p2p-refund.mp4)

Did you lock USDT and the seller never locked the QU? Your USDT is safe. Usually the app or the Explorer shows a **Take back USDT** button after the deadline. If it does not, you can do it yourself on BscScan in about two minutes:

1. Open your Lock transaction on BscScan, tab **Logs**, event **Locked**. Topic 1, switched from Dec to Hex, is your lock ID.
2. On the [P2P Vault contract](https://bscscan.com/address/0x732697d57E420d1e5D19cAA4650b8a6A95504e60#readContract), open **Read Contract** and query `getLock` with that ID. State 1 means the USDT is still locked; the timelock is the deadline as a Unix time.
3. After the deadline, open **Write Contract**, connect the wallet you use on BNB Chain, and call `refund` with the same ID.

The USDT always goes back to the address that locked it, whoever presses the button, so nobody else can take it. The error `TooEarly` means the deadline has not passed yet, and `WrongState` means the lock was already claimed or refunded.

P2P Vault on BNB Chain: `0x732697d57E420d1e5D19cAA4650b8a6A95504e60`

Questions? Ask in the [Telegram group](https://t.me/Quinvium) or on [Discord](https://discord.gg/C94MvqUXtN).

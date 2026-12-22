---
title: Take back locked USDT on BscScan
date: 2026-12-21
scene: lock
description: How to take back USDT locked in a P2P trade on BscScan yourself if a seller never answers, with a short video.
image: /video/p2p-refund.jpg
---

![Take back locked USDT on BscScan](/video/p2p-refund.jpg)

[Watch on YouTube](https://youtu.be/-_ugqWGSFe0) · [Watch here (2:33)](/video/p2p-refund.mp4)

Did you lock USDT and the seller never locked the QU? Your USDT is safe. Usually the app or [your trades in the Explorer](https://explorer.quinvium.com/p2p) show a **Take back USDT** button after the deadline. If it does not, you can do it yourself on BscScan in about two minutes:

1. Open your Lock transaction on BscScan, tab **Logs**, event **Locked**. Topic 1, switched from Dec to Hex, is your lock ID.
2. On the [P2P Vault contract](https://bscscan.com/address/0x732697d57E420d1e5D19cAA4650b8a6A95504e60#readContract), open **Read Contract** and query `getLock` with that ID. State 1 means the USDT is still locked; the timelock is the deadline as a Unix time.
3. After the deadline, open **Write Contract**, connect the wallet you use on BNB Chain, and call `refund` with the same ID.

The USDT always goes back to the address that locked it, whoever presses the button, so nobody else can take it. The error `TooEarly` means the deadline has not passed yet, and `WrongState` means the lock was already claimed or refunded.

P2P Vault on BNB Chain: `0x732697d57E420d1e5D19cAA4650b8a6A95504e60`

Questions? Ask in the [Telegram group](https://t.me/Quinvium) or on [Discord](https://discord.gg/C94MvqUXtN).

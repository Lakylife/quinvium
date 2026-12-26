---
title: A paused P2P trade and a coin rendered in Blender
date: 2026-12-26
scene: send
description: How a buyer reused a deposit after reloading the page, where to check mining concentration and what the local Compute trial showed.
---

The buyer’s wallet showed no USDT left. The funds were already in a deposit for a buy offer, so after an interruption the buyer could resume without locking USDT twice.

That was one of [27 P2P checks](https://github.com/Lakylife/quinvium/actions/runs/51903381903/job/160471824026) that passed on two local chains in [pull request #282](https://github.com/Lakylife/quinvium/pull/282).

**Release update, 26 December.** [Desktop 2.21.1](https://github.com/Lakylife/quinvium/releases/tag/v2.21.1) has been published for Windows and Intel Macs. [Wallet 1.2.1](https://github.com/Lakylife/quinvium/releases/tag/mobile-v1.2.1) is available as source code for iPhone and Android. It is not in the app stores.

## What you can see today

[Network transparency](/transparency/) and the [roadmap](/roadmap/) are live in eight languages. Try comparing the largest mining share over an hour and a week. The figures group work by reward address. Many miners can share one pool address, so the numbers cannot identify individual machines.

Desktop 2.21.1 warns when rewards are concentrated and offers smaller compatible pools. Switching is voluntary. **Ethash, QU issuance and deployed smart contracts remain unchanged.**

## Picking up a trade

In the merged code, the Explorer and mobile wallet can resume pending approvals, deposits and purchase offers. The Explorer shows fees, seller activity and refund deadlines. Mobile shows which deposits you can withdraw. If a seller never responds, our [guide to recovering locked USDT](/blog/p2p-video-guides/) walks through the refund.

The update also restricts access to extension and embedded wallet storage and gives the support assistant P2P guidance and aggregate mining data.

After the merge, [720 Linux tests](https://github.com/Lakylife/quinvium/actions/runs/51903381903/job/160471823964) and [104 mobile tests](https://github.com/Lakylife/quinvium/actions/runs/51903381902) passed. [Two independent builds](https://github.com/Lakylife/quinvium/actions/runs/51901427293) produced identical portable node archives. New tools check release files against their published checksums.

## A coin made of pixels

In a local [Quinvium Compute](https://github.com/Lakylife/quinvium/tree/main/packages/compute) trial, Blender rendered a 1920 × 1080 coin image at 96 samples. One operator played both buyer and provider. The quote was simulated and **0 QU changed hands**. A follow-up test used separate local folders for the buyer and the worker and verified that the two copies of the image matched. There is no marketplace or payment system.

## Verifying the release

The app checks [the checksum list](/downloads/2.21.1/SHA256SUMS.txt) against GitHub and the [Notary record in block 241,707](https://explorer.quinvium.com/tx/0x2e9c1cc9154ee7371e31062d18510f28094c4bba62f8a633cb99b094c94ee291). Windows and macOS builds remain unsigned, and automatic remote installs remain off for the mainnet desktop app.

Quinvium has yet to undergo an independent security audit. You can [report a vulnerability privately](https://github.com/Lakylife/quinvium/security/advisories/new). No reward is promised. [Post-quantum migration](https://github.com/Lakylife/quinvium/blob/main/docs/MIGRATION-PLAN.md) is still a plan. We’re reviewing the site’s privacy notices and how it connects to public nodes.

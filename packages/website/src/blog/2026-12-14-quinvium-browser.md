---
title: Quinvium Browser, a web browser with the wallet built in
date: 2026-12-14
scene: icon
description: A free browser for macOS and Windows with Quinvium Wallet beside the page, .qu names in the address bar, private and Tor windows, and one-click updates checked on the chain. Version 0.2.0 is a beta.
image: /img/blog/quinvium-browser.png
---

**Quinvium Browser 0.2.0** is out, free, for macOS and Windows. Download it at [quinvium.com/browser](/browser/) or from the [GitHub release](https://github.com/Lakylife/quinvium/releases/tag/browser-v0.2.0). It is a beta, so expect rough edges, and please tell us about them.

![Quinvium Browser with its start page, Quinvium Home, showing the latest blocks of the network.](/img/b_home.webp)

## What it does

- **The wallet beside the page.** Quinvium Wallet opens in a pane next to the website, with no extension to install. Sites find it as `window.ethereum`, and you approve every connection and signature in the pane.
- **.qu names in the address bar.** Type a .qu name, an address, a transaction hash or a block number, and it opens. The start page, Quinvium Home, shows the network live.
- **Private and Tor windows.** A private window keeps nothing once you close it. A Tor window hides your IP address from websites and opens .onion sites too.
- **Your way to the web.** Connect directly, through Tor or through your VPN provider's proxy. Bookmarks and history stay on your computer, and history clears with one click.
- **Eight languages:** English, Czech, German, Spanish, French, Japanese, Chinese and Arabic, in light and dark.

![The wallet pane opens beside the page.](/img/b_wallet.webp)

## Updates you can check

When a new version is out, an Update button appears in the toolbar. One click downloads it, but the browser installs it only when its checksum matches all three of these:

1. the list SHA256SUMS.txt in the GitHub release,
2. the same list on quinvium.com,
3. the record of that list in the Notary contract on the Quinvium chain, made by the release address `0x8a92FCDd65435CCb099e9e85F732BF008cdC78af`.

The release key is not kept on GitHub or on the website, so whoever takes over one of them still cannot push a fake update. If any of the three is missing or does not match, nothing is installed.

You can check the record of 0.2.0 yourself. In the [Explorer](https://explorer.quinvium.com/), open Apps, Notary, Verify. Paste the fingerprint of the list (or choose the SHA256SUMS.txt you downloaded) and the release address:

```
0x76d71ab669af93f925067750fdd9f0217cf006a5434ff42e69fc83b98d4aac2b
0x8a92FCDd65435CCb099e9e85F732BF008cdC78af
```

It shows Valid, recorded on 14 December 2026 in [this transaction](https://explorer.quinvium.com/tx/0x2667c91e26ef98a3868522bf43b1c155b9b52b5367b6ff02d452e09aa2d49b2c).

## First launch

The builds are not code-signed yet, so macOS and Windows warn you the first time you open them.

- **macOS 13 or later**, Apple silicon or Intel: unzip and move Quinvium Browser to Applications. If macOS cannot verify the developer, open System Settings, Privacy and Security, and click Open Anyway.
- **Windows 10 or 11**, 64-bit: unzip to a folder you keep and start Quinvium Browser.exe. There is nothing to install. If SmartScreen says Windows protected your PC, click More info, then Run anyway.

Download only from quinvium.com or GitHub, and check the SHA-256 against [SHA256SUMS.txt](/downloads/browser/0.2.0/SHA256SUMS.txt) before you run anything. Builds from anywhere else may be fake.

## It is a beta

Quinvium Browser runs on Chromium, like Chrome, but it is new. If something breaks, tell us on [GitHub](https://github.com/Lakylife/quinvium/issues), in [Telegram](https://t.me/Quinvium) or in [Discord](https://discord.gg/C94MvqUXtN). Its code is open in [packages/browser](https://github.com/Lakylife/quinvium/tree/main/packages/browser), and like the rest of Quinvium it is built by the community, with no company behind it.

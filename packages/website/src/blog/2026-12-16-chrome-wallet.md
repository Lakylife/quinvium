---
title: Quinvium Wallet is in the Chrome Web Store
date: 2026-12-16
scene: lock
description: Install Quinvium Wallet for Chrome, Edge and Brave from the Chrome Web Store. Version 2.19.2 stays unlocked for as long as you choose, shows balances with two decimal places and has clearer settings.
image: /img/blog/chrome-wallet.png
---

**Quinvium Wallet for Chrome** is now in the [Chrome Web Store](https://chromewebstore.google.com/detail/quinvium-wallet/fdmdpddbhphlejnehmkkffaiheehiljd). Click Add to Chrome and it is ready, with no zip file and no Developer mode. Edge and Brave install it from the same page. The wallet updates itself from the store, so you always have the latest version.

The [download page](/download/) now links to the store too. The zip stays in every [GitHub release](https://github.com/Lakylife/quinvium/releases), with its SHA-256 in SHA256SUMS.txt, for anyone who wants to check the build against the code.

![Three screens of Quinvium Wallet for Chrome: the lock time, the settings and a payment review with the network highlighted.](/img/blog/chrome-wallet.png)

## What is new in 2.19.2

Version 2.19.2 is the first update through the store. Chrome installs it by itself once the store has reviewed it.

- **It stays unlocked.** You type the password once, and the wallet stays unlocked for a day since you last used it, also while websites connect and ask for signatures. In Settings, Lock after inactivity, choose anything from 15 minutes to 30 days, or Until I lock it. The lock button locks it at once.
- **Optional: unlocked after a browser restart.** Chrome forgets an unlocked wallet when it closes. If you want to skip the password after a restart, turn on Stay unlocked after the browser restarts. It is off unless you turn it on, because anyone who opens your browser could then use the wallet. Payments and connections still need your approval. The kept copy is encrypted with a key the browser will not hand out, and it is deleted when the wallet locks, when the time runs out and when you log out.
- **The approval window opens where you look.** When a website asks to connect or sign, the window opens at the top right of the browser window you are using, not at the edge of the screen.
- **Two decimal places.** Balances and the Available amount in Send now read like 10759.53 QU instead of 10759.53735368844310214. The rest is cut off, never rounded up, so the wallet never shows more than you have. Settings, Decimal places offers 2, 4, 6 or all. What you send and the fees keep their full precision.
- **The Quinvium symbol.** Show the currency as now shows the real Quinvium symbol next to QU, not a question mark.
- **Clearer settings.** Every setting has its own page: language, currency, decimal places, lock time, node, connected sites, recovery phrase and private key.
- **The network stands out.** The network's name, such as Quinvium, is highlighted in the payment review, the asset detail and every approval window, so you always see where your coins go.

## Same rules as before

Your recovery phrase and keys stay on your computer, encrypted with your password, and you approve every connection and signature. The update asks for no new permissions. Read more in the [privacy policy](/privacy/).

Found a bug, or missing something? Tell us on [GitHub](https://github.com/Lakylife/quinvium/issues), in [Telegram](https://t.me/Quinvium) or in [Discord](https://discord.gg/C94MvqUXtN). The wallet's code is open in [packages/extension](https://github.com/Lakylife/quinvium/tree/main/packages/extension), and like the rest of Quinvium it is built by the community, with no company behind it.

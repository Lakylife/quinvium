---
title: Life of a Quinvium transaction
date: 2026-12-11
scene: send
description: What happens in the 15 seconds after you press Send: signed on your device, spread across the network, sealed by a miner, checked by every node.
image: /img/blog/transaction-life.png
---

You press Send. About 15 seconds later, the whole network has checked your math. No bank approves it, no company can freeze it, and nobody has to give permission. Here is what happens in between, and who is involved.

![Life of a Quinvium transaction: sign, broadcast, relay, mine, verify. 4 QU block reward, about 15 s blocks, 100 % of fees to the miner, no premine.](/img/blog/transaction-life.webp)

## 1. Sign

Your wallet signs the transaction on your device with your private key (ECDSA, the same as in Ethereum). The key never leaves the wallet: not to a server, not to a node, not to anyone. What leaves your device is only the signed transaction, and a signature cannot be turned back into the key.

The chain ID 52401 is part of the signature, so the same transaction cannot be replayed on another network.

## 2. Broadcast

The wallet sends the signed transaction to any public node. It can be rpc.quinvium.com, a node shared by someone in the community, or your own node in the [Quinvium app](/download/). The node checks the signature, the nonce (so nothing can be sent twice) and the fee, then keeps the transaction in its mempool, the queue of transactions waiting for a block.

## 3. Relay

Nodes pass the transaction on to each other over encrypted peer-to-peer links until every node knows about it. There is no central server in this step. A new node finds its first peers through seed nodes and through seeds.quinvium.com, a list of community nodes that is kept up to date automatically.

## 4. Mine

Miners pick transactions from the mempool and race to find an Ethash proof of work for the next block. The difficulty is adjusted every block so that a new block comes about every 15 seconds. The miner who finds it gets the block reward of 4 QU and 100 % of the fees in that block. Nothing is burned.

Most miners mine in a pool. On Quinvium a pool can be a smart contract: every share is a real block header, the contract checks its proof of work with a built-in precompile, and the rewards are split on-chain (PPLNS). The operator cannot fake shares and never holds the miners' coins. See [Mining](/mining/) for how to start.

## 5. Verify

Every node runs the new block again in the EVM and accepts it only if the result matches: the balances, the contract state and the hash of the state. A block that credits someone coins out of thin air, changes a signed amount or breaks the supply cap is simply rejected by every other node. Nobody is trusted, everything is checked.

## Who was in the middle?

Nobody. Your wallet, the nodes run by the community and the miners. There is no company behind Quinvium, no owner and no premine: every QU in existence was mined, by anyone with a graphics card.

The full consensus rules are public in [docs/SPECIFICATION.md](https://github.com/Lakylife/quinvium/blob/main/docs/SPECIFICATION.md), and the design is explained in the [whitepaper](/whitepaper/). You can follow any transaction in the [Explorer](https://explorer.quinvium.com).

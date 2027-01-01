---
qip: XXXX
title: Slower DAG growth with Ethash epochs of 60,000 blocks
author: Lakylife
status: Draft
created: 2027-01-02
review-ends: 2027-02-09          # if Review starts on 10 January 2027
testnet-fork: 540000             # proposed, about 4 March 2027
mainnet-fork: 1560000            # proposed, about 14 August 2027
---

## Summary

From block 1,560,000 on, an Ethash epoch lasts 60,000 blocks instead of 30,000, so the DAG grows half as fast. Epoch numbers are counted from the new length, which takes the DAG from 1.40 GiB to 1.20 GiB at the fork. The rest of Ethash does not change: the seed hash, the cache and the DAG still follow from the epoch number alone. The idea comes from discussion [#258](https://github.com/Lakylife/quinvium/discussions/258) and from [ECIP-1099](https://ecips.ethereumclassic.org/ECIPs/ecip-1099) on Ethereum Classic.

## Motivation

Mining needs the whole DAG in the memory of the graphics card. The DAG grows by 8 MiB every 30,000 blocks, about every 5 days, which is 0.54 GiB a year. When it outgrows a card, that card stops mining. With this change it happens at twice the block height:

| The DAG outgrows | Today's rules | With this QIP |
| --- | --- | --- |
| 2 GiB | block 3,840,000, about September 2028 | block 7,680,000, about July 2030 |
| 3 GiB | block 7,680,000, about July 2030 | block 15,360,000, about March 2034 |
| 4 GiB | block 11,520,000, about May 2032 | block 23,040,000, about December 2037 |

The dates use the average of 15.14 seconds per block since launch. In practice a card drops out somewhat earlier, because it needs memory for more than the DAG.

If nothing is done, nothing breaks, but owners of small cards leave sooner. The DAG is only 1.07 GiB today, so there is no hurry. As a part of Upgrade 1 the change does not need a fork of its own later.

This is not a defence against ASICs, see Security considerations.

## Specification

`FORK` is the fork height: 1,560,000 on mainnet and 540,000 on testnet. It must be a multiple of 60,000.

```
length(n) = 30 000 if n < FORK, otherwise 60 000
epoch(n)  = n // length(n)
first(n)  = epoch(n) × length(n)          the first block of the epoch that contains n
```

1. **Proof of work.** `(mix, result) = hashimoto(sealHash, nonce, epoch(number))`, and a header is valid under the same conditions as today. Only the function `epoch` is new. The seed hash, the cache size, the cache, the DAG size and the DAG are the same functions of the epoch number as before. In particular, the seed hash is `keccak256` applied `epoch(number)` times to 32 zero bytes, with the new epoch number.
2. **Proof-of-work check at `0x0000000000000000000000000000000000000100`.** Let `b` be the height of the block being executed. The function returns empty output for a header with `number < first(first(b) - 1)`. If `first(b)` is 0, no header is too old. This replaces the comparison of epoch numbers in section 10 of the [specification](../SPECIFICATION.md) and gives the same answers below `FORK`. The price, the input and the seven words of output do not change.
3. **Fork entry.** The rule is `epochLength: 60000` in `network.forks`, at the height `FORK`. The fork identifier follows from the height as in section 10.

## Rationale

**The seed hash uses the new epoch number.** ECIP-1099 keeps counting the seed in steps of 30,000 blocks. This QIP does not, for two reasons.

- Mining programs learn the epoch from the seed hash. In [EthereumStratum/1.0.0](https://github.com/nicehash/Specifications/blob/master/EthereumStratum_NiceHash_v1.0.0.txt) a job carries nothing else about it. With this QIP an Ethash program that reads the seed hash finds epoch 26 and builds the right DAG without an update. With the seed of ECIP-1099 it would find epoch 52 and build a wrong one. The Etchash mode of mining programs would not help: by default it switches at epoch 390, the fork of Ethereum Classic.
- The node stores the cache of an epoch as `cache-<epoch>.bin`. With the seed of ECIP-1099 there would be two different caches for epoch 26, one for blocks 780,000 to 809,999 and one from the fork on. They have the same name and the same size, so a node could load the wrong one and reject valid blocks.

**A multiple of 60,000.** The old epoch number is then even, it halves exactly, and no epoch starts in the middle of another one.

**Block 1,560,000, not 1,500,000.** The call for proposals said around block 1,500,000. The testnet fork must start at a multiple of 60,000 too, and the first one after Last Call is block 540,000, about 4 March. With 60 days on testnet and 90 days of notice the earliest day for mainnet is 1 August. Block 1,500,000 is expected on 3 August, which leaves two days of reserve. Block 1,560,000 leaves almost two weeks.

**Alternatives.** Stopping the growth completely is a bigger step away from Ethash, with less experience behind it. A new mining algorithm is a separate topic, see [#226](https://github.com/Lakylife/quinvium/discussions/226).

## Security considerations

- **Epochs that return.** Blocks from the fork on use caches and DAGs that the network already used from block 780,000. Nothing depends on a DAG being new: anyone can compute any epoch in advance, and the work is bound to the seal hash of the header.
- **Old headers in the proof-of-work check.** If the function kept comparing epoch numbers, a contract called at block 1,560,000 could send it headers back to block 750,000, and every node would have to load or rebuild the old caches, which can take seconds for each epoch. The rule on heights prevents this: at block 1,560,000 the oldest accepted header is 1,530,000.
- **Miners that do not update.** Their hashrate is missing after the fork until they do. The difficulty adjusts over the next 60 blocks.
- **ASICs.** Slower growth also keeps older ASICs with little memory in use for longer. It does not change how an ASIC compares with a graphics card.
- **Trust.** The QIP adds no key, owner or fee recipient. Supply, rewards and the difficulty rule stay the same.

## Backwards compatibility

A node without this rule computes a different `mixHash` and rejects block 1,560,000. Its fork identifier no longer matches either, so it disconnects from the network.

Wallets, contracts, pool contracts and the bridge need no change. The header format, transactions and the answers of the proof-of-work check stay the same.

Miners and pool operators should check how their software finds the epoch:

| What the software uses | After the fork |
| --- | --- |
| The seed hash | Works without an update |
| The block number divided by 30,000 | Builds the wrong DAG and needs an update. This is true for Quinvium Miner, and for ethminer over ETHPROXY when a job carries the block number. |
| A pool that checks shares by block number | Needs `epoch(n)` from this QIP |

The node's Stratum server and `eth_getWork` should leave out the block number from the fork on, so that programs like ethminer fall back to the seed hash.

Nobody can say in advance how closed-source programs and ASIC firmware behave. lolMiner, T-Rex and TeamRedMiner have to mine across the fork on testnet in both Stratum modes before the mainnet release, and the results belong in this pull request.

## Test vectors

Epochs on mainnet:

| Block | Epoch | First block | Seed hash | Cache (bytes) | DAG (bytes) |
| --- | --- | --- | --- | --- | --- |
| 1,529,999 | 50 | 1,500,000 | `0xabad8f99f3918bf903c6a909d9bbc0fdfa5a2f4b9cb1196175ec825c6610126c` | 23,330,752 | 1,493,171,584 |
| 1,530,000 | 51 | 1,530,000 | `0xe71828fc57e8425d0dd0b77ace7b2030cfa18afd2f5d5513a3eef30729508fae` | 23,459,008 | 1,501,559,168 |
| 1,559,999 | 51 | 1,530,000 | as above | as above | as above |
| 1,560,000 | 26 | 1,560,000 | `0xb15bb3623092c525165d45efa2d08540708d90d033aaa9fe4be8fd16ff904df0` | 20,184,896 | 1,291,844,992 |
| 1,619,999 | 26 | 1,560,000 | as above | as above | as above |
| 1,620,000 | 27 | 1,620,000 | `0xc4e19b439d86b4e7cee42d39fbeb4b73364a36cef575d4a7ca649f0869c9d79c` | 20,315,968 | 1,300,234,112 |

Complete Ethash results. The nonce is the block number as 8 bytes, big-endian:

| Block | Seal hash | Mix | Result |
| --- | --- | --- | --- |
| 1,559,999 | `0x6449b8919f1a9ae7ba4aa334edff3a0a5da26e4a73c3b55c08ec57ee07022661` | `0xedb23635ffce8a55f790650bd20d5c406b4f93bfd0586ae06cefa3a6409d09d6` | `0x21015cc50b0ca034781e850fc1173f7f87fc0a44e79ed386bd099deb34a93bbe` |
| 1,560,000 | `0x24bcfdb858fb29bc914acf582b3c35a15120ea784035e07a437282001397da42` | `0x595caa2ed7dfefed6685bbf2c429f153f635fdab35f8c72da484227df730bd59` | `0xdc22ed184edaf68c99fa14cad6448bb6e180a1e7c05af05ce474c8db492f9703` |
| 1,619,999 | `0xfbd71e49353408e4a0d7d7b04371b1e44a89933de8eeeb54b86c90446bf23909` | `0xf5d91e5f90639d64048fc2766a3b80f80f2439c52c64a0b1402d876fe96459bf` | `0xbebd1acfa78ae9b636c6c47a82350e0a01b0e9d14d0b6767be2a80a419e0ea02` |
| 1,620,000 | `0xeb412f27491d3419ee1cc028c6c9b4aeb9ddaacc7d24a58abee07aaaffc55ed2` | `0xca69946207d986f14cd3c1fa5252c021863bd0b5b94cf60da91c0117f6fe9dbb` | `0xd239e22a1468a704765a8eb3215e64d744e5afae4abdf97361df56d0f3e58114` |

Three independent implementations give these values: the node (JavaScript), Quinvium Miner (Rust) and the C++ library [ethash](https://pypi.org/project/ethash/) 1.1.0.

Oldest header the proof-of-work check accepts:

| Block being executed | Oldest accepted header |
| --- | --- |
| 1,559,999 | 1,500,000 |
| 1,560,000 | 1,530,000 |
| 1,619,999 | 1,530,000 |
| 1,620,000 | 1,560,000 |

Fork identifiers, if Upgrade 1 is the only new fork:

| Network | Blocks | `hash` | `next` |
| --- | --- | --- | --- |
| mainnet | 1 to 1,559,999 | `0xd5d3a644` | 1,560,000 |
| mainnet | from 1,560,000 | `0x783e6680` | 0 |
| testnet | 1 to 539,999 | `0xfb08080f` | 540,000 |
| testnet | from 540,000 | `0xfd6ff71a` | 0 |

The existing golden hashes stay as they are. New golden tests for both sides of the fork come with the implementation.

## Reference implementation

It follows as a separate pull request during Review. A prototype on commit `086b2f1` gives the values above and passes all existing tests of the node, and a dev chain with the fork at block 60,000 was mined across it. It showed what has to change together with the rule:

- `Pow.cache` keeps the three highest epoch numbers. After the fork it would throw the new cache away after every block.
- `Pow.prepareFor` prepares epoch + 1. Before the fork it has to prepare epoch 26, not 52.
- `precompiles.js` and `pow-jobs.js` compare epoch numbers.
- The CPU miner, which mines the testnet, and Quinvium Miner divide the block number by 30,000 themselves.

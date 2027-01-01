---
qip: XXXX
title: P-256 signature check, block hash history and the CLZ opcode
author: Lakylife
status: Draft
created: 2027-01-02
review-ends: 2027-02-09          # if Review starts on 10 January 2027
testnet-fork: 540000             # proposed, about 4 March 2027
mainnet-fork: 1560000            # proposed, about 14 August 2027
---

## Summary

Three additions to the EVM that are already final in Ethereum: a check of P-256 signatures ([EIP-7951](https://eips.ethereum.org/EIPS/eip-7951)), a contract with the hashes of the last 8,191 blocks ([EIP-2935](https://eips.ethereum.org/EIPS/eip-2935)) and the opcode CLZ ([EIP-7939](https://eips.ethereum.org/EIPS/eip-7939)). One thing differs from Ethereum: the signature check has the address `0x…0101`, because `0x…0100` is the proof-of-work check on Quinvium. The ideas come from the call for proposals, discussion [#114](https://github.com/Lakylife/quinvium/discussions/114).

## Motivation

- **P-256 signatures.** Passkeys on phones and many hardware security modules sign with the curve P-256. Today a contract can check such a signature only in Solidity, which costs about 250,000 gas with OpenZeppelin Contracts 5.6.1. With this QIP the check costs 6,900 gas, so contract wallets and multisigs can accept these keys.
- **Block hash history.** A contract sees the hashes of the last 256 blocks, about one hour. With the history contract it sees 8,191, about 34 hours, so it can also check what happened in a block from yesterday.
- **CLZ.** Mathematical and compression libraries often count leading zero bits. The fastest Solidity version takes about 184 gas, the opcode takes 5.

If nothing is done, nothing breaks. Passkey wallets stay expensive and contracts keep a one-hour view of the chain.

## Specification

`FORK` is the fork height: 1,560,000 on mainnet and 540,000 on testnet. It is the same fork as in the QIP for slower DAG growth. The three parts do not depend on each other or on that QIP, so review can drop any of them.

From `FORK` on, the EVM follows the Shanghai rules plus EIP-1153, EIP-5656, EIP-6780, EIP-7823, EIP-7883 and EIP-7939.

### 1. P-256 signature check

Precompile at `0x0000000000000000000000000000000000000101`. Everything except the address is as in EIP-7951:

- **Input:** exactly 160 bytes: the message hash, `r`, `s`, `qx` and `qy`, 32 bytes each, big-endian.
- **Output:** 32 bytes with the value 1 when the signature is valid, otherwise empty. A wrong input never reverts.
- **Price:** always 6,900 gas. With less gas the call fails with out of gas.

The address counts as a precompile under EIP-2929, so it is warm from the start of every transaction.

### 2. Block hash history

- At the height `FORK`, before the first transaction, the account `0x0000F90827F1C53a10cb7A02335B175320002935` gets the code below and nonce 1. Its balance does not change. This is how Quinvium adds system contracts in a fork already.
- In every block `n >= FORK`, after that step and before the first transaction, the storage slot `(n - 1) mod 8191` of this account is set to `parentHash`. The node writes the slot directly, which the EIP allows. It costs no gas, leaves no log and does not make the account or the slot warm.
- Hashes of blocks before `FORK - 1` are not filled in. The contract answers zero for them as long as they are in its range.
- The opcode `BLOCKHASH` does not change.

Code, 83 bytes, the same as on Ethereum, `keccak256` `0x6e49e66782037c0555897870e29fa5e552daf4719552131a0abce779daec0a5d`:

```
0x3373fffffffffffffffffffffffffffffffffffffffe14604657602036036042575f35600143038111604257611fff81430311604257611fff9006545f5260205ff35b5f5ffd5b5f35611fff60014303065500
```

### 3. CLZ

Opcode `0x1e`, price 5 gas. It takes one word from the stack and returns the number of zero bits before the highest set bit, or 256 for zero.

## Security considerations

- **Time to verify a block.** A full block may use 15,000,000 gas, and a new one comes every 15 seconds. We filled such a block with one operation at a time and measured how long the node's EVM set-up needs (EthereumJS 10.1.3, Node.js 24, one server with an Intel Xeon processor):

  | The block is full of | Time |
  | --- | --- |
  | BN254 additions, the slowest precompile of today in this test | 6.8 s |
  | P-256 checks | 4.2 s |
  | CLZ | 1.1 s |
  | MUL, for comparison with CLZ | 0.9 s |

  The prices from Ethereum are therefore enough for both.
- **One signature, two forms.** If `(r, s)` is valid, `(r, n - s)` is valid too. A contract must not use a signature as a unique number against replay.
- **Contracts that expect the check at `0x…0100`.** They call the proof-of-work check, which answers a 160-byte input with nothing and takes 100,000 gas. A wrong signature can therefore never pass as valid. See Backwards compatibility.
- **Block hashes.** The contract holds the hashes of the branch that is being executed, and a reorganisation changes them with the rest of the state. Whoever relies on a hash should wait for enough blocks above it. A miner can influence a block hash, so it is not a source of randomness.
- **Own code in the node.** EthereumJS 10.1.3 contains EIP-2935 only inside `runBlock`, which this node does not use. The node writes the slot itself, in a few lines that need the same review as any other consensus code.
- **Trust.** The QIP adds no key, owner or fee recipient. Only the node can write to the history contract.

BLS12-381 (EIP-2537) is not part of this QIP. In the same test a block full of G1 additions took 51 s and a block full of G2 additions 65 s, because the library runs the full check of every point. ML-DSA (EIP-8355) is not part of it either: it is a draft in Ethereum and EthereumJS does not contain it.

## Backwards compatibility

A node without these rules computes a different state root and rejects block 1,560,000. Its fork identifier no longer matches either, so it disconnects from the network.

Contracts that are already deployed keep working. Before the fork `0x1e` is an invalid instruction, `0x…0101` is an empty address and the history contract does not exist. The proof-of-work check at `0x…0100` keeps its price, input and output.

Libraries written for Ethereum look for the signature check at `0x…0100`. `P256.verify` in OpenZeppelin Contracts 5.6.1, for example, finds nothing there and falls back to its Solidity code. The result is right, but the two attempts add about 200,000 gas. Contracts for Quinvium should call `0x…0101`.

## Test vectors

P-256, input as five words. All 781 [official vectors](https://github.com/ethereum/EIPs/blob/master/assets/eip-7951/test-vectors.json) must give the same answer at `0x…0101`. Their `Gas` column shows 3,450, the price here is 6,900.

| Word | Valid signature | Wrong signature |
| --- | --- | --- |
| hash | `bb5a52f42f9c9261ed4361f59422a1e30036e7c32b270c8807a419feca605023` | `bb5a52f42f9c9261ed4361f59422a1e30036e7c32b270c8807a419feca605023` |
| r | `2ba3a8be6b94d5ec80a6d9d1190a436effe50d85a1eee859b8cc6af9bd5c2e18` | `d45c5740946b2a147f59262ee6f5bc90bd01ed280528b62b3aed5fc93f06f739` |
| s | `4cd60b855d442f5b3c7b11eb6c4e0ae7525fe710fab9aa7c77a67f79e6fadd76` | `b329f479a2bbd0a5c384ee1493b1f5186a87139cac5df4087c134b49156847db` |
| qx | `2927b10512bae3eddcfe467828128bad2903269919f7086069c8c4df6c732838` | `2927b10512bae3eddcfe467828128bad2903269919f7086069c8c4df6c732838` |
| qy | `c7787964eaac00e5921fb1498a60f4606766b3d9685001558d1a974e7341513e` | `c7787964eaac00e5921fb1498a60f4606766b3d9685001558d1a974e7341513e` |
| output | 32 bytes, value 1 | empty |

Block hash history on mainnet:

| After block | Slot | Value |
| --- | --- | --- |
| 1,559,999 | any | the contract does not exist |
| 1,560,000 | 3,709 | hash of block 1,559,999 |
| 1,560,000 | 3,708 | zero |
| 1,560,001 | 3,710 | hash of block 1,560,000 |

A call to the contract while block `n` is being executed returns the hash for heights from `n - 8191` to `n - 1` and reverts for any other height and for an input that is not 32 bytes long.

CLZ:

| Input | Result |
| --- | --- |
| 0 | 256 |
| 1 | 255 |
| `0x4000…00` | 1 |
| `0x7fff…ff` | 1 |
| `0x8000…00` | 0 |
| `0xffff…ff` | 0 |

The fork identifiers are the ones in the QIP for slower DAG growth. The existing golden hashes stay as they are. New golden tests come with the implementation.

## Reference implementation

It follows as a separate pull request during Review. A prototype on commit `086b2f1` runs the three parts on a dev chain that crosses the fork, a second node verifies the same blocks, and all 781 official vectors pass at `0x…0101`. All existing tests of the node pass with it. The signature check is the function from EthereumJS, registered at the other address.

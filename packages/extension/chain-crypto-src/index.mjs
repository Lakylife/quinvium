// What Quinvium Wallet needs for Bitcoin and Solana and ethers does not have: building and signing Bitcoin transactions,
// Bitcoin addresses, base58 and Ed25519. Everything else (phrase, HD keys, hashes) comes from ethers.
export { ed25519 } from '@noble/curves/ed25519.js';
export { base58 } from '@scure/base';
export { Address, NETWORK, OutScript, Transaction, WIF, p2wpkh } from '@scure/btc-signer';

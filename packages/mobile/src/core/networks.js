// The built-in networks. The same values as the desktop app and the browser extension (packages/extension/background.js),
// so an account restored from the same phrase shows the same coins everywhere.

import { local4 } from './p2p4-local.js';

export const MAINNET = 52401;
export const TESTNET = 52402;

/** Accounts are m/44'/60'/0'/0/n, as in the desktop app and the extension. */
export const HD_BASE = "m/44'/60'/0'/0";

export const NETWORKS = {
  [MAINNET]: {
    chainId: MAINNET,
    name: 'Quinvium',
    label: 'Mainnet',
    symbol: 'QU',
    // The network's own node. When it does not answer, the wallet reads from community nodes (see nodes.js).
    rpc: ['https://rpc.quinvium.com'],
    // Lists of checked community nodes published with the website and the Explorer (ops/pages/nodes.mjs).
    lists: ['https://quinvium.com/nodes.json', 'https://explorer.quinvium.com/nodes.json'],
    // A node must show this genesis block, not only the chain ID.
    genesis: '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39',
    explorer: 'https://explorer.quinvium.com',
  },
  [TESTNET]: {
    chainId: TESTNET,
    name: 'Quinvium Testnet',
    label: 'Testnet',
    symbol: 'tQU',
    rpc: ['https://rpc1.quinvium.com'],
    lists: [],
    genesis: '0x4845f69c270efcf1f74a789a9ad85d31a5128a1907a7fdf5d1dd131eebaed121',
    explorer: 'https://testnet.quinvium.com',
  },
};

export const networkOf = (chainId) => local4?.network ?? NETWORKS[chainId] ?? NETWORKS[MAINNET];

export const explorerTx = (net, hash) => `${net.explorer}/tx/${hash}`;
export const explorerAddress = (net, address) => `${net.explorer}/address/${address}`;
export const explorerBlock = (net, number) => `${net.explorer}/block/${number}`;
export const explorerToken = (net, token) => `${net.explorer}/token/${token}`;

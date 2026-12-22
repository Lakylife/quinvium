// Explorer operator settings. A WalletConnect Project ID is free at dashboard.reown.com.
// If it stays empty, the page asks the visitor for it and stores it only in their browser.
// rpc: nodes for the Explorer on a domain, for example ['https://rpc1.example.org', 'https://rpc2.example.org']. The Explorer picks
// the one with the highest block and switches to the next on failure. An empty array: the node the page was loaded from.
// The Explorer on Quinvium domains reads from its network's public node: explorer.quinvium.com mainnet, testnet.quinvium.com testnet.
// quinscan.org is a second address of the mainnet Explorer (its own GitHub Pages copy, same files).
// Elsewhere (the Explorer in the app, your own node) from the node it was loaded from.
const MAINNET = { chainId: 52401, genesis: '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39' };
window.AETHER_CONFIG = {
  walletConnectProjectId: '',
  rpc: ({
    'explorer.quinvium.com': ['https://rpc.quinvium.com'],
    'quinscan.org': ['https://rpc.quinvium.com'],
    'www.quinscan.org': ['https://rpc.quinvium.com'],
    'testnet.quinvium.com': ['https://rpc1.quinvium.com'],
  })[location.hostname] ?? [],
  // The chain shown on a Quinvium domain. Community nodes and the visitor's own node are used only when they show the same
  // chain ID and genesis block. Empty elsewhere: the Explorer in the app or on a node trusts that node.
  expect: ({
    'explorer.quinvium.com': MAINNET,
    'quinscan.org': MAINNET,
    'www.quinscan.org': MAINNET,
    'testnet.quinvium.com': { chainId: 52402, genesis: '0x4845f69c270efcf1f74a789a9ad85d31a5128a1907a7fdf5d1dd131eebaed121' },
  })[location.hostname] ?? null,
  // The P2P market (order book, chart, new offers) runs in the app, the mobile wallet and on people's own nodes. The public
  // Explorer's /p2p shows only the visitor's own trades and offers, to finish them and to take locked coins back.
  p2pMarket: !/(^|\.)(quinvium\.com|quinscan\.org)$/.test(location.hostname),
};

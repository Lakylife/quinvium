// P2P trades of the wallet in Quinvium Browser: the account's running trades of QU for USDT on BNB Chain. Loaded after
// background.js and before popup.js. The Chrome extension has no P2P; the app reads its trades itself (desktop.js).
// The steps run on the browser's own P2P page, where this wallet signs each one. Addresses as in
// packages/explorer/public/deployments.json (test/p2p.test.cjs keeps them in step).
const P2P = {
  chainId: 52401,
  exchange: '0x732697d57E420d1e5D19cAA4650b8a6A95504e60',
  pair: { chainId: 56, network: 'BNB Chain', symbol: 'USDT', decimals: 18, token: '0x55d398326f99059fF775485246999027B3197955', swap: '0x732697d57E420d1e5D19cAA4650b8a6A95504e60' },
};
const P2P_OFFER = 'tuple(address maker, bool makerSellsQU, bool open, uint64 expiresAt, uint256 remaining, uint256 minAmount, uint256 price, uint64 counterChainId, address counterToken, address makerCounterAddress)';
const P2P_TRADE = 'tuple(uint256 offerId, address taker, address takerCounterAddress, uint64 reservedAt, uint8 state, uint256 quAmount, uint256 counterAmount, bytes32 hashlock, bytes32 lockId, bytes32 counterLockId)';
const P2P_LOCK = 'tuple(address sender, address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, uint8 state)';
const P2P_ABI = {
  P2PExchange: { abi: [
    `function getOffer(uint256 id) view returns (${P2P_OFFER})`,
    `function getTrade(uint256 id) view returns (${P2P_TRADE})`,
    'function userTrades(address user, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)',
    `function getLock(bytes32 id) view returns (${P2P_LOCK})`,
  ] },
  AtomicSwap: { abi: [
    `function getLock(bytes32 id) view returns (${P2P_LOCK})`,
  ] },
};

/** A read-only runner for ethers contracts over the wallet's own node calls (with their fallbacks). */
function p2pRunner(net) {
  const runner = {
    call: (tx) => rpc('eth_call', [{ to: tx.to, data: tx.data }, 'latest'], net),
    getBlock: async () => ({ timestamp: BigInt((await rpc('eth_getBlockByNumber', ['latest', false], net)).timestamp) }),
  };
  runner.provider = runner;
  return runner;
}
async function p2pChains() {
  const quinvium = (await networks())[P2P.chainId] ?? DEFAULT_NETWORKS[P2P.chainId];
  const bnb = { chainId: P2P.pair.chainId, name: P2P.pair.network, rpc: PUBLIC_NODES[P2P.pair.chainId][0], symbol: 'BNB' };
  return { quinvium: p2pRunner(quinvium), bnb: p2pRunner(bnb), net: quinvium };
}
const p2pAlerts = () => self.QuinviumP2PAlerts ?? null;   // p2p-alerts.js

/** The trades of `address` that wait for it or for the other side (p2p-alerts.js), amounts as decimal strings. */
async function p2pWaiting(address, chains) {
  const alerts = p2pAlerts();
  if (!alerts || !address) return [];
  const list = await alerts.check({ ethers, provider: chains.quinvium, remote: chains.bnb, contracts: P2P_ABI, exchange: P2P.exchange, pair: P2P.pair, account: address });
  return list.map((x) => ({ ...x, qu: x.qu.toString(), other: x.other.toString() }));
}

/** The wallet's P2P page: the market and the trades of the selected account. Parts that do not load come back as null. */
commands.p2p = async () => {
  const chains = await p2pChains();
  const address = await selectedAddress();
  const waiting = await p2pWaiting(address, chains).catch(() => null);
  if (waiting) await local.set('p2pTurn', waiting.filter((x) => x.act).length);
  const explorer = (chains.net.explorer || DEFAULT_NETWORKS[P2P.chainId].explorer).replace(/\/$/, '');
  return { waiting, address, explorer, pair: { symbol: P2P.pair.symbol, network: P2P.pair.network, decimals: P2P.pair.decimals }, onMainnet: (await currentNetwork()).chainId === P2P.chainId };
};

// Public nodes of the other mainnets, played by the test: one account with coins on every network, and what is sent is
// kept. No test talks to a real network.
const { ethers } = require('../../../node_modules/ethers');

const EVM = { 'ethereum-rpc.publicnode.com': 1, 'eth.drpc.org': 1, 'bsc-dataseed1.binance.org': 56, 'base-rpc.publicnode.com': 8453, 'mainnet.base.org': 8453 };
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const OWN_TOKEN = '0x1111111111111111111111111111111111111111';
const FAKE_USDC = '0x2222222222222222222222222222222222222222';
const SOL_USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const SYSTEM = '11111111111111111111111111111111';
const FEED = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Quinvium blog</title>
<item><title>Second &lt;b&gt;article&lt;/b&gt;</title><link>https://quinvium.com/blog/second/</link><description>What is new &amp; why.</description><pubDate>Tue, 22 Dec 2026 00:00:00 GMT</pubDate></item>
<item><title>First article</title><link>https://quinvium.com/blog/first/</link><description>The beginning.</description><pubDate>Fri, 11 Dec 2026 00:00:00 GMT</pubDate></item>
<item><title>Elsewhere</title><link>https://example.com/blog/x/</link><description>Not from the website.</description><pubDate>Fri, 11 Dec 2026 00:00:00 GMT</pubDate></item>
</channel></rss>`;
const GENESIS = '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39';

function fakeChains({ solAddress, tokenAccounts = {} } = {}) {
  const state = { sent: [], asked: [], down: new Set(), feed: FEED, evmBalance: 10n ** 18n, solBalance: 2_000_000_000n, btcTxs: [], confirmed: false };
  const string = (s) => ethers.AbiCoder.defaultAbiCoder().encode(['string'], [s]);
  const uint = (n) => ethers.toBeHex(n, 32);
  const TOKENS = { [USDC]: ['USDC', 'USD Coin', 6, 25_000_000n], [OWN_TOKEN]: ['TKN', 'Some\u202e Token', 18, 0n], [FAKE_USDC]: ['USDC', 'USD Coin', 6, 0n] };

  function evm(chainId, method, params) {
    switch (method) {
      case 'eth_chainId': return ethers.toQuantity(chainId);
      case 'eth_blockNumber': return '0x100';
      case 'eth_getBalance': return ethers.toQuantity(state.evmBalance);
      case 'eth_maxPriorityFeePerGas': return ethers.toQuantity(10n ** 9n);
      case 'eth_feeHistory': return { baseFeePerGas: ['0x3b9aca00', '0x3b9aca00'], gasUsedRatio: [0.5] };
      case 'eth_estimateGas': return '0x5208';
      case 'eth_getTransactionCount': return '0x3';
      case 'eth_getCode': return '0x';
      case 'eth_sendRawTransaction': { const tx = ethers.Transaction.from(params[0]); state.sent.push({ chainId, tx }); return tx.hash; }
      case 'eth_getTransactionReceipt': return state.confirmed && state.sent.some((s) => s.tx?.hash === params[0]) ? { status: '0x1', blockNumber: '0x101', gasUsed: '0x5208', effectiveGasPrice: '0x77359400', logs: [] } : null;
      case 'eth_getTransactionByHash': { const s = state.sent.find((x) => x.tx?.hash === params[0]); return s ? { hash: params[0], nonce: ethers.toQuantity(s.tx.nonce), from: s.tx.from, to: s.tx.to, value: ethers.toQuantity(s.tx.value), input: s.tx.data } : null; }
      case 'eth_getBlockByNumber': return { number: '0x101', timestamp: ethers.toQuantity(Math.floor(Date.now() / 1000)) };
      case 'eth_call': {
        const { to, data } = params[0];
        if (to.toLowerCase() === '0x420000000000000000000000000000000000000f') return uint(4_000_000_000n);
        const t = chainId === 1 ? TOKENS[to.toLowerCase()] : null;
        if (!t) return '0x';
        return { '0x95d89b41': () => string(t[0]), '0x06fdde03': () => string(t[1]), '0x313ce567': () => uint(t[2]), '0x18160ddd': () => uint(10n ** 24n), '0x70a08231': () => uint(t[3]) }[data.slice(0, 10)]?.() ?? '0x';
      }
      default: throw Object.assign(new Error('the method does not exist'), { code: -32601 });
    }
  }
  function quinvium(method) {
    switch (method) {
      case 'eth_chainId': return '0xccb1';
      case 'eth_blockNumber': return '0x20';
      case 'eth_getBalance': return '0x8ac7230489e80000';
      case 'eth_getBlockByNumber': return { hash: GENESIS };
      case 'quinvium_publicNodes': return [{ url: 'https://shared.example.org' }];
      default: throw Object.assign(new Error('the method does not exist'), { code: -32601 });
    }
  }
  function solana(method, params) {
    const wrap = (value) => ({ context: { slot: 5 }, value });
    switch (method) {
      case 'getBalance': return wrap(Number(state.solBalance));
      case 'getMultipleAccounts': return wrap(params[0].map((a) => {
        if (a === solAddress) return { lamports: Number(state.solBalance), owner: SYSTEM, data: ['', 'base64'] };
        if (tokenAccounts[a]) return { lamports: 2039280, owner: TOKEN_PROGRAM, data: { parsed: { info: { owner: solAddress, mint: SOL_USDC, tokenAmount: { amount: String(tokenAccounts[a]) } } } } };
        if (a === SOL_USDC) return { lamports: 1, owner: TOKEN_PROGRAM, data: ['', 'base64'] };
        return null;
      }));
      case 'getMinimumBalanceForRentExemption': return params[0] ? 754475 : 330000;
      case 'getRecentPrioritizationFees': return [{ prioritizationFee: 20000 }];
      case 'getLatestBlockhash': return wrap({ blockhash: 'EkSnNWid2cvwEVnVx9aBqawnmiCNiDgp3gUdkDPTKN1N', lastValidBlockHeight: 500 });
      case 'getBlockHeight': return 100;
      case 'sendTransaction': state.sent.push({ chainId: 'solana', raw: params[0] }); return 'ok';
      case 'getSignatureStatuses': return wrap([state.confirmed ? { slot: 7, err: null, confirmationStatus: 'finalized' } : null]);
      case 'getSignaturesForAddress': return [];
      case 'getAccountInfo': return wrap(params[0] === SOL_USDC ? { owner: TOKEN_PROGRAM, data: { parsed: { type: 'mint', info: { decimals: 6 } } } } : null);
      default: throw Object.assign(new Error('no such method'), { code: -32601 });
    }
  }
  function bitcoin(path, body) {
    const json = (v) => ({ status: 200, body: JSON.stringify(v) });
    if (path === '/tx') { state.sent.push({ chainId: 'bitcoin', raw: body }); return { status: 200, body: 'ok' }; }
    if (path === '/v1/fees/recommended') return json({ fastestFee: 10, halfHourFee: 5, hourFee: 2 });
    if (/\/utxo$/.test(path)) return json([{ txid: '11'.repeat(32), vout: 0, value: 60000, status: { confirmed: true } }, { txid: '22'.repeat(32), vout: 1, value: 40000, status: { confirmed: true } }, { txid: '33'.repeat(32), vout: 0, value: 999999, status: { confirmed: false } }]);
    if (/\/txs$/.test(path)) return json(state.btcTxs);
    if (/^\/address\//.test(path)) return json({ chain_stats: { funded_txo_sum: 150000, spent_txo_sum: 50000 }, mempool_stats: { funded_txo_sum: 0, spent_txo_sum: 0 } });
    return { status: 404, body: 'Not found' };
  }

  /** @returns {{status: number, body: string} | null} null when nobody answers at the address */
  function answer(url, body) {
    const u = new URL(url);
    state.asked.push(u.host);
    if (state.down.has(u.host)) return null;
    if (u.host === 'mempool.space' || u.host === 'blockstream.info') return bitcoin(u.pathname.replace(/^\/api/, ''), body);
    if (u.pathname === '/nodes.json') return { status: 200, body: JSON.stringify({ 52401: [{ url: 'https://listed.example.org' }] }) };
    if (u.pathname === '/blog/feed.xml') return { status: 200, body: state.feed };
    const handler = u.host in EVM ? (m, p) => evm(EVM[u.host], m, p) : /^solana\./.test(u.host) ? solana : /^(rpc(-backup)?\.quinvium\.com|(listed|shared)\.example\.org)$/.test(u.host) ? quinvium : null;
    if (!handler) return null;
    const { method, params } = JSON.parse(body);
    try { return { status: 200, body: JSON.stringify({ jsonrpc: '2.0', id: 1, result: handler(method, params ?? []) }) }; } catch (e) { return { status: 200, body: JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: e.code ?? -32000, message: e.message } }) }; }
  }
  return { state, answer };
}
module.exports = { fakeChains, USDC, OWN_TOKEN, FAKE_USDC, SOL_USDC };

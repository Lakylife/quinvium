// A small Quinvium node for the tests: blocks, AetherNames, Profiles avatars and balances, answering JSON-RPC
// the way the real node does. Tests change its state to show a new block, a reorganisation or an expired name.
'use strict';
const { ethers } = require('../../extension/ethers.umd.min.js');

const NAMES = '0xae00000000000000000000000000000000000002';
const PROFILES = '0x70538f7040b2ce1edc2fb91144e9fd67452eea19';
const ZERO = ethers.ZeroAddress;
const DIFFICULTY = 3_000_000_000n;
const hex = (n) => `0x${BigInt(n).toString(16)}`;

function createFakeNode({ head = 1000, start = 1_765_000_000, blockTime = 30, chainId = 52401, miners } = {}) {
  const abi = new ethers.Interface([
    'function info(string name) view returns (address owner, address target, uint64 expires)',
    'function nameOf(address account) view returns (string)',
    'function avatarOf(address account) view returns (address nft, uint256 tokenId, bool valid)',
    'function tokenURI(uint256 id) view returns (string)',
  ]);
  const state = {
    chainId,
    head,
    syncing: false,
    names: new Map(),      // name -> { owner, target, expires }
    primary: new Map(),    // lower-case address -> name
    balances: new Map(),   // lower-case address -> wei
    avatars: new Map(),    // lower-case address -> { nft, tokenId }
    tokenUris: new Map(),  // `${nft}:${tokenId}` lower-case -> uri
    forks: new Map(),      // block number -> a salt that changes its hash (a reorganisation)
    miners: miners ?? [
      '0x51EB7Bf2465b0198c7EaA7E6B9eFd21cc95C2730',
      '0x9b6424f43effce985f90dc996b7f3714dec57e5e',
      '0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8',
    ].map((a) => ethers.getAddress(a.toLowerCase())),
    log: [],               // every method asked, in order
  };
  const timeOf = (n) => start + n * blockTime;
  const now = () => timeOf(state.head);
  const hashOf = (n) => ethers.id(`block ${n} ${state.forks.get(n) ?? 0}`);

  function block(n) {
    if (n < 0 || n > state.head) return null;
    return {
      number: hex(n),
      hash: hashOf(n),
      parentHash: n > 0 ? hashOf(n - 1) : ethers.ZeroHash,
      miner: state.miners[n % state.miners.length].toLowerCase(),
      timestamp: hex(timeOf(n)),
      difficulty: hex(DIFFICULTY),
      transactions: Array.from({ length: n % 4 }, (_, i) => ethers.id(`tx ${n} ${i}`)),
    };
  }

  function ethCall({ to, data }) {
    const target = String(to).toLowerCase();
    const tx = abi.parseTransaction({ data });
    if (!tx) return '0x';
    if (target === NAMES && tx.name === 'info') {
      const e = state.names.get(tx.args[0]) ?? { owner: ZERO, target: ZERO, expires: 0 };
      return abi.encodeFunctionResult('info', [e.owner, e.target, e.expires]);
    }
    if (target === NAMES && tx.name === 'nameOf') {
      const account = tx.args[0].toLowerCase();
      const name = state.primary.get(account) ?? '';
      const e = state.names.get(name);
      const ok = e && e.target.toLowerCase() === account && now() <= e.expires;
      return abi.encodeFunctionResult('nameOf', [ok ? name : '']);
    }
    if (target === PROFILES && tx.name === 'avatarOf') {
      const a = state.avatars.get(tx.args[0].toLowerCase());
      return abi.encodeFunctionResult('avatarOf', a ? [a.nft, a.tokenId, true] : [ZERO, 0, false]);
    }
    if (tx.name === 'tokenURI') {
      const uri = state.tokenUris.get(`${target}:${tx.args[0]}`);
      if (uri == null) throw Object.assign(new Error('execution reverted'), { code: 3, data: '0x' });
      return abi.encodeFunctionResult('tokenURI', [uri]);
    }
    return '0x';
  }

  function call(method, params = []) {
    state.log.push(method);
    switch (method) {
      case 'eth_chainId': return hex(state.chainId);
      case 'eth_syncing': return state.syncing ? { startingBlock: '0x0', currentBlock: hex(state.head), highestBlock: hex(state.head + 100) } : false;
      case 'eth_blockNumber': return hex(state.head);
      case 'eth_getBlockByNumber': return block(params[0] === 'latest' ? state.head : Number(params[0]));
      case 'eth_getBalance': return hex(state.balances.get(String(params[0]).toLowerCase()) ?? 0n);
      case 'eth_call': return ethCall(params[0]);
      default: throw Object.assign(new Error(`the method ${method} does not exist`), { code: -32601 });
    }
  }

  /** A JSON-RPC request or batch, as the node's HTTP server answers it. */
  function handle(body) {
    const one = (r) => {
      try {
        return { jsonrpc: '2.0', id: r.id, result: call(r.method, r.params) };
      } catch (e) {
        return { jsonrpc: '2.0', id: r.id, error: { code: e.code ?? -32000, message: e.message, ...(e.data ? { data: e.data } : {}) } };
      }
    };
    return Array.isArray(body) ? body.map(one) : one(body);
  }

  /** As the browser's rpc.batch: answers from this node, which counts as the local one. */
  const rpc = {
    async batch(calls) {
      const results = calls.map((c) => {
        const r = handle({ id: 1, method: c.method, params: c.params ?? [] });
        if (r.error) throw Object.assign(new Error(r.error.message), { rpcError: r.error });
        return r.result;
      });
      return { results, node: 'http://127.0.0.1:8545', local: true };
    },
  };

  /** Registers a name as AetherNames.register would, for `years` from now. */
  function register(name, { owner, target = owner, years = 1, primary = false } = {}) {
    state.names.set(name, { owner, target, expires: now() + years * 365 * 86400 });
    if (primary) state.primary.set(target.toLowerCase(), name);
  }

  return { state, handle, call, rpc, register, now, timeOf, hashOf, abi, DIFFICULTY };
}

module.exports = { createFakeNode, NAMES, PROFILES, hex };

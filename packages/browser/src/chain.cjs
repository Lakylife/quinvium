// What the built-in pages show: the latest blocks for the home page and a .qu name for the name page.
// It is read in the main process; a page gets plain JSON and cannot reach a node or the wallet itself.
'use strict';

// AetherNames is a system contract since genesis; Profiles and Quinvium Avatars were deployed on mainnet (networks/mainnet.json).
const NAMES = '0xae00000000000000000000000000000000000002';
const PROFILES = '0x70538F7040B2ce1eDC2FB91144e9fD67452EeA19';
const GRACE = 30 * 86400;
const ZERO = '0x0000000000000000000000000000000000000000';
const TAPE = 16;
const NAME_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
const IMAGE_RE = /^data:image\/(svg\+xml|png|webp|gif|jpeg);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE = 200_000;

/** As AetherNames.pricePerYear: short names cost more so they cannot be grabbed in bulk. */
const pricePerYear = (name) => (name.length === 3 ? 50 : name.length === 4 ? 10 : 1);

/**
 * The picture of an NFT, only when it is stored on chain (a data: URI). Pictures from other servers are not loaded,
 * so nobody learns who looks at a profile. The page shows it in an <img>, where an SVG cannot run scripts.
 */
function imageFromTokenUri(uri) {
  if (typeof uri !== 'string' || uri.length > MAX_IMAGE * 2) return null;
  let meta;
  try {
    if (uri.startsWith('data:application/json;base64,')) meta = JSON.parse(Buffer.from(uri.slice(29), 'base64').toString('utf8'));
    else if (/^data:application\/json(;utf8|;charset=utf-8)?,/i.test(uri)) meta = JSON.parse(decodeURIComponent(uri.slice(uri.indexOf(',') + 1)));
    else return null;
  } catch { return null; }
  let image = meta?.image ?? meta?.image_data;
  if (typeof image !== 'string') return null;
  if (image.startsWith('<svg')) image = `data:image/svg+xml;base64,${Buffer.from(image, 'utf8').toString('base64')}`;
  else if (/^data:image\/svg\+xml(;utf8|;charset=utf-8)?,/i.test(image)) {
    try { image = `data:image/svg+xml;base64,${Buffer.from(decodeURIComponent(image.slice(image.indexOf(',') + 1)), 'utf8').toString('base64')}`; } catch { return null; }
  }
  return image.length <= MAX_IMAGE && IMAGE_RE.test(image) ? image : null;
}

function createChain({ rpc, ethers, chainId = 52401, now = Date.now }) {
  const abi = new ethers.Interface([
    'function info(string name) view returns (address owner, address target, uint64 expires)',
    'function nameOf(address account) view returns (string)',
    'function avatarOf(address account) view returns (address nft, uint256 tokenId, bool valid)',
    'function tokenURI(uint256 id) view returns (string)',
  ]);
  const ethCall = (to, fn, args) => ({ method: 'eth_call', params: [{ to, data: abi.encodeFunctionData(fn, args) }, 'latest'] });
  const nodeLabel = ({ node, local }) => (local ? 'local' : new URL(node).host);

  const blocks = new Map();      // number -> summary of a recent block
  const names = new Map();       // lower-case address -> { name, at }
  let homeCache = null;

  /** Primary .qu names of block miners: a nicety, so a failure only means addresses are shown. */
  async function minerNames(addresses) {
    const want = [...new Set(addresses.map((a) => a.toLowerCase()))].filter((a) => now() - (names.get(a)?.at ?? -Infinity) > 600_000);
    if (want.length) {
      try {
        const { results } = await rpc.batch(want.map((a) => ethCall(NAMES, 'nameOf', [a])));
        want.forEach((a, i) => names.set(a, { name: abi.decodeFunctionResult('nameOf', results[i])[0] || null, at: now() }));
      } catch { /* addresses instead of names */ }
    }
    return (a) => names.get(a.toLowerCase())?.name ?? null;
  }

  /** The latest blocks for the tape on the home page. Only blocks not seen yet are fetched, usually one. */
  async function home() {
    if (homeCache && now() - homeCache.at < 5000) return homeCache.data;
    const first = await rpc.batch([{ method: 'eth_blockNumber' }]);
    const head = Number(first.results[0]);
    const want = [];
    for (let n = head; n > head - TAPE && n >= 0; n -= 1) if (!blocks.has(n)) want.push(n);
    if (want.length) {
      const { results } = await rpc.batch(want.map((n) => ({ method: 'eth_getBlockByNumber', params: [`0x${n.toString(16)}`, false] })));
      for (const b of results) {
        if (!b) continue;
        blocks.set(Number(b.number), {
          number: Number(b.number), hash: b.hash, parentHash: b.parentHash, miner: ethers.getAddress(b.miner),
          time: Number(b.timestamp), txs: Array.isArray(b.transactions) ? b.transactions.length : 0, difficulty: BigInt(b.difficulty),
        });
      }
    }
    for (const n of [...blocks.keys()]) if (n > head || n <= head - 4 * TAPE) blocks.delete(n);
    // Blocks must link up: after a reorganisation the older ones are fetched again next time.
    const list = [];
    for (let n = head; n > head - TAPE && blocks.has(n); n -= 1) {
      const b = blocks.get(n);
      list.push(b);
      const below = blocks.get(n - 1);
      if (below && below.hash !== b.parentHash) {
        for (const k of [...blocks.keys()]) if (k < n) blocks.delete(k);
        break;
      }
    }
    const nameOf = await minerNames(list.map((b) => b.miner));
    const span = list.length > 1 ? (list[0].time - list[list.length - 1].time) / (list.length - 1) : null;
    const data = {
      chainId, head, node: nodeLabel(first), at: now(),
      blockTime: span,
      // Ethash: a block takes on average as many hashes as its difficulty.
      hashrate: span ? Number(list[0].difficulty) / span : null,
      blocks: list.map((b) => ({ number: b.number, hash: b.hash, miner: b.miner, minerName: nameOf(b.miner), time: b.time, txs: b.txs })),
    };
    homeCache = { at: now(), data };
    return data;
  }

  async function avatar(address) {
    try {
      const { results: [r] } = await rpc.batch([ethCall(PROFILES, 'avatarOf', [address])]);
      const [nft, tokenId, valid] = abi.decodeFunctionResult('avatarOf', r);
      if (!valid || nft === ZERO) return null;
      const { results: [u] } = await rpc.batch([ethCall(nft, 'tokenURI', [tokenId])]);
      return imageFromTokenUri(abi.decodeFunctionResult('tokenURI', u)[0]);
    } catch {
      return null;
    }
  }

  /** A .qu name as AetherNames sees it now: the address it points to, whether it is free, expired or invalid. */
  async function name(raw) {
    const name = String(raw ?? '').toLowerCase();
    if (!NAME_RE.test(name)) return { name, valid: false };
    const first = await rpc.batch([ethCall(NAMES, 'info', [name]), { method: 'eth_getBlockByNumber', params: ['latest', false] }]);
    const [infoHex, latest] = first.results;
    const [owner, target, expiresBig] = abi.decodeFunctionResult('info', infoHex);
    const expires = Number(expiresBig);
    const time = Number(latest.timestamp);
    const base = { name, valid: true, block: Number(latest.number), node: nodeLabel(first), expires, price: pricePerYear(name) };
    // The same condition as AetherNames.resolve: after expiry the name points nowhere.
    if (target === ZERO || time > expires) {
      return { ...base, registered: false, expired: expires > 0, free: time > expires + GRACE, renewUntil: expires > 0 ? expires + GRACE : null };
    }
    const { results: [balance, primaryHex] } = await rpc.batch([
      { method: 'eth_getBalance', params: [target, 'latest'] },
      ethCall(NAMES, 'nameOf', [target]),
    ]);
    return {
      ...base,
      registered: true,
      address: ethers.getAddress(target),
      owner: ethers.getAddress(owner),
      balance: ethers.formatEther(balance),
      primary: abi.decodeFunctionResult('nameOf', primaryHex)[0] === name,
      avatar: await avatar(target),
    };
  }

  return { home, name };
}

module.exports = { createChain, imageFromTokenUri, pricePerYear, NAMES, PROFILES };

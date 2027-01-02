// Local development only. No addresses, networks or secrets are discovered from a live chain.
const HOUR = 3600;
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();
const local = (url) => {
  const u = new URL(url);
  return ['http:', 'https:'].includes(u.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)
    && !u.username && !u.password && !u.search && !u.hash;
};
const requireState = (condition) => {
  if (!condition) throw new Error('Local P2P v4 could not verify the networks, contracts or trade terms. Check both test nodes.');
};

/** Every handoff checks the connected chain in addition to the configured addresses. */
export async function localExchange({ ethers, contracts, origin, rpc, chainId, address, pair, node, sha256Hex }) {
  requireState(local(origin) && rpc === origin && Number(chainId) === 52414 && Number(pair?.chainId) === 52415
    && local(pair.rpc) && ethers.isAddress(address) && ethers.isAddress(pair.swap) && ethers.isAddress(pair.token));
  const other = new ethers.JsonRpcProvider(pair.rpc, undefined, { staticNetwork: true });
  const ex = new ethers.Contract(address, contracts.P2PExchange4.abi, node);
  const vault = new ethers.Contract(pair.swap, contracts.P2PVault.abi, other);
  async function check() {
    const [a, b, q, r, swap] = await Promise.all([
      node.send('eth_chainId', []), other.send('eth_chainId', []), node.getCode(address),
      other.getCode(pair.swap), ex.counterSwapOf(pair.chainId),
    ]);
    requireState(BigInt(a) === 52414n && BigInt(b) === 52415n && same(swap, pair.swap)
      && q !== '0x' && r !== '0x' && await sha256Hex(ethers.getBytes(q)) === contracts.P2PExchange4.runtimeSha256
      && await sha256Hex(ethers.getBytes(r)) === contracts.P2PVault.runtimeSha256);
  }
  try { await check(); } catch (e) { other.destroy(); throw e; }

  // CounterLocked on v4 sell offers is a commitment to the expected lock ID.
  // Read the actual vault lock and check both sets of terms before acting.
  async function inspect(x) {
    const { tr, o, lock, qNow, rNow, counter: c } = x;
    const until = Number(await ex.counterTimelockOf(x.id));
    const end = Number(tr.reservedAt) + 8 * HOUR;
    const pending = { tone: 'wait', text: 'Waiting for both test networks to confirm the trade.' };
    const stop = { tone: 'bad', text: 'The lock does not match this trade. Check the test networks before continuing.' };
    const action = (run, label, text) => ({ tone: 'act', text, action: { run, label } });
    const buyer = !x.iSell;
    if (!lock || !o.makerSellsQU || !same(o.counterToken, pair.token) || Number(o.counterChainId) !== 52415
      || !same(lock.sender, address) || !same(lock.recipient, tr.taker) || !same(lock.token, ethers.ZeroAddress)
      || lock.amount !== tr.quAmount || lock.hashlock !== tr.hashlock || Number(lock.timelock) !== end
      || until < Number(tr.reservedAt) + 2 * HOUR || until > Number(tr.reservedAt) + 5 * HOUR
      || tr.counterLockId !== await ex.counterLockIdOf(x.id, until)) return stop;
    const qOpen = tr.state === 2n && lock.state === 1n;
    if (qOpen && qNow >= end && x.iSell) return action('v4RefundQu', 'Return QU', 'The QU lock has expired.');
    if (!c || rNow == null) return pending;
    if (c.state !== 0n && (!same(c.sender, tr.takerCounterAddress) || !same(c.recipient, o.makerCounterAddress)
      || !same(c.token, pair.token) || c.amount !== tr.counterAmount || c.hashlock !== tr.hashlock
      || Number(c.timelock) !== until)) return stop;
    if (buyer && c.state === 1n && rNow >= until && same(tr.taker, tr.takerCounterAddress)) {
      return action('v4RefundOther', 'Refund payment', 'The seller did not collect the payment before its deadline.');
    }
    if (tr.state === 3n && lock.state === 2n && c.state === 2n) return { tone: 'done', text: 'Both sides have received their coins.' };
    if (tr.state === 4n && lock.state === 3n) return c.state === 2n
      ? { tone: 'bad', text: 'The payment was collected but the QU lock expired before settlement.' }
      : { tone: 'off', text: 'The QU lock was refunded.' };
    if (!qOpen || qNow >= end) return { tone: 'bad', text: 'The QU lock is no longer available for settlement.' };
    if (c.state === 2n) {
      const secret = await vault.revealed(tr.hashlock);
      if (secret === ethers.ZeroHash || ethers.sha256(secret) !== tr.hashlock) return pending;
      return action('v4Settle', 'Release QU to buyer', 'Payment collected. Either party can submit the QU claim and pay its network fee.');
    }
    if (c.state === 3n) return { tone: 'wait', text: 'Payment refunded. QU can be returned after its deadline.' };
    if (Math.abs(qNow - rNow) > 300) return pending;
    if (c.state === 0n) {
      if (Math.max(qNow, rNow) + 2 * HOUR >= until) return { tone: 'wait', text: 'Payment window closed. QU can be returned after its deadline.' };
      if (!buyer) return { tone: 'wait', text: 'QU locked. Waiting for the buyer’s payment on the other network.' };
      if (!same(tr.taker, tr.takerCounterAddress)) return stop;
      return action('v4Pay', 'Lock payment', 'QU locked for you. Approve the exact amount if needed, then lock the test tokens.');
    }
    if (c.state !== 1n) return stop;
    if (buyer) return { tone: 'wait', text: 'Payment locked. Waiting for the seller to collect it.' };
    if (Math.max(qNow, rNow) + HOUR >= until) return { tone: 'wait', text: 'Collection window closed. Wait for refunds.' };
    if (!same(o.makerCounterAddress, o.maker)) return stop;
    return action('v4Collect', 'Collect payment', 'The exact payment is locked. Collecting it reveals the secret so the buyer can receive QU.');
  }
  return { check, inspect, other, ex, vault };
}

export const takeFields = [
  { name: 'offerId', type: 'uint256' }, { name: 'quAmount', type: 'uint256' }, { name: 'takerCounterAddress', type: 'address' },
  { name: 'hashlock', type: 'bytes32' }, { name: 'counterTimelock', type: 'uint64' },
  { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' },
];

/**
 * Collects the seller's payments without the seller's wallet. Anyone may send a claim and the vault pays only the seller, so a
 * helper key made in this browser can send it. The helper holds nothing but a little of the other chain's coin for fees; the
 * secrets it uses are already stored next to it. It works only while the page is open.
 */
export function autoCollector({ ethers, other, vault, slot, claimGas }) {
  const CLAIMS = 20n;   // how many claims one top-up pays for
  const load = () => { try { return JSON.parse(slot.get() ?? 'null'); } catch { return null; } };
  const signer = () => { const x = load(); return x ? new ethers.Wallet(x.key, other) : null; };
  const fees = async () => {
    const f = await other.getFeeData();
    const price = f.maxFeePerGas ?? f.gasPrice;
    if (!price) throw new Error('The other test network did not report a fee.');
    return { price, tx: f.maxFeePerGas ? { maxFeePerGas: price, maxPriorityFeePerGas: f.maxPriorityFeePerGas ?? 0n } : { gasPrice: price, type: 0 } };
  };
  return {
    seller: () => load()?.seller ?? null,
    address: () => signer()?.address ?? null,
    /** The key is saved and read back before any coin is sent to it. */
    create(seller) {
      const x = load();
      if (x) { requireState(same(x.seller, seller)); return signer().address; }
      const w = ethers.Wallet.createRandom();
      slot.set(JSON.stringify({ seller, key: w.privateKey }));
      requireState(load()?.key === w.privateKey);
      return w.address;
    },
    async topUp() { return (await fees()).price * BigInt(claimGas) * CLAIMS; },
    async claimsLeft() {
      const w = signer();
      if (!w) return 0;
      const [have, { price }] = await Promise.all([other.getBalance(w.address), fees()]);
      return Number(have / (price * BigInt(claimGas)));
    },
    /** The caller has just checked both locks. The estimate runs the claim once more before anything is sent. */
    async collect(lockId, secret) {
      const c = vault.connect(signer());
      const gasLimit = await c.claim.estimateGas(lockId, secret);
      const tx = await c.claim(lockId, secret, { gasLimit: gasLimit * 12n / 10n, ...(await fees()).tx });
      const r = await tx.wait();
      requireState(r?.status === 1);
      return tx.hash;
    },
    /** Sends what is left back to the seller. The key is forgotten only after that, or when it holds less than the fee. */
    async close() {
      const x = load();
      if (!x) return;
      const w = signer();
      const [have, f] = await Promise.all([other.getBalance(w.address), fees()]);
      const value = have - 21000n * f.price;
      if (value > 0n) requireState((await (await w.sendTransaction({ to: x.seller, value, gasLimit: 21000n, ...f.tx })).wait())?.status === 1);
      slot.del();
    },
  };
}

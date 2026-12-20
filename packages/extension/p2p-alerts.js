// What waits for a wallet on the P2P market: the trades where it is its turn and the ones where it waits for the other side.
// The bell in the Explorer header and in the desktop app shows them (wish of 19 December 2026: a seller did not know that a
// buyer had locked USDT and was waiting). Only reads; the steps themselves stay on the P2P page. The desktop build copies this
// file into its wallet folder (packages/desktop/scripts/prepare.mjs).
(function () {
  const RESERVE = 2 * 3600;          // P2PExchange.RESERVE_TTL
  const STATE = { reserved: 1n, locked: 2n, filled: 3n };
  const LOCK_OPEN = 1n;              // AtomicSwap.State.Locked
  const TRADES = 20;                 // the newest trades of the wallet; older ones have ended long ago
  const ZERO = `0x${'0'.repeat(64)}`;
  // How long after a trade was reserved its seller may still have the other coin to claim (the buyer's lock runs 12 hours).
  const CLAIM_WINDOW = 14 * 3600;

  /**
   * The open items of `account`, newest trade first. Each has the trade id, its kind, whether it is the account's turn (`act`),
   * both amounts in smallest units and the deadline (unix seconds, or null).
   * Kinds where it is the account's turn: lockQu, commit, lockOther, claimQu, claimOther, refundQu.
   * Kinds where it waits: buyerComing, waitSeller, waitClaim, waitCommit.
   * @param {object} o
   * @param {object} o.ethers           ethers v6
   * @param {object} o.provider         Quinvium provider
   * @param {object} o.contracts        contracts.json (P2PExchange and AtomicSwap ABIs)
   * @param {string} o.exchange         P2PExchange address
   * @param {object} o.pair             deployments.json p2pPairs entry (chainId, token, swap)
   * @param {string} o.account
   * @param {object} [o.remote]         provider of the pair's chain; without it the seller's claim of the other coin is not checked
   */
  async function check({ ethers, provider, contracts, exchange, pair, account, remote = null }) {
    const ex = new ethers.Contract(exchange, contracts.P2PExchange.abi, provider);
    const swap = remote && pair.swap ? new ethers.Contract(pair.swap, contracts.AtomicSwap.abi, remote) : null;
    const me = account.toLowerCase();
    const [[ids], block] = await Promise.all([ex.userTrades(account, ethers.MaxUint256, TRADES), provider.getBlock('latest')]);
    const now = Number(block.timestamp);
    const rNow = swap ? await remote.getBlock('latest').then((b) => Number(b.timestamp), () => null) : null;
    const offers = new Map();
    const offerOf = (id) => {
      const k = String(id);
      if (!offers.has(k)) offers.set(k, ex.getOffer(id));
      return offers.get(k);
    };
    const items = await Promise.all([...ids].reverse().map(async (id) => {
      const tr = await ex.getTrade(id);
      if (tr.state !== STATE.reserved && tr.state !== STATE.locked && tr.state !== STATE.filled) return null;
      const o = await offerOf(tr.offerId);
      if (BigInt(o.counterChainId) !== BigInt(pair.chainId) || o.counterToken.toLowerCase() !== pair.token.toLowerCase()) return null;
      const seller = (o.makerSellsQU ? o.maker : tr.taker).toLowerCase();
      const iSell = seller === me;
      const reserveEnd = Number(tr.reservedAt) + (tr.counterLockId !== ZERO ? 2 : 1) * RESERVE;
      const item = (kind, act, deadline = null) => ({ id: Number(id), kind, act, iSell, qu: tr.quAmount, other: tr.counterAmount, deadline });
      if (tr.state === STATE.reserved) {
        if (now >= reserveEnd) return null;
        if (iSell) {
          if (tr.hashlock === ZERO) return item('waitCommit', false, reserveEnd);
          if (tr.counterLockId === ZERO) return item('buyerComing', false, reserveEnd);
          return item('lockQu', true, reserveEnd);
        }
        if (tr.hashlock === ZERO) return item('commit', true, reserveEnd);
        if (tr.counterLockId === ZERO) return item('lockOther', true, reserveEnd);
        return item('waitSeller', false, reserveEnd);
      }
      if (tr.state === STATE.locked) {
        const lock = await ex.getLock(tr.lockId);
        const until = Number(lock.timelock);
        if (iSell) return now >= until ? item('refundQu', true) : item('waitClaim', false, until);
        return now >= until ? null : item('claimQu', true, until);
      }
      // Filled: the buyer has the QU; the seller still claims the other coin with the secret the claim revealed.
      if (!iSell || !swap || tr.counterLockId === ZERO || now - Number(tr.reservedAt) > CLAIM_WINDOW) return null;
      const c = await swap.getLock(tr.counterLockId).catch(() => null);
      if (!c || c.state !== LOCK_OPEN || rNow === null || rNow >= Number(c.timelock)) return null;
      return item('claimOther', true, Number(c.timelock));
    }));
    return items.filter(Boolean);
  }

  const api = { check, TRADES };
  if (typeof window !== 'undefined') window.QuinviumP2PAlerts = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

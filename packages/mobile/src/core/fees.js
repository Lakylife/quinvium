// Network fee in three tiers, as in the desktop app: the node's recommendation (aether_feeEstimates), or standard
// methods when a node does not know it.

export async function feeEstimates(call) {
  try {
    const e = await call('aether_feeEstimates', []);
    if (e?.tiers?.slow && e.tiers.normal && e.tiers.fast) return e;
  } catch (err) {
    if (!err?.answered) throw err;
  }
  const tip = BigInt(await call('eth_maxPriorityFeePerGas', []));
  const history = await call('eth_feeHistory', ['0x1', 'latest', []]);
  const baseFee = BigInt(history.baseFeePerGas.at(-1));
  const tier = (t, headroom, blocks) => ({ tip: t.toString(), maxFee: ((baseFee * headroom) / 100n + t).toString(), blocks, seconds: blocks * 15 });
  return {
    baseFee: baseFee.toString(), congested: false, blockTime: 15,
    tiers: { slow: tier(tip / 2n, 125n, 5), normal: tier(tip, 150n, 2), fast: tier(tip * 2n, 200n, 1) },
  };
}

export const TIERS = ['slow', 'normal', 'fast'];

/** The most a transfer can cost in a tier, and what it costs at today's base fee. */
export function tierCost(fees, tier, gas) {
  const t = fees.tiers[tier];
  const g = BigInt(gas);
  const maxFee = BigInt(t.maxFee);
  const tip = BigInt(t.tip);
  const likely = BigInt(fees.baseFee ?? 0) + tip;
  return { max: g * maxFee, likely: g * (likely < maxFee ? likely : maxFee), maxFeePerGas: maxFee, tip, blocks: t.blocks, seconds: t.seconds };
}

/** A fee this high is a sign of a wrong estimate (or a node that lies); the wallet warns before sending. */
export const HIGH_FEE = 10n ** 16n;   // 0.01 QU

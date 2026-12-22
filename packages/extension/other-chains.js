// Other mainnets in the Chrome extension: Ethereum and networks built like it, Bitcoin and Solana. Receiving and sending
// only: no exchange, no buying, no staking, no fee for the project. Keys come from the same recovery phrase, stay in the
// wallet and sign here; the public nodes below only read balances and pass on signed transactions.
// Loaded by background.js in the extension. The Quinvium app and Quinvium Browser do not load this file.
(() => {
  const root = typeof self !== 'undefined' ? self : globalThis;
  const { ethers } = root;
  const lib = root.quinviumChainCrypto;
  const { btc, sol } = { btc: 'bitcoin', sol: 'solana' };

  // `privacyHost` names who sees the address, shown before a network is used for the first time.
  const NETWORKS = {
    1: { chainId: 1, kind: 'evm', name: 'Ethereum', symbol: 'ETH', coin: 'Ether', rpc: 'https://ethereum-rpc.publicnode.com', explorer: 'https://eth.blockscout.com', blockTime: 12 },
    [btc]: { chainId: btc, kind: btc, name: 'Bitcoin', symbol: 'BTC', coin: 'Bitcoin', decimals: 8, rpc: 'https://mempool.space/api', explorer: 'https://mempool.space' },
    [sol]: { chainId: sol, kind: sol, name: 'Solana', symbol: 'SOL', coin: 'Solana', decimals: 9, rpc: 'https://solana.publicnode.com', explorer: 'https://explorer.solana.com' },
    56: { chainId: 56, kind: 'evm', name: 'BNB Chain', symbol: 'BNB', coin: 'BNB', rpc: 'https://bsc-dataseed1.binance.org', explorer: 'https://bscscan.com', blockTime: 1 },
    8453: { chainId: 8453, kind: 'evm', name: 'Base', symbol: 'ETH', coin: 'Ether', rpc: 'https://base-rpc.publicnode.com', explorer: 'https://base.blockscout.com', blockTime: 2, l1Fee: true },
    42161: { chainId: 42161, kind: 'evm', name: 'Arbitrum One', symbol: 'ETH', coin: 'Ether', rpc: 'https://arbitrum-one-rpc.publicnode.com', explorer: 'https://arbitrum.blockscout.com', blockTime: 1 },
    10: { chainId: 10, kind: 'evm', name: 'OP Mainnet', symbol: 'ETH', coin: 'Ether', rpc: 'https://optimism-rpc.publicnode.com', explorer: 'https://explorer.optimism.io', blockTime: 2, l1Fee: true },
    137: { chainId: 137, kind: 'evm', name: 'Polygon', symbol: 'POL', coin: 'Polygon', rpc: 'https://tenderly.rpc.polygon.community', explorer: 'https://polygon.blockscout.com', blockTime: 2 },
    43114: { chainId: 43114, kind: 'evm', name: 'Avalanche', symbol: 'AVAX', coin: 'Avalanche', rpc: 'https://avalanche-c-chain-rpc.publicnode.com', explorer: 'https://snowtrace.io', blockTime: 2 },
  };
  const ORDER = [1, btc, sol, 56, 8453, 42161, 10, 137, 43114].map(String);
  for (const n of Object.values(NETWORKS)) Object.assign(n, { other: true, sendOnly: true });

  /** Public nodes that take over when the first one does not answer. A node the user typed in is never left for these. */
  const NODES = {
    1: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org'],
    8453: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org'],
    42161: ['https://arbitrum-one-rpc.publicnode.com', 'https://arb1.arbitrum.io/rpc'],
    10: ['https://optimism-rpc.publicnode.com', 'https://mainnet.optimism.io'],
    137: ['https://tenderly.rpc.polygon.community', 'https://1rpc.io/matic'],
    43114: ['https://avalanche-c-chain-rpc.publicnode.com', 'https://api.avax.network/ext/bc/C/rpc'],
    [btc]: ['https://mempool.space/api', 'https://blockstream.info/api'],
    [sol]: ['https://solana.publicnode.com', 'https://solana.api.pocket.network'],
  };

  // Stablecoins by their issuers' own addresses (developers.circle.com, tether.to). They are found by name, shown when the
  // account holds them, and an unknown token with the same name gets a warning.
  const USDC = (token) => ({ token, symbol: 'USDC', name: 'USD Coin', decimals: 6 });
  const EURC = (token) => ({ token, symbol: 'EURC', name: 'Euro Coin', decimals: 6 });
  const USDT = (token, decimals = 6) => ({ token, symbol: 'USDT', name: 'Tether USD', decimals });
  const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
  const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
  const KNOWN = {
    1: [USDC('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'), EURC('0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c'), USDT('0xdAC17F958D2ee523a2206206994597C13D831ec7')],
    56: [USDT('0x55d398326f99059fF775485246999027B3197955', 18)],
    8453: [USDC('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'), EURC('0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42')],
    42161: [USDC('0xaf88d065e77c8cC2239327C5EDb3A432268e5831')],
    10: [USDC('0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85')],
    137: [USDC('0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359')],
    43114: [USDC('0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E'), EURC('0xC891EB4cbdEFf6e073e859e987815Ed1505c2ACD'), USDT('0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7')],
    [sol]: [USDC('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), EURC('HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr'), USDT('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB')].map((t) => ({ ...t, program: TOKEN_PROGRAM })),
  };

  const answered = (message, extra = {}) => Object.assign(new Error(message), { answered: true, ...extra });
  const nodesOf = (net) => { const list = NODES[net.chainId] ?? []; return list.includes(net.rpc) ? [net.rpc, ...list.filter((u) => u !== net.rpc)] : [net.rpc]; };
  /** Runs `ask(url)` on the network's nodes until one answers. An error that is an answer (`answered`) is final. */
  async function firstNode(net, ask) {
    for (const url of nodesOf(net)) {
      try { return await ask(url.replace(/\/+$/, '')); } catch (e) { if (e.answered) throw e; }
    }
    throw Object.assign(new Error(`Node ${net.rpc} is not reachable`), { code: -32603, unreachable: true });
  }
  /** Text from outside (a token's name): no control or direction characters that could disguise it, and not too long. */
  const cleanText = (s, max) => String(s ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, max);
  const big = (v) => BigInt(v ?? 0);

  // ---- Bitcoin ----------------------------------------------------------------------------------
  // Native SegWit addresses (BIP84). Balances, fees and broadcasting go through an Esplora server.
  const DUST = 546n;
  const MAX_FEE_RATE = 1000;
  const MAX_INPUTS = 300;
  const GENESIS_BTC = '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f';

  const esplora = (net, path, { text = false, body } = {}) => firstNode(net, async (base) => {
    const res = await fetch(`${base}${path}`, { ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }), signal: AbortSignal.timeout(15000) });
    const out = await res.text();
    if (res.status === 404) throw answered('Not found', { notFound: true });
    if (res.status === 400) throw answered(out.slice(0, 300), { refused: true });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return text ? out.trim() : JSON.parse(out);
  });

  function btcScript(address) {
    try { return lib.OutScript.encode(lib.Address(lib.NETWORK).decode(address)); } catch { return null; }
  }
  /**
   * Which coins to spend: the largest first. `value` null sends everything. Change below the dust limit goes to the fee.
   * Sizes are upper bounds for a SegWit input (68 vB), so the paid rate is never below the chosen one.
   */
  function btcSelect(utxos, scriptLength, value, rate) {
    const fee = (inputs, change) => BigInt(Math.ceil(Math.ceil(10.5 + 68 * inputs + 9 + scriptLength + (change ? 31 : 0)) * rate));
    const list = [...utxos].sort((a, b) => (b.value > a.value ? 1 : b.value < a.value ? -1 : a.txid < b.txid ? -1 : 1)).slice(0, MAX_INPUTS);
    if (value === null) {
      // A coin that costs more than it is worth stays where it is.
      const worth = list.filter((u) => Number(u.value) > 68 * rate);
      const total = worth.reduce((s, u) => s + u.value, 0n);
      const cost = fee(worth.length, false);
      return total - cost < DUST ? null : { inputs: worth, value: total - cost, change: 0n, fee: cost };
    }
    let total = 0n;
    for (let i = 0; i < list.length; i += 1) {
      total += list[i].value;
      if (total < value + fee(i + 1, false)) continue;
      const change = total - value - fee(i + 1, true);
      return change >= DUST ? { inputs: list.slice(0, i + 1), value, change, fee: fee(i + 1, true) } : { inputs: list.slice(0, i + 1), value, change: 0n, fee: total - value };
    }
    return null;
  }

  const bitcoin = {
    path: (index) => `m/84'/0'/${index}'/0/0`,
    key: (phrase, index) => ethers.getBytes(ethers.HDNodeWallet.fromPhrase(phrase, undefined, bitcoin.path(index)).privateKey),
    address: (key) => lib.p2wpkh(ethers.getBytes(ethers.SigningKey.computePublicKey(ethers.hexlify(key), true)), lib.NETWORK).address,
    exportKey: (key) => lib.WIF(lib.NETWORK).encode(key),
    valid: (to) => !!btcScript(to),
    async checkNode(net) {
      if (await esplora(net, '/block-height/0', { text: true }) !== GENESIS_BTC) throw new Error('This node belongs to a different network');
    },
    async balance(net, address) {
      const a = await esplora(net, `/address/${address}`);
      const sum = (s) => big(s.funded_txo_sum) - big(s.spent_txo_sum);
      return sum(a.chain_stats) + sum(a.mempool_stats);
    },
    assets: async () => [],
    /** Coins ready to spend: confirmed ones and the change of the wallet's own payments. */
    async utxos(net, address, own) {
      const mine = new Set(own.map((a) => a.hash));
      return (await esplora(net, `/address/${address}/utxo`)).filter((u) => u.status?.confirmed || mine.has(u.txid)).map((u) => ({ txid: String(u.txid), vout: Number(u.vout), value: BigInt(u.value) }));
    },
    async rates(net) {
      const rate = (v) => Math.min(MAX_FEE_RATE, Math.max(1, Math.ceil(Number(v) || 1)));
      try {
        const f = await esplora(net, '/v1/fees/recommended');
        return { slow: rate(f.hourFee), normal: rate(f.halfHourFee), fast: rate(f.fastestFee) };
      } catch {
        const f = await esplora(net, '/fee-estimates');
        return { slow: rate(f[6]), normal: rate(f[3]), fast: rate(f[1]) };
      }
    },
    async quote(net, { from, to, value, own }) {
      const script = btcScript(to);
      if (value !== null && value < DUST) throw new Error('The amount is too small to send on this network');
      const [utxos, rates] = await Promise.all([bitcoin.utxos(net, from, own), bitcoin.rates(net)]);
      const tiers = {};
      for (const [id, seconds] of [['slow', 3600], ['normal', 1800], ['fast', 600]]) {
        const plan = btcSelect(utxos, script.length, value, rates[id]);
        if (plan) tiers[id] = { rate: rates[id], fee: plan.fee.toString(), value: plan.value.toString(), seconds };
      }
      if (!Object.keys(tiers).length) throw new Error('Not enough confirmed coins for this payment and its fee');
      return { tiers };
    },
    async send(net, { key, from, to, value, rate, maxFee, own }) {
      const script = btcScript(to);
      if (!script || !(rate >= 1 && rate <= MAX_FEE_RATE)) throw new Error('Invalid recipient address');
      if (value < DUST) throw new Error('The amount is too small to send on this network');
      const plan = btcSelect(await bitcoin.utxos(net, from, own), script.length, value, rate);
      if (!plan) throw new Error('Not enough confirmed coins for this payment and its fee');
      if (plan.fee > maxFee) throw new Error('The fee has changed meanwhile. Review the payment again.');
      const { hex, id } = bitcoin.sign(key, from, script, plan);
      return { id, raw: hex, fee: plan.fee, broadcast: () => bitcoin.broadcast(net, hex) };
    },
    sign(key, from, script, plan) {
      const mine = btcScript(from);
      const tx = new lib.Transaction();
      for (const u of plan.inputs) tx.addInput({ txid: u.txid, index: u.vout, witnessUtxo: { script: mine, amount: u.value }, sequence: 0xfffffffd });
      tx.addOutput({ script, amount: plan.value });
      if (plan.change) tx.addOutput({ script: mine, amount: plan.change });
      tx.sign(key);
      tx.finalize();
      return { hex: tx.hex, id: tx.id, vsize: tx.vsize, fee: tx.fee };
    },
    async broadcast(net, hex) {
      try { await esplora(net, '/tx', { text: true, body: hex }); } catch (e) {
        // The first server may have passed it on without answering; the next one then already knows it.
        if (!/already|txn-same|in mempool|in block chain|utxo set/i.test(e.message)) throw e;
      }
    },
    /** ok, pending or dropped. A payment the network forgot is sent again, the same one. */
    async status(net, a) {
      try {
        const t = await esplora(net, `/tx/${a.hash}`);
        return t.status?.confirmed ? { status: 'ok', block: t.status.block_height, time: t.status.block_time, fee: String(t.fee) } : { status: 'pending', fee: String(t.fee) };
      } catch (e) {
        if (!e.notFound || !a.raw) return { status: 'pending' };
        try { await bitcoin.broadcast(net, a.raw); } catch (x) { if (/missingorspent|missing-inputs|conflict/i.test(x.message)) return { status: 'dropped' }; }
        return { status: 'pending' };
      }
    },
    async feed(net, address) {
      const txs = await esplora(net, `/address/${address}/txs`);
      return txs.slice(0, 40).map((t) => {
        const paid = t.vin.reduce((s, i) => s + (i.prevout?.scriptpubkey_address === address ? big(i.prevout.value) : 0n), 0n);
        const got = t.vout.reduce((s, o) => s + (o.scriptpubkey_address === address ? big(o.value) : 0n), 0n);
        const out = paid > 0n;
        const other = out ? t.vout.find((o) => o.scriptpubkey_address !== address)?.scriptpubkey_address : t.vin[0]?.prevout?.scriptpubkey_address;
        const value = out ? paid - got - big(t.fee) : got;
        return {
          hash: t.txid, time: t.status?.confirmed ? t.status.block_time * 1000 : Date.now(), status: t.status?.confirmed ? 'ok' : 'pending', block: t.status?.block_height ?? null,
          out, other: other ?? address, fee: out ? String(t.fee) : null, amounts: [{ value: value.toString(), sign: out ? -1 : 1 }],
        };
      });
    },
    async max(net, { from, to, own }) {
      const [utxos, rates] = await Promise.all([bitcoin.utxos(net, from, own), bitcoin.rates(net)]);
      // Without a recipient yet the longest usual output is counted (34 bytes), so the amount fits any address.
      return btcSelect(utxos, btcScript(to)?.length ?? 34, null, rates.fast)?.value ?? 0n;
    },
  };

  // ---- Solana -----------------------------------------------------------------------------------
  const SYSTEM = '11111111111111111111111111111111';
  const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111';
  const ATA_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
  const METADATA_PROGRAM = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';
  const GENESIS_SOL = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
  const SIGNATURE_FEE = 5000n;
  const DUST_SPAM = 10_000n;   // lamports: incoming payments this small only advertise something
  const dec58 = (s) => lib.base58.decode(s);
  const enc58 = (b) => lib.base58.encode(b);
  const text = (s) => new TextEncoder().encode(s);
  const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
  const uint = (v, bytes) => Uint8Array.from({ length: bytes }, (_, i) => Number((BigInt(v) >> BigInt(8 * i)) & 255n));
  /** Solana's compact length: 7 bits per byte, the low ones first. */
  const compact = (n) => { const out = []; let v = n; for (;;) { if (v < 128) { out.push(v); return Uint8Array.from(out); } out.push((v & 127) | 128); v >>= 7; } };
  const key32 = (s) => { try { const b = dec58(s); return b.length === 32 ? b : null; } catch { return null; } };
  const onCurve = (b) => { try { lib.ed25519.Point.fromBytes(b); return true; } catch { return false; } };

  /** Address owned by a program, derived from seeds (never on the curve, so nobody has its key). */
  function programAddress(seeds, program) {
    for (let bump = 255; bump >= 0; bump -= 1) {
      const h = ethers.getBytes(ethers.sha256(concat(...seeds, Uint8Array.of(bump), dec58(program), text('ProgramDerivedAddress'))));
      if (!onCurve(h)) return enc58(h);
    }
    throw new Error('No program address');
  }
  /** The account that holds `mint` for `owner`. */
  const tokenAccount = (owner, mint, program) => programAddress([dec58(owner), dec58(program), dec58(mint)], ATA_PROGRAM);

  /** The bytes to sign. Accounts in the order Solana wants: payer, writable, read-only. */
  function solMessage(payer, blockhash, instructions) {
    const flags = new Map([[payer, 'w']]);
    for (const i of instructions) for (const [k, w] of i.keys) if (!flags.has(k) || w) flags.set(k, w || flags.get(k) === 'w' ? 'w' : 'r');
    for (const i of instructions) if (!flags.has(i.program)) flags.set(i.program, 'r');
    const keys = [...[...flags].filter(([, f]) => f === 'w'), ...[...flags].filter(([, f]) => f === 'r')].map(([k]) => k);
    const readonly = [...flags.values()].filter((f) => f === 'r').length;
    return concat(
      Uint8Array.of(1, 0, readonly), compact(keys.length), ...keys.map(dec58), dec58(blockhash), compact(instructions.length),
      ...instructions.flatMap((i) => [Uint8Array.of(keys.indexOf(i.program)), compact(i.keys.length), Uint8Array.from(i.keys, ([k]) => keys.indexOf(k)), compact(i.data.length), i.data]),
    );
  }
  function solInstructions({ from, to, value, token, price, units }) {
    const list = [
      { program: COMPUTE_BUDGET, keys: [], data: concat(Uint8Array.of(2), uint(units, 4)) },
      { program: COMPUTE_BUDGET, keys: [], data: concat(Uint8Array.of(3), uint(price, 8)) },
    ];
    if (!token) return [...list, { program: SYSTEM, keys: [[from, true], [to, true]], data: concat(uint(2, 4), uint(value, 8)) }];
    const source = tokenAccount(from, token.token, token.program);
    const target = tokenAccount(to, token.token, token.program);
    // Creates the recipient's account for this token when it does not exist yet; otherwise it does nothing.
    list.push({ program: ATA_PROGRAM, keys: [[from, true], [target, true], [to, false], [token.token, false], [SYSTEM, false], [token.program, false]], data: Uint8Array.of(1) });
    list.push({ program: token.program, keys: [[source, true], [token.token, false], [target, true], [from, false]], data: concat(Uint8Array.of(12), uint(value, 8), uint(token.decimals, 1)) });
    return list;
  }
  function solSign(key, message) {
    const signature = lib.ed25519.sign(message, key);
    return { id: enc58(signature), bytes: concat(Uint8Array.of(1), signature, message) };
  }

  const solRpc = (net, method, params = []) => firstNode(net, async (url) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000) });
    const d = await res.json();
    if (d?.error) {
      // A refusal of this method or too many requests is not an answer about the chain: the next node is asked.
      if (res.status === 403 || res.status === 429 || [-32601, -32005, -32016].includes(d.error.code)) throw new Error(d.error.message);
      throw answered(d.error.message ?? 'Error', { data: d.error.data });
    }
    if (!res.ok || d?.result === undefined) throw new Error(`HTTP ${res.status}`);
    return d.result;
  });
  const b64bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (b) => btoa(String.fromCharCode(...b));
  const UNITS = { coin: 5_000, token: 200_000 };

  async function solPrice(net) {
    const recent = await solRpc(net, 'getRecentPrioritizationFees', [[]]).catch(() => []);
    const fees = recent.map((r) => Number(r.prioritizationFee)).sort((a, b) => a - b);
    return Math.min(500_000, Math.max(5_000, fees[Math.floor(fees.length * 0.75)] ?? 0));
  }
  const solFee = (price, units) => SIGNATURE_FEE + BigInt(Math.ceil((price * units) / 1e6));

  /** What the payment costs besides the amount, and whether the recipient can take it. */
  async function solPlan(net, { from, to, value, token, price: fixed }) {
    const units = token ? UNITS.token : UNITS.coin;
    const [price, accounts, rentEmpty] = await Promise.all([
      fixed ?? solPrice(net),
      solRpc(net, 'getMultipleAccounts', [[from, to, ...(token ? [tokenAccount(to, token.token, token.program)] : [])], { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]),
      solRpc(net, 'getMinimumBalanceForRentExemption', [0]),
    ]);
    const [me, target, targetToken] = accounts.value;
    if (target && target.owner !== SYSTEM) throw new Error('This is the address of a token or a program, not of a wallet. Coins sent there could be lost.');
    const fee = solFee(price, units);
    const balance = big(me?.lamports);
    const minimum = big(rentEmpty);
    let rent = 0n;
    if (token && !targetToken) rent = big(await solRpc(net, 'getMinimumBalanceForRentExemption', [token.program === TOKEN_2022 ? 170 : 165]));
    let amount = value;
    if (!token && value === null) amount = balance - fee;
    const spent = (token ? 0n : amount) + fee + rent;
    if (balance < spent || (!token && amount <= 0n)) throw new Error('There is not enough of the main coin for the network fee');
    if (!token && !target && amount < minimum) throw new Error('A new Solana address must receive at least the minimum the network requires (about 0.001 SOL)');
    const rest = balance - spent;
    if (rest !== 0n && rest < minimum) throw new Error('Solana requires a small minimum to stay on the account. Send less, or use Max to send everything.');
    return { price, units, fee, rent, value: amount };
  }

  const solana = {
    path: (index) => `m/44'/501'/${index}'/0'`,
    /** SLIP-0010 for Ed25519: hardened steps only, the same accounts as other Solana wallets show for this phrase. */
    key(phrase, index) {
      const hmac = (k, data) => ethers.getBytes(ethers.computeHmac('sha512', k, data));
      let i = hmac(text('ed25519 seed'), ethers.getBytes(ethers.Mnemonic.fromPhrase(phrase).computeSeed()));
      for (const step of [44, 501, index, 0]) i = hmac(i.slice(32), concat(Uint8Array.of(0), i.slice(0, 32), ethers.getBytes(ethers.toBeHex(0x80000000 + step, 4))));
      return i.slice(0, 32);
    },
    address: (key) => enc58(lib.ed25519.getPublicKey(key)),
    exportKey: (key) => enc58(concat(key, lib.ed25519.getPublicKey(key))),
    valid: (to) => { const b = key32(to); return !!b && onCurve(b); },
    async checkNode(net) {
      if (await solRpc(net, 'getGenesisHash') !== GENESIS_SOL) throw new Error('This node belongs to a different network');
    },
    balance: async (net, address) => big((await solRpc(net, 'getBalance', [address])).value),
    async assets(net, address, coins) {
      if (!coins.length) return [];
      const d = await solRpc(net, 'getMultipleAccounts', [coins.map((c) => tokenAccount(address, c.token, c.program)), { encoding: 'jsonParsed' }]);
      return coins.map((c, i) => {
        const info = d.value[i]?.data?.parsed?.info;
        return { ...c, balance: info?.owner === address && info.mint === c.token ? String(info.tokenAmount.amount) : '0' };
      });
    },
    async findToken(net, mint) {
      if (!key32(mint)) return null;
      const meta = programAddress([text('metadata'), dec58(METADATA_PROGRAM), dec58(mint)], METADATA_PROGRAM);
      const [account, extra] = await Promise.all([
        solRpc(net, 'getAccountInfo', [mint, { encoding: 'jsonParsed' }]),
        solRpc(net, 'getAccountInfo', [meta, { encoding: 'base64' }]).catch(() => null),
      ]);
      const parsed = account?.value?.data?.parsed;
      if (parsed?.type !== 'mint' || ![TOKEN_PROGRAM, TOKEN_2022].includes(account.value.owner)) return null;
      const own = parsed.info.extensions?.find((e) => e.extension === 'tokenMetadata')?.state;
      let name = own?.name;
      let symbol = own?.symbol;
      if (!symbol && extra?.value) {
        const b = b64bytes(extra.value.data[0]);
        const str = (at) => { const n = new DataView(b.buffer).getUint32(at, true); if (n > 200) throw new Error('metadata'); return [new TextDecoder().decode(b.slice(at + 4, at + 4 + n)), at + 4 + n]; };
        try { let at; [name, at] = str(65); [symbol] = str(at); } catch { /* a token without a readable name */ }
      }
      return { token: mint, symbol: cleanText(symbol, 12) || `${mint.slice(0, 4)}…`, name: cleanText(name, 40), decimals: Number(parsed.info.decimals), program: account.value.owner };
    },
    async quote(net, p) {
      const plan = await solPlan(net, p);
      return { tiers: { normal: { rate: plan.price, fee: plan.fee.toString(), value: plan.value.toString(), seconds: 5 } }, rent: plan.rent.toString() };
    },
    async send(net, { key, from, to, value, token, rate, maxFee }) {
      const price = Math.min(500_000, Math.max(0, Math.round(rate)));   // the reviewed price
      const plan = await solPlan(net, { from, to, value, token, price });
      // The cost includes the account created for the recipient, when there is one.
      if (solFee(price, plan.units) + plan.rent > maxFee) throw new Error('The fee has changed meanwhile. Review the payment again.');
      const { value: last } = await solRpc(net, 'getLatestBlockhash', [{ commitment: 'confirmed' }]);
      const { id, bytes } = solSign(key, solMessage(from, last.blockhash, solInstructions({ from, to, value, token, price, units: plan.units })));
      const raw = toB64(bytes);
      return { id, raw, fee: solFee(price, plan.units) + plan.rent, until: Number(last.lastValidBlockHeight), broadcast: () => solRpc(net, 'sendTransaction', [raw, { encoding: 'base64', preflightCommitment: 'confirmed' }]) };
    },
    async status(net, a) {
      const s = (await solRpc(net, 'getSignatureStatuses', [[a.hash], { searchTransactionHistory: true }]))?.value?.[0];
      if (s?.err) return { status: 'failed', block: s.slot };
      if (s && ['confirmed', 'finalized'].includes(s.confirmationStatus)) return { status: 'ok', block: s.slot };
      if (!s && a.until && await solRpc(net, 'getBlockHeight', [{ commitment: 'finalized' }]) > a.until) return { status: 'dropped' };
      if (!s && a.raw) await solRpc(net, 'sendTransaction', [a.raw, { encoding: 'base64', skipPreflight: true }]).catch(() => {});
      return { status: 'pending' };
    },
    async feed(net, address, coins) {
      const list = await solRpc(net, 'getSignaturesForAddress', [address, { limit: 8 }]);
      const rows = await Promise.all(list.map((s) => solRow(net, address, s, coins).catch(() => null)));
      return rows.filter(Boolean);
    },
    async max(net, { from, to }) {
      try { return (await solPlan(net, { from, to: solana.valid(to) ? to : from, value: null })).value; } catch { return 0n; }
    },
  };
  const solSeen = new Map();
  /** One payment from the chain: how the account's SOL and tokens changed. */
  async function solRow(net, address, s, coins) {
    if (!solSeen.has(s.signature)) {
      const t = await solRpc(net, 'getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]);
      if (!t) return null;
      const keys = t.transaction.message.accountKeys.map((k) => k.pubkey);
      const at = keys.indexOf(address);
      const out = at === 0;
      const change = big(t.meta.postBalances[at]) - big(t.meta.preBalances[at]) + (out ? big(t.meta.fee) : 0n);
      const amounts = [];
      const held = (rows) => new Map((rows ?? []).filter((b) => b.owner === address).map((b) => [b.mint, big(b.uiTokenAmount.amount)]));
      const [before, after] = [held(t.meta.preTokenBalances), held(t.meta.postTokenBalances)];
      for (const mint of new Set([...before.keys(), ...after.keys()])) {
        const d = (after.get(mint) ?? 0n) - (before.get(mint) ?? 0n);
        const coin = coins.find((c) => c.token === mint);
        // Only tokens the user has in the wallet: anyone can send others, usually to advertise a fraud.
        if (d && coin) amounts.push({ value: (d < 0n ? -d : d).toString(), sign: d < 0n ? -1 : 1, token: coin });
      }
      if (change && !(out && amounts.length)) amounts.push({ value: (change < 0n ? -change : change).toString(), sign: change < 0n ? -1 : 1 });
      const other = keys.find((k, i) => i !== at && (big(t.meta.postBalances[i]) - big(t.meta.preBalances[i]) > 0n) === out && big(t.meta.postBalances[i]) !== big(t.meta.preBalances[i])) ?? address;
      const spam = !out && amounts.every((a) => !a.token && a.sign > 0 && BigInt(a.value) <= DUST_SPAM);
      solSeen.set(s.signature, spam ? null : { hash: s.signature, time: Number(t.blockTime) * 1000, status: t.meta.err ? 'failed' : 'ok', block: t.slot, out, other, fee: out ? String(t.meta.fee) : null, amounts });
    }
    return solSeen.get(s.signature);
  }

  root.quinviumChains = { NETWORKS, ORDER, NODES, KNOWN, bitcoin, solana, cleanText, internals: { btcSelect, btcScript, solMessage, solInstructions, solSign, tokenAccount, programAddress, solPlan } };
})();

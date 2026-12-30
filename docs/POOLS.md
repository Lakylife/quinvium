# Mining pools

A pool lets many miners work together and share the rewards by the work each of them proves. A small miner gets smaller but regular payouts instead of waiting a long time for a block of its own.

On Quinvium a pool is a **smart contract**, not a company account:

- Blocks found by the pool name the pool contract as the reward recipient. The coins never pass through the operator.
- A share is a block header with the miner's address and the share difficulty inside, covered by the proof of work. The contract checks the work with a built-in function of the network (`0x…0100`), so nobody can fake a share or move it to another miner.
- Rewards are split by **PPLNS** over the last few rounds, so jumping between pools brings nothing.
- The operator fee is fixed when the pool is created, **at most 5 %**, and can never be changed. The operator can withdraw only the fee.
- Anyone can submit shares and trigger payouts, even if the operator disappears.

Pools are created through the network's **PoolFactory** at `0xae00…000c` (part of the chain since the `pools` fork at block 1). The Explorer and the command line tool only accept pools from this factory.

## For miners

1. Pick a pool on [explorer.quinvium.com/pools](https://explorer.quinvium.com/pools): its page shows the operator, fee, hashrate, miners and payouts.
2. Point your miner at the pool server and the pool contract:

   ```bash
   quintium-miner --address YOUR_ADDRESS --node https://pool.example.org --pool 0xPOOL --worker rig1
   ```

   In the Quinvium app choose the pool under Mining; the app's miner needs a pool that runs the Quinvium pool server (step 2 under *For operators*). Other Ethash miners (including ASICs) connect to the pool server over Stratum, for example Kobold Pool at `stratum+tcp://qu.koboldpool.com:3780`.
3. Earnings accumulate in the contract. Withdraw them in the app, on the pool page in the Explorer, or with `quinvium pool claim 0xPOOL`. Payouts the operator triggers go straight to your address.

## For operators

### 1. Create the pool contract

In the Explorer: **Pools → Create a pool**, or on the command line:

```bash
quinvium pool create --name "My Pool" --url https://pool.example.org --fee-percent 1 --round 32 --window 16
```

| Setting | Meaning | Limits |
| --- | --- | --- |
| `name` | shown in the Explorer and the app | 1–64 characters |
| `url` | address of your pool server, where miners connect | public HTTPS address |
| `fee-percent` | operator fee | 0–5 %, fixed forever |
| `round` | round length in blocks | 16–5,760 |
| `window` | how many recent rounds share a reward (PPLNS) | 1–256 |

The transaction is sent from your wallet; that address becomes the operator and receives the fee.

### 2. Run the pool server

The pool server is an ordinary Quinvium node with `--pool`:

```bash
node packages/node/src/cli.js --network mainnet --pool 0xPOOL --data-dir /var/lib/quinvium/pool --rpc-host 127.0.0.1 --rpc-port 8555 --p2p-port 30534 --stratum-host 0.0.0.0 --stratum-port 4444
```

- On first start the node creates its own account key `pool.key` in the data folder (or `--pool-key-file`). This account pays the gas for writing shares to the chain. Send it a small amount of QU and keep it topped up; the Explorer shows its balance on the pool page.
- If the same server also runs a public node, give the pool node its own data folder and ports (as above). A ready systemd unit is `ops/systemd/quinvium-pool.service`.
- Put an HTTPS reverse proxy in front of the RPC port and publish that address as the pool `url`; the miner speaks both `http://` and `https://` (see [RUNNING-A-PUBLIC-NODE.md](RUNNING-A-PUBLIC-NODE.md) and `ops/caddy/Caddyfile`). Open the Stratum port for miners that use Stratum.
- The key never leaves the server and is never printed. It can only pay gas for shares; it cannot move pooled rewards.

### 3. Operate

- Withdraw your fee with `quinvium pool withdraw-fee 0xPOOL` or on the pool page.
- The pool page in the Explorer shows connected devices, miners in the current window, blocks found and payouts.
- If the share account runs out of QU, shares stop being recorded until it is topped up; miners' coins already in the contract are safe.

### Pools that pay their gas from the rewards (version 2)

A pool from the original factory never pays gas: the server account above pays every share and payout itself and has to be
topped up by hand. Version 2 (`AetherPool2`, created by `PoolFactory2`) pays that gas back out of the mined rewards:

- The operator names the **server account** (the relayer) when creating the pool and can change it later on the pool page.
  Use the account whose key is on the pool server; the server log says whether the pool refunds it.
- After each share batch, payout or round close sent by that account, the pool sends it the measured gas. The price counts
  at most the block's base fee plus 2 gwei, whatever the transaction paid.
- The refund comes only from coins not yet distributed, never from coins that already belong to miners or to the operator's fee.
  All refunds together are at most 1 % of everything the pool has received; the Explorer shows the total as *Gas paid by the pool*.
- Anyone else who submits shares or triggers payouts still pays their own gas, as before.
- The fee stays the operator's income; it no longer has to cover the server's gas.

`PoolFactory2` is an ordinary contract without an owner. Anyone can deploy it from the Explorer (**Pools → Create a pool**,
when the network does not have it yet). Apps trust it only after its address is added to `packages/node/src/mining/pool-factories.js`
and `packages/explorer/public/deployments.json` (`poolFactory2`), and only when the code at that address matches the build
(SHA-256 of the runtime code). The original factory stays part of the network rules and keeps working.

### One summary per round instead of every share (version 3, not deployed yet)

Version 2 sends every share to the chain; shares are over 99 % of all transactions and most of every node's data.
Version 3 (`AetherPool3`, created by `PoolFactory3`) keeps the shares on the pool server and sends two transactions per round:

1. **Commit** (within 32 blocks after the round ends): a Merkle root over all the round's shares, their count, the total work
   and the hash of the miners' list. The leaves are sorted by (miner, share hash) and each carries the work before it, so each
   miner owns one stretch of the round's work.
2. **Proof** (within 64 blocks after the commit): the hash of the second block after the commit picks 20 points in the round's
   work, weighted by work. The server (or anyone) sends the shares under those points with their Merkle proofs and the next
   leaf; the network checks each share's proof of work as in version 2 and credits every miner its listed work.

Invented or repeated work is caught with probability 1 - (1 - f)^20 for a made-up fraction f of the work (88 % for 10 %).
A round whose proof does not arrive is void: anyone calls `voidRound` and the operator's **bond** (set when creating the pool,
deposited with `depositBond`, held while rounds are open) goes to the miners. A miner the server leaves out, or every miner if
the server disappears, still submits shares directly (`submitShares`, as in version 2); a miner's work in a round is then its
direct work alone, never both. Payouts, the fee and the server's gas refunds work as in version 2.

On chain this is about 2.5 million gas and a few tens of kB per round (16 blocks or more) instead of about 220,000 gas and
a few hundred bytes per share, and no storage slot per share. The pool server (`packages/node/src/mining/pool.js` with
`pool3-tree.js`) does all of it by itself; above 128 miners in a round the rest are sent as direct shares. Nodes trust a
`PoolFactory3` only when its code matches the build (`POOL_FACTORY3_SHA256` in `pool-factories.js`). The mainnet address is published in `deployments.json` as `poolFactory3`.

## Solo mining

Without a pool, a miner mines for its own address and receives the whole block reward and all fees whenever it finds a block. The Explorer lists solo miners on [Miners](https://explorer.quinvium.com/miners); on the Pools page the largest solo miners are shown one by one and the rest are summed up in one row.

## Community pools

Besides the official pool below, you can mine in a community pool or run your own (see *For operators* above):

| Pool | Contract | Stratum | Fee |
| --- | --- | --- | --- |
| Kobold Pool | `0x9b6424f43effce985f90dc996b7f3714dec57e5e` | `stratum+tcp://qu.koboldpool.com:3780` | 0 % |

The user name is your address with a device name (`0xYOUR_ADDRESS.rig1`), any password works. Kobold Pool accepts Stratum miners only (ASICs and Ethash GPU miners): its server does not provide the Quinvium pool API (`aether_poolWork`), so the miner built into the Quinvium app cannot mine there and would fall back to solo. The app's miner can mine in the official pool below, which runs the Quinvium pool server.

## Get your pool listed

A pool contract created in the Explorer (**Pools → Create a pool**) is listed by itself. A traditional pool with its own Stratum and payouts (the block reward goes to the operator's wallet, like miners.science) is shown in the Explorer's hashrate split, on the pools page and next to its blocks once it is named in `packages/explorer/public/deployments.json` under `stratumPools` for chain `52401`:

```json
{ "name": "Example Pool", "address": "0xWALLET_THAT_RECEIVES_THE_BLOCK_REWARDS", "website": "https://example.org/qu", "fee": "1 % PPLNS" }
```

If the reward wallet and payout method are verified but the fee is unconfirmed, use `"fee": null` with the payout method (for example, `"payout": "PPLNS"` for [GTPool.io](https://gtpool.io/)). The Explorer shows a dash for the fee. Once the operator confirms the rate, replace both fields with the usual fee text.

For pools that require registration, include `"login": "account"`. On GTPool.io, select QU and use the internal mining address assigned to your account. Set your Quinvium wallet address (`0x…`) on the pool website for payouts only.

The Explorer also uses `contractPoolLabels` for address labels such as **Quinvium Pool v3**. The verified factory supplies the pool listing and the contract supplies its fee. Adding the same contract to `stratumPools` would count the pool twice.

Two ways to get there:

- Open a pull request that adds your entry to that list. The test `packages/explorer/test/stratum-pools.test.mjs` checks the entry (name of 2 to 32 characters, a wallet address, an https website, the fee as text with %), and the Explorer picks it up within 15 minutes of the merge.
- Or fill in the form **List my mining pool** under [Issues → New issue](https://github.com/Lakylife/quinvium/issues/new/choose) and a maintainer adds it.

The pool must already have found a block on mainnet with that wallet. Technical notes for operators: plain Ethash (epochs of 30,000 blocks, not Etchash), chainId 52401, a Quinvium node with `eth_getWork` / `eth_submitWork` and the pool's wallet as the coinbase.

## The official pool

The official Quinvium Pool keeps running: on 8 December 2026 its server moved to a new machine (the same addresses, the same contract), so it does not end on 12 December as announced earlier.

On 20 December 2026 the pool got a version 3 contract (one commitment per round instead of one transaction per share, see the version 3 section above). A contract cannot be upgraded, so the pool has a new address; the server, Stratum address, operator and relayer stay the same, and miners change nothing: Stratum miners follow the server, and the Quinvium app from 2.21.0 moves a miner saved on the version 2 pool to the version 3 pool by itself once the server works for it. Older versions of the app do not know version 3 pools and mine solo after the switch until they are updated.

Coins earned here stay in the contract: withdraw them with **Withdraw** on its pool page or `quinvium pool claim 0x54816dabdb710c3dcf55d635e392526b47c64bc6`. What the version 2 contract still owes stays there and is withdrawn the same way with its address.

| | |
| --- | --- |
| Contract | `0x54816dabdb710c3dcf55d635e392526b47c64bc6` (version 3, created 20 December 2026, bond 100 QU) |
| Earlier contracts | `0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8` (version 2, 18 November to 20 December 2026) and `0x7ec85f6dfd7baa9f4d0ff93713a7297150a23e5a` (until 18 November 2026); miners withdraw what is left on their pool pages |
| Server | `https://pool.quinvium.com` |
| Stratum | `stratum+tcp://pool.quinvium.com:4444` |
| Fee | 2 % (version 3; 1 % in version 2) |
| Round / window | 32 blocks / 16 rounds |

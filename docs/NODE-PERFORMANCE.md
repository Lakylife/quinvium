# Measuring node sync and pool work

Use Node.js 24 and the project's locked dependencies. Run these commands from the repository root. Start with the dev chain and a fresh data folder. The performance tools never need an existing wallet, pool account or a copy of the mainnet database.

## Desktop controls

- **Node → Node settings → PoW verification threads** selects automatic mode or 1, 2, 4, 8, 12 or 16 workers. Saving this choice restarts a running node. Automatic mode uses available CPU parallelism minus one, bounded between zero and four. Try two and four on older machines before testing higher counts. The choice affects verification of blocks and pool shares. State execution still follows chain order.
- **Local sync speed** measures the change in canonical height between local status polls while catching up. The display waits for two samples and resets after a rollback, restart, network change or long pause. A rate of zero can mean that the node is checking a competing branch.
- The desktop reports progress before fetching the node endpoints and address history. During catch-up it requests a window of recent block summaries and refreshes the wallet at most once per 15 seconds, with a final refresh on return to the tip. Live statistics still update independently. During normal operation a new summary can extend the cached window only if the parent hash matches.
- The Explorer opens its search form before waiting for node statistics. Recent block links appear before the charts. Live updates run one at a time and keep one pending refresh. They start at least three seconds apart during catch-up. A failed embedded page can retry after the node responds, up to three times.
- The node delays starting background history compression and online pruning during a download. Compression can pause between batches and resume from its saved position. A prune already in progress finishes normally. Startup database maintenance is unchanged.
- **Node → Connections and access → Only this computer → Outgoing P2P connections only** lets a node download and relay over connections it initiates. Saving turns off the P2P listener, LAN discovery and P2P port forwarding. The node needs a reachable peer. It cannot serve as a seed in this mode. Check the separate public RPC tunnel switch as well.
- Fresh private and LAN desktop profiles no longer request router mappings by default. Upgrades keep a previously stored true value, including one saved by an older UI. Review the checkbox after upgrading. This change does not edit Windows Firewall or remove existing router rules. LAN mode listens for RPC and Stratum on all IPv4 interfaces. Enabling a pool can switch local access to LAN. Internet mode requests its own mappings.

## Run a node without the desktop wallet

For a standalone dev smoke test, choose a fresh directory and unused ports. For example, from a source checkout run

```sh
node packages/node/src/cli.js --network dev --data-dir ./dev-sync-test --p2p-outbound-only --rpc-port 0 --stratum-port 0 --no-site-check --pow-threads auto --sync-stats
```

The example starts an isolated dev node. It will stay at genesis until it has a source of blocks. Stop it with Ctrl+C. A standalone full node needs its own node identity and database. It can sync without opening the desktop wallet or having the user's spending keys. Never open one live data directory from two processes. A pool operator separately needs the gas-paying account described in [Mining pools](POOLS.md).

The P2P option rejects LAN discovery, UPnP and public mode. RPC and Stratum keep their independent bind options and default to loopback. Outbound-only nodes report port zero and a null seed in `aether_nodeInfo`. This is a P2P setting, not a system firewall.

`--pow-threads auto` retains the existing default. Explicit values from 0 to 16 select a worker count. Zero runs verification on the main thread and is useful as a benchmark control. The local `--sync-stats` log line appears approximately every ten seconds. No resource data is added to public RPC.

| Field | Interpretation |
| --- | --- |
| height, syncing, peers | Canonical height, active download flag and count of connected peers |
| elapsedMs, blocksPerSecond | Observed interval and net height gain per second, floored at zero on rollback |
| sinceStartMs, netBlocks | Elapsed time and signed height change since this sampler started. The change can be negative after a reorganization. |
| loopSamples, loopP95Ms, loopMaxMs | Number of main event loop observations, 95th percentile and maximum interval in milliseconds. An idle interval is about 20 ms. Missing timings are null. |
| powWorkers, powPending | Active workers and jobs already dispatched and awaiting a result |
| cpuPercent, rssMiB | Process CPU across threads, with 100% per full core, and resident memory |
| dbMiB, walMiB | Database and write-ahead log file sizes in MiB. A failed read yields null. Sizes do not measure write throughput. |

The sampler omits peer addresses, file paths and wallet data. Other log lines can contain identifying information. Share only the necessary redacted measurements. See [SECURITY.md](../SECURITY.md) for private reporting.

## Diagnose a slow catch-up

For the existing 2.21.2 client, an optional standalone Node.js 24 script can observe an already running local node. It needs no package installation. Run it once while the node is catching up. Keep the computer awake and the wallet locked.

```sh
node scripts/observe-sync.mjs --port 8545 --samples 7 > sync-report.json
```

The script requests only `aether_stats` at 127.0.0.1. It never follows redirects. The defaults are the mainnet RPC port and seven samples about ten seconds apart. Each attempt has an eight-second deadline. Choose 2–61 samples. The script does not change settings or upload the report. Inspect any report before sharing. It includes local block heights, peer counts, chain ID, reported gap and response timing. It omits hostnames, peer addresses, wallet information and raw responses.

The 95th percentile and maximum use successful responses only. Check failures and timeouts separately. In each continuous segment, `netBlocksPerSecond` measures local progress and `gapChange` is the final gap minus the first gap. A negative change means the gap closed. A failure, network switch, rollback or loss of peers ends the segment. At least two comparable samples are needed for a rate. Seven observations provide a quick check. For a longer run use 61 samples.

Record the build, OS, storage type and two pairs of local and target heights at least ten minutes apart. Include the elapsed time, the worst time to open Explorer and whether typing or changing tabs stalled. Record disk active time, read/write latency and CPU usage per core if available. A shrinking gap measures net progress against a moving peer tip. The target can change as peers reconnect. Use the same peer view and compare the local height separately.

The loop probe samples the node process. It cannot measure a stalled Electron renderer or identify a slow disk by itself. Compare several intervals with the Explorer closed and open, using the same build and volume. Keep the node running and the spending wallet locked. A slow sync alone does not establish a single-thread bottleneck.

```sh
node scripts/benchmark-ui-sync.mjs --blocks 32
```

The test inserts two development transfers per block into temporary SQLite. Between imports it times one cycle of statistics, recent blocks and recent transactions. It counts calls to the block storage API and checks the final chain again after reopening the database. These counts exclude physical I/O, network delays, queueing and rendering. The harness accepts 1–128 blocks.

With Playwright and its Chromium browser installed, the separate browser regression runs with

```sh
node --test packages/explorer/test/sync-responsiveness.mjs
```

Set `CHROMIUM_PATH` to an existing Chromium executable if needed. The test serves the actual Explorer assets from a loopback development node. It delays responses, sends simulated head notifications, checks search and navigation while requests are pending, and verifies that the final update clears the catch-up indicator. It never needs a live pool.

## Compare worker counts and storage

```sh
node scripts/benchmark-sync.mjs --blocks 192 --threads 0,2,4,8 --rounds 4
node scripts/benchmark-sync.mjs --blocks 256 --threads 4 --rounds 4 --compare-prefetch
node scripts/benchmark-sync.mjs --blocks 128 --threads 2,4 --empty
```

The fixture mines a dev chain once per invocation. It contains one signed transfer per block unless `--empty` is set. Each replay uses a fresh SQLite database. To choose the storage device, pass `--temp` with an existing parent directory on it. The tool removes only its own temporary subdirectories. The epoch cache uses the test cache in the system temp folder.

Timing starts after generating blocks, loading the epoch cache and warming the workers with unrelated inputs. An in-process peer serves real header and block requests. The receiver decodes the data, verifies proofs, executes transactions and commits state. The timer stops before closing the database. After reopening, the tool checks the head, cumulative work, state root and balances and nonces of the miner and any transfer accounts. It exits with an error on a discrepancy.

Compare medians and ranges across rounds. The starting worker count rotates. The `writeTransactionMs` field includes work inside outer SQLite transactions, including application logic. It is part of the elapsed time. The event loop delay histogram samples at 10 ms resolution. Small sample counts make the p95 noisy. This test excludes real network delays, cold epoch generation, pruning, large contracts and concurrent desktop work.

The default mode precomputes a batch on workers. With no workers the node skips preparing speculative hints. The optional CLI setting `--bounded-prefetch` tries smaller refills to reduce long queues. Each refill targets three jobs per worker, allowing for already dispatched jobs. Work waiting for an epoch cache may be invisible to this count. A large share batch may therefore need additional on-demand verification. The comparison command alternates both modes on the same blocks. Both modes use the same validation rules.

## Compare local volumes

Create one or two empty test directories on the local devices to compare. Pass the directories explicitly. For a single volume, omit the second `--temp` argument.

```sh
node scripts/benchmark-storage.mjs --temp ./one --temp ./two --blocks 32 --rounds 2 --workers 2 > comparison.json
```

This opt-in test runs independent dev fixtures. It reverses order on alternate rounds to reduce bias. The output labels the directories A and B in command-line order. It includes local import throughput, event loop timing, RPC read timing and verification after reopening each database. The test never selects a disk automatically. Keep the machine's power mode and background load stable. The operating system may cache the entire short test. Two directories on the same volume only test the harness. They cannot establish a hardware difference.

During ordinary peer sync, batch preparation yields between rows after about eight milliseconds of work. One expensive row can exceed that target. The check applies to preparation of the next batch. It cannot interrupt execution of an individual transaction.

## Check two miners

```sh
node scripts/benchmark-pool.mjs --threads 2 --shares-per-rig 32
node scripts/benchmark-pool.mjs --stratum --threads 2 --shares-per-rig 4
```

The first command calls the v3 pool directly. The second runs two ETHPROXY sessions on an ephemeral loopback port. Each simulated miner logs in, gets work and submits valid non-block shares. The loopback check allows two to four shares per miner. Fixture generation is outside the timer. Both checks verify unique stored shares and report latency. They cover admission into an in-memory round. Durable storage, chain settlement, stale jobs after a new block and real GPU performance require separate tests.

## Release checks still needed

1. Repeat on Windows and Linux with a 5–8 year old desktop, HDD and SATA SSD, plus a dual-socket server. Record CPU, memory, disk, OS, power policy and node build. Include cold starts and restarts.
2. Compare the same range of historical blocks under idle conditions and with two authorized mining rigs. Include a pool-heavy range, an epoch transition, a network reconnect and a controlled shutdown. Track rate, queue depth, RPC latency, disk activity, duplicate shares, stale shares and payouts independently.
3. On a clean Windows profile and an upgraded profile, check listening interfaces, LAN discovery, router mappings and independent tunnel settings. Repeat after changing modes and restarting. Use a private report for any unexpected exposure.
4. Exercise [offline block archives](BLOCK-ARCHIVES.md) against larger, independently pinned historical ranges. Check free space, interrupted imports and restart on target filesystems. Keep automated distribution disabled pending separate review.

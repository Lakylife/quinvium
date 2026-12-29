# Offline block archives

This experimental source tool transfers public blocks between machines. It can help when a slow peer connection is the limiting factor or several operators need the same history. Every new block still goes through the normal chain checks. CPU, transaction execution and database writes can still dominate the time to catch up.

Use Node.js 24 and the locked dependencies. The commands run from the project root or the test kit. No wallet, private key, seed phrase or network port is needed. The program opens no listener and downloads nothing. Run it as a regular user.

## Decide which range to send

1. On the receiving machine, record the network, local block height and hash. On the sending machine, check that the block at this height has the same hash. Choose a stable final height that the sender has already validated.
2. Use a full archive if starting from genesis. To catch up from a matching prefix, use the local height as the sender's `--after` value. The next block is the first record in the file.
3. Stop the nodes using the relevant databases before copying. The sender reads a consistent SQLite snapshot. A busy writer can keep the write-ahead log growing. An advancing receiver can invalidate the prefix check.
4. Use new paths outside the live data directories. Allow space for the archive, the entire resulting database, the local epoch caches and temporary SQLite files. Use local storage that supports hard links, such as NTFS. The archive and its staging file share a parent directory. The same applies to the destination and its staging directory.

## Export on a synchronized node

These examples use an isolated development chain. Replace the paths and heights with ones appropriate for your node.

```sh
node scripts/chain-archive.mjs export --network dev --data-dir ./sender --through 36 --file ./full.qub
node scripts/chain-archive.mjs export --network dev --data-dir ./sender --after 18 --through 36 --file ./tail.qub
```

The first command exports blocks 1 through 36. The second exports 19 through 36. Omitting `--through` selects the sender's current tip. Standard output contains JSON with the network, base and final heights, both block hashes and the file's SHA-256 digest. The archive contains headers and transaction bodies only. It excludes SQLite state, receipts, pending transactions, peer records, node identity and wallet files.

Transfer the file separately. Obtain its expected digest from an authenticated channel. Independently confirm the final block hash at the selected height with a trusted, already synchronized node. A digest and a block hash supplied by an unknown archive host alone cannot identify the canonical chain. No public archive service or automatic download is enabled.

## Replay on the receiving machine

Replace DIGEST and FINAL_HASH below with the 64 hexadecimal digits of the expected SHA-256 digest and the independently checked 0x-prefixed block hash. Use the digest specific to the chosen archive. Choose only the applicable command.

```sh
node scripts/chain-archive.mjs import --network dev --file ./full.qub --output ./fresh --sha256 DIGEST --tip-hash FINAL_HASH --workers 2
node scripts/chain-archive.mjs import --network dev --file ./tail.qub --base-dir ./own-node-at-18 --output ./extended --sha256 DIGEST --tip-hash FINAL_HASH --workers 2
```

For a delta, `--base-dir` must point to **your own locally validated database** at precisely the advertised base. Never accept another party's SQLite file. The tool uses SQLite backup to stage a copy of that database. It reuses the already validated prefix, including any local pruning, and validates all new blocks. No third-party state is trusted. Existing database contents such as peer records can remain in your local copy. Do not distribute that copy.

The full import starts from the compiled genesis allocation. Both modes check the file digest before parsing and again over the bytes used during replay. They check the network, base and final hashes, block order and links. Normal block insertion checks PoW, transaction bodies, execution, state and receipt roots and the configured checkpoints. Verification workers can prepare upcoming work while insertion stays ordered. The default worker count uses the node's normal automatic setting. Explicit values are 0–16.

The script closes and reopens the staged database, compares the final height, block hash, state root and cumulative work, and checkpoints SQLite. It then places `chain.db` in a new directory. It refuses to overwrite an existing destination. No settings are switched automatically. Existing wallet files, private identity and spending keys stay in their original locations.

## After replay

Check the final height and hash once more. Start a **separate** node using the new data directory and let it request subsequent blocks from peers. Keep the original data until the new node is confirmed healthy. A new node directory can create a new P2P identity. This is a node bootstrap tool and has no wallet migration function.

Ctrl+C requests cancellation between operations. A normal failure or cancellation discards the staging directory. A power loss or forced process termination can leave a hidden `.qu-export-*` or `.qu-replay-*` directory. Never run a node from staging. The tool does not resume a partial archive or select a wallet database automatically.

## File format

The 128-byte prefix contains the eight ASCII bytes QUBLOCK1, uint64 chain ID, 32-byte genesis hash, uint64 base height, 32-byte base hash, uint64 end height and 32-byte end hash. Each record contains uint32 header length, uint32 body length, canonical RLP header bytes and the stored body. Integers are unsigned big-endian. The body is RLP or a zero byte followed by raw DEFLATE of RLP. Decoded bodies are bounded by the current block size limit. Each record has exactly one block. Unknown versions, gaps, noncanonical data and trailing bytes are rejected.

// Pruned node: the state of old blocks goes away, the newest state, all blocks and new blocks keep working.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { existsSync, statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { Address, generateAddress } from '@ethereumjs/util';
import { WEI } from '../src/params.js';
import { newChain, wallet, mine, transfer, tmpData } from './helpers/chain.js';
import { pruneChain, pruneChainOnline, vacuumIfWorth, vacuumOnDisk, stateFrom } from '../src/core/prune.js';
import { ethCall } from '../src/rpc/call.js';

// Every call adds one to storage slot 1: PUSH1 1 SLOAD PUSH1 1 ADD PUSH1 1 SSTORE STOP
const RUNTIME = '6001546001016001550' + '0';
const INIT = `600a600c600039600a6000f3${RUNTIME}`;

test('pruning keeps the newest state, the blocks and the ability to add blocks; old state gives a clear error', async () => {
  const dir = tmpData();
  const a = wallet();
  const b = wallet();
  const alloc = { [`0x${Buffer.from(a.address).toString('hex')}`]: { balance: 1000n * WEI } };
  const chain = await newChain({ alloc, dataDir: dir });
  let nonce = 0n;
  await mine(chain, { txs: [transfer(chain, a, undefined, 0n, nonce++, { gas: 100000n, data: Buffer.from(INIT, 'hex') })] });
  const contract = generateAddress(a.address, new Uint8Array([0]));
  for (let i = 0; i < 30; i++) {
    await mine(chain, { txs: [transfer(chain, a, b.address, WEI, nonce++), transfer(chain, a, contract, 0n, nonce++, { gas: 60000n })] });
  }
  const head = chain.head;
  const oldRoot = chain.getHeaderByNumber(5n).stateRoot;
  const count = () => Number(chain.store.db.prepare('SELECT COUNT(*) AS c FROM kv').get().c);
  const before = count();

  assert.equal(pruneChain(chain, { keep: 4, every: 1000 }), null, 'not due yet: fewer blocks than `every` since the start');
  assert.ok(chain.store.nodes.map.size > 0, 'the blocks left state nodes in memory');
  const r = pruneChain(chain, { keep: 4, every: 10, path: join(dir, 'chain.db') });
  assert.equal(chain.store.nodes.map.size, 0, 'the nodes in memory go with the pruned ones');
  assert.equal(r.head, Number(head.number));
  assert.equal(r.from, Number(head.number) - 3);
  assert.equal(stateFrom(chain.store), r.from);
  assert.ok(count() < before / 2, `kept ${count()} of ${before} state nodes`);
  assert.equal(pruneChain(chain, { keep: 4, every: 10 }), null, 'just pruned');
  assert.ok(!existsSync(join(dir, 'chain.db-wal')) || statSync(join(dir, 'chain.db-wal')).size < 1_000_000, 'no big WAL left after VACUUM');

  const state = await chain.stateAt(head.stateRoot);
  assert.equal((await state.stateManager.getAccount(new Address(b.address))).balance, 30n * WEI);
  assert.equal(Buffer.from(await state.stateManager.getCode(new Address(contract))).toString('hex'), RUNTIME);
  assert.equal(BigInt(`0x${Buffer.from(await state.stateManager.getStorage(new Address(contract), new Uint8Array(32).fill(0).map((_, i) => (i === 31 ? 1 : 0)))).toString('hex')}`), 30n);
  // The state of the oldest kept block is whole too.
  const first = await chain.stateAt(chain.getHeaderByNumber(BigInt(r.from)).stateRoot);
  assert.equal((await first.stateManager.getAccount(new Address(b.address))).balance, 27n * WEI);

  await assert.rejects(chain.stateAt(oldRoot), /no longer kept/);
  await ethCall(chain, head, { from: `0x${Buffer.from(a.address).toString('hex')}`, to: `0x${Buffer.from(contract).toString('hex')}` });
  await assert.rejects(ethCall(chain, chain.getHeaderByNumber(5n), { to: `0x${Buffer.from(contract).toString('hex')}` }), /no longer kept/);

  // New blocks build on the kept state, also after the node starts again.
  await mine(chain, { txs: [transfer(chain, a, b.address, WEI, nonce++), transfer(chain, a, contract, 0n, nonce++, { gas: 60000n })] });
  chain.store.db.close();
  const again = await newChain({ alloc, dataDir: dir });
  assert.equal(again.head.number, head.number + 1n);
  const s2 = await again.stateAt(again.head.stateRoot);
  assert.equal((await s2.stateManager.getAccount(new Address(b.address))).balance, 31n * WEI);
  again.setClock(Number(again.head.timestamp));
  await mine(again, { txs: [transfer(again, a, b.address, WEI, nonce++)] });
  assert.equal(again.head.number, head.number + 2n);
  assert.ok(again.getHeaderByNumber(1n), 'old blocks stay');
  again.store.db.close();
});

test('pruning while running: blocks keep coming in between the slices, the newest state stays whole, the file shrinks at the next start', async () => {
  const dir = tmpData();
  const a = wallet();
  const b = wallet();
  const alloc = { [`0x${Buffer.from(a.address).toString('hex')}`]: { balance: 1000n * WEI } };
  const chain = await newChain({ alloc, dataDir: dir });
  let nonce = 0n;
  await mine(chain, { txs: [transfer(chain, a, undefined, 0n, nonce++, { gas: 100000n, data: Buffer.from(INIT, 'hex') })] });
  const contract = generateAddress(a.address, new Uint8Array([0]));
  const step = () => mine(chain, { txs: [transfer(chain, a, b.address, WEI, nonce++), transfer(chain, a, contract, 0n, nonce++, { gas: 60000n })] });
  for (let i = 0; i < 40; i++) await step();
  const oldRoot = chain.getHeaderByNumber(5n).stateRoot;
  const count = () => Number(chain.store.db.prepare('SELECT COUNT(*) AS c FROM kv').get().c);
  const before = count();

  assert.equal(await pruneChainOnline(chain, { keep: 4, every: 1000 }), null, 'not due yet');
  // Every few slices a new block arrives: it writes new nodes and points to old ones the marking may not have reached.
  let slices = 0;
  let added = 0;
  const slice = async () => { slices += 1; if (slices % 3 === 0 && added < 12) { added += 1; await step(); } };
  const r = await pruneChainOnline(chain, { keep: 4, every: 10, slice });
  assert.ok(r, 'pruned');
  assert.ok(added > 0, 'blocks were added while pruning');
  assert.equal(chain.store.pruneGuard, null, 'the guard is gone afterwards');
  assert.equal(stateFrom(chain.store), r.from);
  assert.ok(r.removed > 0 && count() < before, `kept ${count()} of ${before} state nodes`);
  assert.equal(await pruneChainOnline(chain, { keep: 4, every: 50 }), null, 'just pruned');

  const head = chain.head;
  const sent = 41 + added;
  const state = await chain.stateAt(head.stateRoot);
  assert.equal((await state.stateManager.getAccount(new Address(b.address))).balance, BigInt(sent - 1) * WEI);
  const slot1 = new Uint8Array(32); slot1[31] = 1;
  assert.equal(BigInt(`0x${Buffer.from(await state.stateManager.getStorage(new Address(contract), slot1)).toString('hex')}`), BigInt(sent - 1));
  // Every block from the start of the kept window up to the new head still has its whole state.
  for (let n = r.from; n <= Number(head.number); n++) {
    const s = await chain.stateAt(chain.getHeaderByNumber(BigInt(n)).stateRoot);
    assert.equal((await s.stateManager.getAccount(new Address(b.address))).balance, BigInt(n - 1) * WEI, `state of block ${n}`);
  }
  await assert.rejects(chain.stateAt(oldRoot), /no longer kept/);
  await ethCall(chain, head, { from: `0x${Buffer.from(a.address).toString('hex')}`, to: `0x${Buffer.from(contract).toString('hex')}` });

  // New blocks after pruning, then a restart that shrinks the file.
  await step();
  chain.store.db.close();
  const again = await newChain({ alloc, dataDir: dir });
  const v = vacuumIfWorth(again.store, join(dir, 'chain.db'), { share: 0.01, min: 0 });
  assert.ok(v && v.after < v.before, `file ${v?.before} -> ${v?.after} bytes`);
  assert.equal(vacuumIfWorth(again.store, join(dir, 'chain.db')), null, 'nothing worth shrinking afterwards');
  again.setClock(Number(again.head.timestamp));
  await mine(again, { txs: [transfer(again, a, b.address, WEI, nonce++)] });
  const s2 = await again.stateAt(again.head.stateRoot);
  assert.equal((await s2.stateManager.getAccount(new Address(b.address))).balance, BigInt(sent + 1) * WEI);
  again.store.db.close();
});

test('VACUUM builds its copy on disk next to the database, not in memory, and the store setting comes back', () => {
  const dir = mkdtempSync(join(tmpdir(), 'quinvium-vacuum-'));
  const path = join(dir, 'chain.db');
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA temp_store=MEMORY; CREATE TABLE t(x)');
  const ins = db.prepare('INSERT INTO t VALUES(randomblob(1000))');
  for (let i = 0; i < 4000; i++) ins.run();
  db.exec('DELETE FROM t WHERE rowid % 2 = 0; PRAGMA wal_checkpoint(TRUNCATE)');
  const before = statSync(path).size;
  // The 21 December 2026 pool node: VACUUM with temp_store=MEMORY built the whole copy in RAM and hit a 3 GB limit.
  const seen = [];
  const exec = db.exec.bind(db);
  db.exec = (sql) => { if (/VACUUM/.test(sql)) seen.push(db.prepare('PRAGMA temp_store').get().temp_store); return exec(sql); };
  vacuumOnDisk(db, path);
  assert.deepEqual(seen, [1], 'VACUUM ran with temp_store=FILE');
  assert.equal(db.prepare('PRAGMA temp_store').get().temp_store, 2, 'back to MEMORY for normal work');
  assert.ok(statSync(path).size < before, `file ${before} -> ${statSync(path).size} bytes`);
  db.close();
});

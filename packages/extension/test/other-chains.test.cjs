// Bitcoin, Solana and the other EVM networks in the Chrome extension: addresses, signed payments, fees, coins and what
// websites may see. The networks are played by fake-chains.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');
const { fakeChains, USDC, OWN_TOKEN, FAKE_USDC, SOL_USDC } = require('./fake-chains.cjs');

const PHRASE = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const PASSWORD = 'long-enough-password';
const BTC = 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu';   // the first address of this phrase in the BIP84 document
const SOL = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk';    // m/44'/501'/0'/0'
const EVM = '0x9858EfFD232B4033E47d90003D41EC34EcaEda94';
const TO_BTC = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq';
const TO_SOL = 'Hh8QwFUA6MtVu1qAoq12ucvFHNwCcVTV7hpWjeY1Hztb';
const TO_EVM = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';

// The worker's scripts run here as in the extension, in one global scope with chrome.* replaced.
const area = () => { const d = {}; return { d, get: async (k) => (k === null || k === undefined ? { ...d } : typeof k === 'string' ? (k in d ? { [k]: structuredClone(d[k]) } : {}) : Object.fromEntries(k.filter((x) => x in d).map((x) => [x, d[x]]))), set: async (o) => { Object.assign(d, structuredClone(o)); }, remove: async (k) => { for (const x of [k].flat()) delete d[x]; }, clear: async () => { for (const x of Object.keys(d)) delete d[x]; }, setAccessLevel: async () => {} }; };
const local = area();
const session = area();
const any = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : any), apply: () => any });
globalThis.self = globalThis;
globalThis.ServiceWorkerGlobalScope = Object;   // the worker of the extension, not a window of the app
globalThis.chrome = new Proxy({ storage: { local, session }, runtime: new Proxy({ id: 'test' }, { get: (t, k) => t[k] ?? any }) }, { get: (t, k) => t[k] ?? any });
const run = (f) => vm.runInThisContext(readFileSync(join(__dirname, '..', f), 'utf8'), { filename: f });
globalThis.importScripts = (...files) => files.forEach(run);
run('background.js');
const cmds = vm.runInThisContext('commands');
const page = vm.runInThisContext('({ pageNetwork, setChain, networks })');
const { internals, bitcoin, solana } = globalThis.quinviumChains;

const holding = internals.tokenAccount(SOL, SOL_USDC, 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
let net;
globalThis.fetch = async (url, init = {}) => {
  const r = net.answer(String(url), init.body);
  if (!r) throw new TypeError('fetch failed');
  return new Response(r.body, { status: r.status });
};
async function wallet() {
  await local.clear(); await session.clear();
  net = fakeChains({ solAddress: SOL, tokenAccounts: { [holding]: 7_000_000n } });
  await cmds.create({ phrase: PHRASE, password: PASSWORD });
}
const read = (raw) => ethers.decodeBase64(raw);

test('addresses are the ones other wallets show for the same phrase', () => {
  assert.equal(bitcoin.address(bitcoin.key(PHRASE, 0)), BTC);
  assert.equal(bitcoin.exportKey(bitcoin.key(PHRASE, 0)), 'KyZpNDKnfs94vbrwhJneDi77V6jF64PWPF8x5cdJb8ifgg2DUc9d');
  assert.equal(solana.address(solana.key(PHRASE, 0)), SOL);
  // The account that holds USDC for an owner, as the SPL library derives it.
  assert.equal(internals.tokenAccount('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk', SOL_USDC, 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'), '5N3f1tj9v1vc5TUZ8S7mCAnVmjVKrfnzXWhxLaxyZAgt');
});

test('only addresses of the same network are accepted', () => {
  for (const a of [TO_BTC, '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', 'bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr']) assert.ok(bitcoin.valid(a), a);
  for (const a of ['tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', TO_BTC.replace(/q$/, 'p'), TO_EVM, TO_SOL, '']) assert.ok(!bitcoin.valid(a), a);
  assert.ok(solana.valid(TO_SOL));
  // An address without a private key (an account of a program) is refused.
  for (const a of [holding, TO_BTC, TO_EVM, '', 'abc']) assert.ok(!solana.valid(a), a);
});

test('Bitcoin: coins are chosen so that inputs = amount + change + fee, and dust goes to the fee', () => {
  const coins = [60_000n, 40_000n].map((value, i) => ({ txid: `${i + 1}${i + 1}`.repeat(32), vout: 0, value }));
  const one = internals.btcSelect(coins, 22, 20_000n, 5);
  assert.equal(one.inputs.length, 1);
  assert.equal(one.value + one.change + one.fee, 60_000n);
  const all = internals.btcSelect(coins, 22, null, 5);
  assert.equal(all.value + all.fee, 100_000n);
  assert.equal(all.change, 0n);
  const nearly = internals.btcSelect(coins, 22, 100_000n - all.fee - 100n, 5);
  assert.equal(nearly.change, 0n);
  assert.equal(nearly.fee, all.fee + 100n);
  assert.equal(internals.btcSelect(coins, 22, 100_000n, 5), null);
});

test('before a network is turned on, nobody is asked about it', async () => {
  await wallet();
  await assert.rejects(cmds.setNetwork({ chainId: 'bitcoin' }), /not turned on/);
  const o = await cmds.overview();
  assert.deepEqual(o.networks.slice(0, 5).map((n) => n.name), ['Quinvium', 'Quinvium Testnet', 'Quinvium Dev', 'Ethereum', 'Bitcoin']);
  await cmds.findCoins({ query: USDC });
  assert.ok(net.state.asked.every((h) => h.endsWith('quinvium.com')), net.state.asked.join());
});

test('Bitcoin: balance, a reviewed payment and Max', async () => {
  await wallet();
  await cmds.enableNetwork({ chainId: 'bitcoin' });
  const o = await cmds.overview();
  assert.equal(o.address, BTC);
  assert.equal(BigInt(o.balance), 100_000n);
  const q = await cmds.quote({ to: TO_BTC, value: '0.0002', decimals: 8 });
  assert.deepEqual(Object.keys(q.tiers), ['slow', 'normal', 'fast']);
  assert.equal(q.known, false);
  await assert.rejects(cmds.send({ to: TO_BTC, value: '0.0002', fee: { rate: q.tiers.normal.rate, max: '1' }, chainId: 'bitcoin' }), /fee has changed/);
  await assert.rejects(cmds.send({ to: TO_BTC, value: '0.0002', fee: { rate: 5, max: '5000' }, chainId: 1 }), /network was changed/);
  await assert.rejects(cmds.quote({ to: TO_BTC, value: '0.000001', decimals: 8 }), /too small/);
  await assert.rejects(cmds.quote({ to: TO_BTC, value: '0.002', decimals: 8 }), /Not enough confirmed/);
  await assert.rejects(cmds.quote({ to: BTC, value: '0.0002', decimals: 8 }), /your own address/);
  assert.equal(net.state.sent.length, 0);
  const id = await cmds.send({ to: TO_BTC, value: '0.0002', fee: { rate: q.tiers.normal.rate, max: q.tiers.normal.fee }, chainId: 'bitcoin' });
  const tx = globalThis.quinviumChainCrypto.Transaction.fromRaw(ethers.getBytes(`0x${net.state.sent[0].raw}`));
  assert.equal(tx.id, id);
  assert.equal(tx.getOutput(0).amount, 20_000n);
  assert.equal(tx.getOutputAddress(0, globalThis.quinviumChainCrypto.NETWORK), TO_BTC);
  assert.equal(tx.getOutputAddress(1, globalThis.quinviumChainCrypto.NETWORK), BTC, 'the change comes back');
  assert.equal(60_000n - 20_000n - tx.getOutput(1).amount, BigInt(q.tiers.normal.fee), 'the fee is the reviewed one');
  const { items } = await cmds.activityFeed();
  assert.equal(items[0].hash, id);
  assert.equal(items[0].status, 'pending');
  assert.equal((await cmds.quote({ to: TO_BTC, value: '0.0002', decimals: 8 })).known, true);
  const max = await cmds.maxAmount({ to: TO_BTC });
  const all = await cmds.quote({ to: TO_BTC, value: max, decimals: 8, all: true });
  for (const t of Object.values(all.tiers)) assert.equal(BigInt(t.value) + BigInt(t.fee), 100_000n, 'Max empties the account at every speed');
});

test('when the first server is down, the other public one is asked', async () => {
  await wallet();
  net.state.down.add('mempool.space');
  await cmds.enableNetwork({ chainId: 'bitcoin' });
  assert.equal(BigInt((await cmds.overview()).balance), 100_000n);
  net.state.down.add('blockstream.info');
  const o = await cmds.overview();
  assert.equal(o.online, false);
  assert.equal(o.balance, null);
});

test('Solana: SOL and USDC payments', async () => {
  await wallet();
  await cmds.enableNetwork({ chainId: 'solana' });
  assert.equal((await cmds.overview()).address, SOL);
  const coins = await cmds.assets();
  assert.deepEqual(coins.map((c) => [c.symbol, c.balance]), [['USDC', '7000000']]);
  const q = await cmds.quote({ to: TO_SOL, value: '0.5', decimals: 9 });
  assert.equal(q.rent, '0');
  const pay = (args, quote) => cmds.send({ ...args, fee: { rate: quote.tiers.normal.rate, max: (BigInt(quote.tiers.normal.fee) + BigInt(quote.rent)).toString() }, chainId: 'solana' });
  const id = await pay({ to: TO_SOL, value: '0.5' }, q);
  const bytes = read(net.state.sent[0].raw);
  const { ed25519, base58 } = globalThis.quinviumChainCrypto;
  assert.equal(base58.encode(bytes.slice(1, 65)), id);
  assert.ok(ed25519.verify(bytes.slice(1, 65), bytes.slice(65), base58.decode(SOL)), 'the signature belongs to the account');
  // The last instruction is the transfer: type 2, then 0.5 SOL in lamports.
  assert.equal(ethers.hexlify(bytes.slice(-12)), '0x020000000065cd1d00000000');
  const token = await cmds.quote({ to: TO_SOL, value: '2.5', token: SOL_USDC, decimals: 6 });
  assert.equal(token.rent, '754475', 'the recipient has no account for USDC yet');
  await pay({ to: TO_SOL, value: '2.5', token: SOL_USDC }, token);
  assert.equal(ethers.hexlify(read(net.state.sent[1].raw).slice(-10)), '0x0ca02526000000000006');
  await assert.rejects(cmds.quote({ to: SOL_USDC, value: '0.5', decimals: 9 }), /token or a program/);
  await assert.rejects(cmds.quote({ to: TO_SOL, value: '1.9999', decimals: 9 }), /small minimum/);
  await assert.rejects(cmds.quote({ to: TO_SOL, value: '0.0001', decimals: 9 }), /at least the minimum/);
  const all = await cmds.quote({ to: TO_SOL, value: await cmds.maxAmount({ to: TO_SOL }), decimals: 9, all: true });
  assert.equal(BigInt(all.tiers.normal.value) + BigInt(all.tiers.normal.fee), 2_000_000_000n);
  net.state.confirmed = true;
  const { items } = await cmds.activityFeed();
  assert.deepEqual(items.map((i) => i.status), ['ok', 'ok']);
});

test('Ethereum and Base: the payment is signed for the chosen network', async () => {
  await wallet();
  await cmds.enableNetwork({ chainId: 1 });
  assert.equal((await cmds.overview()).address, EVM);
  assert.deepEqual((await cmds.assets()).map((c) => [c.symbol, c.balance, c.verified]), [['USDC', '25000000', true]]);
  const hash = await cmds.send({ to: TO_EVM, value: '0.1', chainId: 1 });
  assert.equal(net.state.sent[0].tx.chainId, 1n);
  assert.equal(net.state.sent[0].tx.from, EVM);
  assert.equal(net.state.sent[0].tx.hash, hash);
  assert.equal((await cmds.activityFeed()).items[0].hash, hash);
  await assert.rejects(cmds.quote({ to: TO_EVM, value: '1', decimals: 18 }), /not enough of the main coin/i);
  await cmds.enableNetwork({ chainId: 8453 });
  const q = await cmds.quote({ to: TO_EVM, value: '0.1', decimals: 18 });
  assert.equal(q.l1Fee, '5000000000');
  const max = ethers.parseEther(await cmds.maxAmount({ to: TO_EVM }));
  assert.ok(max < 10n ** 18n && max > 99n * 10n ** 16n);
});

test('a coin is found by its address, added and removed; a namesake of a stablecoin gets a warning', async () => {
  await wallet();
  await cmds.enableNetwork({ chainId: 1 });
  const found = async (query) => (await cmds.findCoins({ query })).items;
  const [own] = await found(OWN_TOKEN);
  assert.equal(own.symbol, 'TKN');
  assert.equal(own.name, 'Some Token', 'without the character that reverses text');
  assert.equal(own.listed, false);
  await cmds.addCoin({ chainId: own.chainId, token: own.token });
  assert.ok((await cmds.assets()).some((c) => c.symbol === 'TKN'), 'an added coin is listed with a zero balance too');
  assert.equal((await found(OWN_TOKEN))[0].listed, true);
  await cmds.removeCoin({ chainId: 1, token: own.token });
  assert.ok(!(await cmds.assets()).some((c) => c.symbol === 'TKN'));
  const [fake] = await found(FAKE_USDC);
  assert.equal(fake.imitates, true);
  const [real] = await found(USDC);
  assert.equal(real.imitates, false);
  assert.equal(real.verified, true);
  assert.deepEqual((await found('usdc')).map((c) => c.network), ['Ethereum']);
  assert.deepEqual(await found('0x3333333333333333333333333333333333333333'), []);
  await cmds.removeCoin({ chainId: 1, token: real.token });
  assert.deepEqual(await cmds.assets(), [], 'a known coin can be removed as well');
});

test('websites stay on Quinvium while another network is chosen', async () => {
  await wallet();
  await cmds.enableNetwork({ chainId: 'bitcoin' });
  assert.equal((await page.pageNetwork()).chainId, 52401);
  await cmds.enableNetwork({ chainId: 1 });
  assert.equal((await page.pageNetwork()).chainId, 52401);
  await cmds.setNetwork({ chainId: 52402 });
  assert.equal((await page.pageNetwork()).chainId, 52402);
  await cmds.setNetwork({ chainId: 1 });
  assert.equal((await page.pageNetwork()).chainId, 52402);
});

test('an account from a private key has no address on Bitcoin and Solana', async () => {
  await wallet();
  await cmds.importKey({ key: `0x${'12'.repeat(32)}`, password: PASSWORD });
  await cmds.enableNetwork({ chainId: 'bitcoin' });
  const o = await cmds.overview();
  assert.equal(o.selected, 1);
  assert.equal(o.address, null);
  await assert.rejects(cmds.revealKey({ password: PASSWORD }), /imported from a private key/);
  await cmds.selectAccount({ index: 0 });
  assert.equal(await cmds.revealKey({ password: PASSWORD }), 'KyZpNDKnfs94vbrwhJneDi77V6jF64PWPF8x5cdJb8ifgg2DUc9d');
});

test('the node list joins the project\'s nodes, the list on GitHub and the nodes shared from the app', async () => {
  await wallet();
  const d = await cmds.publicNodes({ chainId: 52401 });
  assert.deepEqual(d.items, ['https://rpc.quinvium.com', 'https://rpc-backup.quinvium.com', 'https://listed.example.org', 'https://shared.example.org']);
  assert.equal(d.automatic, true);
  assert.equal((await cmds.probeNode({ chainId: 52401, url: 'https://listed.example.org' })).block, 32);
  assert.equal((await cmds.probeNode({ chainId: 52401, url: 'https://ethereum-rpc.publicnode.com' })).ok, false);
  await cmds.setRpc({ chainId: 52401, rpc: 'https://listed.example.org', community: true });
  assert.equal((await cmds.publicNodes({ chainId: 52401 })).automatic, false);
  net.state.down.add('listed.example.org');
  assert.equal(BigInt((await cmds.overview()).balance), 10n ** 19n, 'when the chosen community node goes away, the wallet still works');
  await assert.rejects(cmds.setRpc({ chainId: 52401, rpc: 'https://ethereum-rpc.publicnode.com' }), /different network/);
});

test('the Explorer can be chosen, only from the two known addresses', async () => {
  await wallet();
  assert.equal((await cmds.explorers()).current, 'https://explorer.quinvium.com');
  await cmds.setExplorer({ url: 'https://quinscan.org' });
  assert.equal((await cmds.overview()).network.explorer, 'https://quinscan.org');
  await assert.rejects(cmds.setExplorer({ url: 'https://quinscan.example' }), /Unknown Explorer/);
});

test('chain-crypto.js is built from the locked sources', () => {
  assert.match(readFileSync(join(__dirname, '..', 'chain-crypto.js'), 'utf8').slice(0, 400), /chain-crypto-src/);
});

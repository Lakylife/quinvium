'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { verifyDetached, dearmor, packets, PgpError } = require('../src/openpgp.cjs');

// Keys and signatures made by GnuPG (fixtures/openpgp/make.sh): each key is a certification-only primary key with a
// signing subkey, as the Tor Browser developers' key is.
const dir = path.join(__dirname, 'fixtures', 'openpgp');
const file = (name) => fs.readFileSync(path.join(dir, name));
const FPR = Object.fromEntries(fs.readFileSync(path.join(dir, 'fingerprints.txt'), 'utf8').trim().split('\n').map((l) => l.split(' ')));
const data = file('data.bin');
const verify = (options) => verifyDetached({ data, ...options });
const rejects = (fn, re) => assert.throws(fn, (e) => e instanceof PgpError && re.test(e.message));

// A new-format packet, for taking keys apart and putting them back together.
function packet(tag, body) {
  const len = body.length;
  const head = len < 192 ? Buffer.from([len])
    : len < 8384 ? Buffer.from([((len - 192) >> 8) + 192, (len - 192) & 0xff])
      : Buffer.concat([Buffer.from([255]), Buffer.from([len >>> 24, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff])]);
  return Buffer.concat([Buffer.from([0xc0 | tag]), head, body]);
}
const join = (list) => Buffer.concat(list.map((p) => packet(p.tag, p.body)));
// Packets of a key in order, with which part each belongs to: 'primary', 'uid' or 'sub'.
function parts(key) {
  let part = 'primary';
  return packets(dearmor(key)).map((p) => {
    if (p.tag === 13) part = 'uid';
    if (p.tag === 14) part = 'sub';
    return { ...p, part };
  });
}

test('an RSA signing subkey: binary and armored keys, the signer is the subkey', () => {
  for (const key of [file('key.rsa.pgp'), file('key.rsa.asc'), file('key.rsa.asc').toString('utf8')]) {
    const r = verify({ signature: file('data.rsa.asc'), key, fingerprint: FPR.rsa });
    assert.notEqual(r.signer, FPR.rsa.toLowerCase(), 'the primary key only certifies');
    assert.match(r.signer, /^[0-9a-f]{40}$/);
    assert.ok(Math.abs(r.created - Date.now() / 1000) < 10 * 365 * 86400);
  }
  // The pinned fingerprint may be written with spaces and in lower case, as on the Tor Project's page.
  const spaced = FPR.rsa.toLowerCase().replace(/(.{4})/g, '$1 ');
  assert.ok(verify({ signature: file('data.rsa.asc'), key: file('key.rsa.pgp'), fingerprint: spaced }));
});

test('an Ed25519 signing subkey', () => {
  const r = verify({ signature: file('data.ed.asc'), key: file('key.ed.pgp'), fingerprint: FPR.ed });
  assert.match(r.signer, /^[0-9a-f]{40}$/);
});

test('changed data or a changed signature does not verify', () => {
  const changed = Buffer.from(data);
  changed[0] ^= 1;
  rejects(() => verifyDetached({ data: changed, signature: file('data.rsa.asc'), key: file('key.rsa.pgp'), fingerprint: FPR.rsa }), /does not match/);
  rejects(() => verifyDetached({ data: Buffer.concat([data, Buffer.from('x')]), signature: file('data.ed.asc'), key: file('key.ed.pgp'), fingerprint: FPR.ed }), /does not match/);
  // The last byte of the signature value.
  const sig = dearmor(file('data.rsa.asc'));
  const bad = Buffer.from(sig);
  bad[bad.length - 1] ^= 1;
  rejects(() => verify({ signature: bad, key: file('key.rsa.pgp'), fingerprint: FPR.rsa }), /does not match/);
});

test('only the pinned key counts', () => {
  // Another key's fingerprint, though the key data and the signature belong together.
  rejects(() => verify({ signature: file('data.rsa.asc'), key: file('key.rsa.pgp'), fingerprint: FPR.ed }), /not in the key data/);
  // The pinned key, but a signature by someone else.
  rejects(() => verify({ signature: file('data.ed.asc'), key: file('key.rsa.pgp'), fingerprint: FPR.rsa }), /does not match/);
  // Both keys in one keyring: the signature must still be by the pinned one.
  const ring = Buffer.concat([file('key.ed.pgp'), file('key.rsa.pgp')]);
  assert.ok(verify({ signature: file('data.rsa.asc'), key: ring, fingerprint: FPR.rsa }));
  rejects(() => verify({ signature: file('data.ed.asc'), key: ring, fingerprint: FPR.rsa }), /does not match/);
});

test('a revoked signing subkey and an expired key are refused', () => {
  rejects(() => verify({ signature: file('data.revoked.asc'), key: file('key.revoked.pgp'), fingerprint: FPR.revoked }), /does not match/);
  rejects(() => verify({ signature: file('data.expired.asc'), key: file('key.expired.pgp'), fingerprint: FPR.expired }), /expired/);
  // The same key and signature were fine while the key was valid (1 January 2020).
  const then = Date.UTC(2020, 0, 1, 0, 5) / 1000;
  assert.ok(verify({ signature: file('data.expired.asc'), key: file('key.expired.pgp'), fingerprint: FPR.expired, now: then }));
  // A signature from before the key existed is not possible.
  rejects(() => verify({ signature: file('data.rsa.asc'), key: file('key.rsa.pgp'), fingerprint: FPR.rsa, now: then }), /no valid self-signature|does not match/);
});

test('SHA-1 signatures are refused', () => {
  rejects(() => verify({ signature: file('data.sha1.asc'), key: file('key.rsa.pgp'), fingerprint: FPR.rsa }), /does not match/);
});

test('a key needs its self-signature, and a subkey its binding to the primary key', () => {
  const key = parts(file('key.rsa.pgp'));
  const signature = file('data.rsa.asc');
  // Without the user ID's self-signature.
  const noSelf = key.filter((p) => !(p.part === 'uid' && p.tag === 2));
  rejects(() => verify({ signature, key: join(noSelf), fingerprint: FPR.rsa }), /no valid self-signature/);
  // Without the subkey's binding signature the subkey is not part of the key.
  const noBinding = key.filter((p) => !(p.part === 'sub' && p.tag === 2));
  rejects(() => verify({ signature, key: join(noBinding), fingerprint: FPR.rsa }), /does not match/);
  // Someone else's subkey (with its binding by its own primary key) attached to the pinned key.
  const other = parts(file('key.ed.pgp')).filter((p) => p.part === 'sub');
  const grafted = [...key.filter((p) => p.part !== 'sub'), ...other];
  rejects(() => verify({ signature: file('data.ed.asc'), key: join(grafted), fingerprint: FPR.rsa }), /does not match/);
  // Put back together unchanged, the key works: the helpers above change nothing else.
  assert.ok(verify({ signature, key: join(key), fingerprint: FPR.rsa }));
});

// The signature body without the unhashed subpackets of one type (GnuPG keeps the subkey's back-signature there, so
// the binding signature itself stays valid).
function withoutUnhashed(body, type) {
  const hashedEnd = 6 + body.readUInt16BE(4);
  const unhashedLength = body.readUInt16BE(hashedEnd);
  const area = body.subarray(hashedEnd + 2, hashedEnd + 2 + unhashedLength);
  const keep = [];
  let p = 0;
  while (p < area.length) {
    const start = p;
    const o1 = area[p++];
    let len;
    if (o1 < 192) len = o1;
    else if (o1 < 255) len = ((o1 - 192) << 8) + area[p++] + 192;
    else { len = area.readUInt32BE(p); p += 4; }
    if ((area[p] & 0x7f) !== type) keep.push(area.subarray(start, p + len));
    p += len;
  }
  const kept = Buffer.concat(keep);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(kept.length);
  return Buffer.concat([body.subarray(0, hashedEnd), length, kept, body.subarray(hashedEnd + 2 + unhashedLength)]);
}

test('a signing subkey must sign the primary key back', () => {
  const key = parts(file('key.rsa.pgp'));
  const binding = key.find((p) => p.part === 'sub' && p.tag === 2);
  const noBack = key.map((p) => (p === binding ? { ...p, body: withoutUnhashed(p.body, 32) } : p));
  assert.ok(noBack.find((p) => p.part === 'sub' && p.tag === 2).body.length < binding.body.length - 100);
  rejects(() => verify({ signature: file('data.rsa.asc'), key: join(noBack), fingerprint: FPR.rsa }), /does not match/);
  // Without the issuer subpacket instead, the binding still holds: only the back-signature matters.
  const noIssuer = key.map((p) => (p === binding ? { ...p, body: withoutUnhashed(p.body, 16) } : p));
  assert.ok(verify({ signature: file('data.rsa.asc'), key: join(noIssuer), fingerprint: FPR.rsa }));
});

test('armor: the checksum line and headers are skipped, damage is noticed', () => {
  const armored = file('key.rsa.asc').toString('latin1');
  assert.deepEqual(dearmor(armored), file('key.rsa.pgp'));
  assert.deepEqual(dearmor(file('key.rsa.pgp')), file('key.rsa.pgp'), 'binary data stays as it is');
  const withHeader = armored.replace('-----BEGIN PGP PUBLIC KEY BLOCK-----\n', '-----BEGIN PGP PUBLIC KEY BLOCK-----\nComment: test\n');
  assert.deepEqual(dearmor(withHeader), file('key.rsa.pgp'));
  assert.throws(() => dearmor(armored.replace(/-----END[^]*$/, '')), PgpError);
  const lines = armored.split('\n');
  lines[3] = `${lines[3].slice(0, 10)}!${lines[3].slice(11)}`;
  assert.throws(() => dearmor(lines.join('\n')), PgpError);
  rejects(() => verify({ signature: Buffer.from('not a signature'), key: file('key.rsa.pgp'), fingerprint: FPR.rsa }), /Not OpenPGP/);
  rejects(() => verify({ signature: packet(11, Buffer.from('literal')), key: file('key.rsa.pgp'), fingerprint: FPR.rsa }), /No signature/);
});

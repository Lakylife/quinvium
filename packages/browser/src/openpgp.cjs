// A small OpenPGP signature check (RFC 4880 / RFC 9580, version 4 keys and signatures), enough to verify that a file
// was signed by a key whose fingerprint is pinned in the code: the Tor Project's signing key for the Tor download.
// The key's own signatures are checked too: the self-certification of a user ID, the binding of each subkey to the
// primary key, the subkey's signature back on the primary key, revocations and expiry. RSA and Ed25519 keys; SHA-2
// and SHA-3 only, never SHA-1.
'use strict';

const crypto = require('node:crypto');

const HASHES = { 8: 'sha256', 9: 'sha384', 10: 'sha512', 11: 'sha224', 12: 'sha3-256', 14: 'sha3-512' };
const RSA = new Set([1, 3]);          // RSA (encrypt or sign) and RSA sign-only
const EDDSA_LEGACY = 22;
const ED25519 = 27;
const ED25519_OID = '2b06010401da470f01';
// Subpackets this code knows. An unknown subpacket marked critical makes a signature invalid (RFC 4880, 5.2.3.1).
const KNOWN_SUBPACKETS = new Set([2, 3, 4, 5, 7, 9, 11, 12, 16, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37, 39]);

class PgpError extends Error {}
const fail = (message) => { throw new PgpError(message); };

/** The bytes of an ASCII-armored block (the checksum line is ignored, as RFC 9580 allows), or the input itself. */
function dearmor(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const text = buf.toString('latin1');
  const begin = text.indexOf('-----BEGIN PGP ');
  if (begin < 0) return buf;
  const lines = text.slice(begin).split(/\r?\n/);
  const body = [];
  let i = 1;
  while (i < lines.length && lines[i].trim() !== '') i += 1;   // armor headers end with an empty line
  for (i += 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line.startsWith('-----END PGP ')) return Buffer.from(body.join(''), 'base64');
    if (line.startsWith('=') && line.length === 5) continue;     // CRC-24
    if (!/^[A-Za-z0-9+/=]*$/.test(line)) fail('Damaged armor');
    body.push(line);
  }
  return fail('Unterminated armor');
}

/** Splits OpenPGP data into packets: {tag, body}. Partial lengths are only used for data, never in keys or signatures. */
function packets(data) {
  const out = [];
  let p = 0;
  while (p < data.length) {
    const head = data[p++];
    if (!(head & 0x80)) fail('Not OpenPGP data');
    let tag;
    let len;
    if (head & 0x40) {
      tag = head & 0x3f;
      const o1 = data[p++];
      if (o1 < 192) len = o1;
      else if (o1 < 224) len = ((o1 - 192) << 8) + data[p++] + 192;
      else if (o1 === 255) { len = data.readUInt32BE(p); p += 4; }
      else fail('Partial length in a key or signature');
    } else {
      tag = (head >> 2) & 0x0f;
      const type = head & 3;
      if (type === 0) len = data[p++];
      else if (type === 1) { len = data.readUInt16BE(p); p += 2; }
      else if (type === 2) { len = data.readUInt32BE(p); p += 4; }
      else len = data.length - p;
    }
    if (len === undefined || Number.isNaN(len) || p + len > data.length) fail('Truncated OpenPGP data');
    out.push({ tag, body: data.subarray(p, p + len) });
    p += len;
  }
  return out;
}

function reader(buf) {
  let p = 0;
  const need = (n) => { if (p + n > buf.length) fail('Truncated packet'); };
  return {
    get pos() { return p; },
    u8() { need(1); return buf[p++]; },
    u16() { need(2); const v = buf.readUInt16BE(p); p += 2; return v; },
    u32() { need(4); const v = buf.readUInt32BE(p); p += 4; return v; },
    bytes(n) { need(n); const v = buf.subarray(p, p + n); p += n; return v; },
    mpi() {
      const bits = this.u16();
      return this.bytes(Math.ceil(bits / 8));
    },
    rest() { const v = buf.subarray(p); p = buf.length; return v; },
  };
}

const b64url = (b) => Buffer.from(b).toString('base64url');
const trimZeros = (b) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i += 1; return b.subarray(i); };
const padTo = (b, n) => (b.length >= n ? b : Buffer.concat([Buffer.alloc(n - b.length), b]));

function parseKey(body) {
  const r = reader(body);
  const version = r.u8();
  if (version !== 4) fail(`Key version ${version} is not supported`);
  const created = r.u32();
  const algo = r.u8();
  const key = { version, created, algo, body };
  if (RSA.has(algo)) {
    const n = trimZeros(r.mpi());
    const e = trimZeros(r.mpi());
    key.size = n.length;
    key.publicKey = crypto.createPublicKey({ key: { kty: 'RSA', n: b64url(n), e: b64url(e) }, format: 'jwk' });
  } else if (algo === EDDSA_LEGACY) {
    const oid = r.bytes(r.u8()).toString('hex');
    const q = r.mpi();
    if (oid !== ED25519_OID || q.length !== 33 || q[0] !== 0x40) fail('Unsupported EdDSA key');
    key.publicKey = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: b64url(q.subarray(1)) }, format: 'jwk' });
  } else if (algo === ED25519) {
    key.publicKey = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: b64url(r.bytes(32)) }, format: 'jwk' });
  } else {
    key.publicKey = null;   // another algorithm: such a key can sign nothing here
  }
  const head = Buffer.alloc(3);
  head[0] = 0x99;
  head.writeUInt16BE(body.length, 1);
  key.hashed = Buffer.concat([head, body]);   // how a key enters a signature's hash
  key.fingerprint = crypto.createHash('sha1').update(key.hashed).digest('hex');
  key.keyId = key.fingerprint.slice(-16);
  return key;
}

function subpackets(buf) {
  const out = [];
  let p = 0;
  while (p < buf.length) {
    const o1 = buf[p++];
    let len;
    if (o1 < 192) len = o1;
    else if (o1 < 255) len = ((o1 - 192) << 8) + buf[p++] + 192;
    else { len = buf.readUInt32BE(p); p += 4; }
    if (!len || p + len > buf.length) fail('Damaged signature subpacket');
    const type = buf[p] & 0x7f;
    out.push({ type, critical: !!(buf[p] & 0x80), data: buf.subarray(p + 1, p + len) });
    p += len;
  }
  return out;
}

function parseSignature(body) {
  const r = reader(body);
  const version = r.u8();
  if (version !== 4) fail(`Signature version ${version} is not supported`);
  const type = r.u8();
  const algo = r.u8();
  const hashAlgo = r.u8();
  const hashedLength = r.u16();
  const hashedArea = r.bytes(hashedLength);
  const hashedEnd = r.pos;
  const unhashedArea = r.bytes(r.u16());
  const left16 = r.bytes(2);
  let value;
  if (RSA.has(algo)) value = { s: trimZeros(r.mpi()) };
  else if (algo === EDDSA_LEGACY) value = { r: r.mpi(), s: r.mpi() };
  else if (algo === ED25519) value = { raw: r.bytes(64) };
  else value = null;
  const hashed = subpackets(hashedArea);
  const unhashed = subpackets(unhashedArea);
  const first = (list, t) => list.find((s) => s.type === t)?.data;
  const created = first(hashed, 2);
  const expires = first(hashed, 3);
  const keyExpires = first(hashed, 9);
  const flags = first(hashed, 27);
  const issuerFpr = first(hashed, 33) ?? first(unhashed, 33);
  const issuerId = first(hashed, 16) ?? first(unhashed, 16);
  // The embedded back signature of a signing subkey may sit in either area; it is verified on its own.
  const embedded = first(hashed, 32) ?? first(unhashed, 32);
  return {
    version,
    type,
    algo,
    hashAlgo,
    left16,
    value,
    hashedPart: body.subarray(0, hashedEnd),
    criticalUnknown: hashed.some((s) => s.critical && !KNOWN_SUBPACKETS.has(s.type)),
    created: created?.length === 4 ? created.readUInt32BE(0) : null,
    expiresAfter: expires?.length === 4 ? expires.readUInt32BE(0) : 0,
    keyExpiresAfter: keyExpires?.length === 4 ? keyExpires.readUInt32BE(0) : 0,
    flags: flags?.length ? flags[0] : null,
    issuer: issuerFpr && issuerFpr.length >= 21 ? issuerFpr.subarray(1).toString('hex') : issuerId ? issuerId.toString('hex') : null,
    embedded,
  };
}

/** Is `sig` a valid signature by `key` over `data` (the bytes the signature type covers), at time `now` (seconds)? */
function checks(sig, key, data, now) {
  if (!key.publicKey || sig.algo !== key.algo || sig.criticalUnknown || sig.created == null) return false;
  const hash = HASHES[sig.hashAlgo];
  if (!hash) return false;
  if (sig.created > now + 86400 || sig.created < key.created) return false;
  if (sig.expiresAfter && sig.created + sig.expiresAfter <= now) return false;
  const trailer = Buffer.alloc(6);
  trailer[0] = 4;
  trailer[1] = 0xff;
  trailer.writeUInt32BE(sig.hashedPart.length, 2);
  const input = Buffer.concat([data, sig.hashedPart, trailer]);
  const digest = crypto.createHash(hash).update(input).digest();
  if (!digest.subarray(0, 2).equals(sig.left16)) return false;
  try {
    if (RSA.has(sig.algo)) return crypto.verify(hash, input, key.publicKey, padTo(sig.value.s, key.size));
    if (sig.algo === EDDSA_LEGACY) return crypto.verify(null, digest, key.publicKey, Buffer.concat([padTo(trimZeros(sig.value.r), 32), padTo(trimZeros(sig.value.s), 32)]));
    if (sig.algo === ED25519) return crypto.verify(null, digest, key.publicKey, sig.value.raw);
  } catch {
    return false;
  }
  return false;
}

const newest = (list) => list.reduce((a, b) => (!a || b.created > a.created ? b : a), null);

/**
 * The keys in OpenPGP data that belong to the primary key with `fingerprint`, after checking its self-signatures:
 * the primary key and its valid subkeys, each with its flags and the time until which it is valid.
 */
function certifiedKeys(keyData, fingerprint, now) {
  const want = fingerprint.toLowerCase().replace(/[^0-9a-f]/g, '');
  const list = packets(dearmor(keyData));
  let primary = null;
  let uid = null;        // the current user ID packet
  let sub = null;        // the current subkey
  const certs = [];      // valid self-certifications of user IDs
  const revocations = [];
  const subkeys = [];
  for (const { tag, body } of list) {
    if (tag === 6) {
      if (primary) break;                       // the next key in a keyring
      const k = parseKey(body);
      if (k.fingerprint === want) primary = k;
      continue;
    }
    if (!primary) continue;
    if (tag === 13 || tag === 17) {
      const head = Buffer.alloc(5);
      head[0] = tag === 13 ? 0xb4 : 0xd1;
      head.writeUInt32BE(body.length, 1);
      uid = Buffer.concat([head, body]);
      sub = null;
    } else if (tag === 14) {
      sub = { key: parseKey(body), bindings: [], revoked: false };
      subkeys.push(sub);
      uid = null;
    } else if (tag === 2) {
      let sig;
      try { sig = parseSignature(body); } catch { continue; }   // a signature this code cannot read proves nothing
      if (sub) {
        const data = Buffer.concat([primary.hashed, sub.key.hashed]);
        if (sig.type === 0x18 && checks(sig, primary, data, now)) sub.bindings.push(sig);
        if (sig.type === 0x28 && checks(sig, primary, data, now)) sub.revoked = true;
      } else if (uid) {
        if (sig.type >= 0x10 && sig.type <= 0x13 && checks(sig, primary, Buffer.concat([primary.hashed, uid]), now)) certs.push(sig);
      } else if (sig.type === 0x20 && checks(sig, primary, primary.hashed, now)) {
        revocations.push(sig);
      } else if (sig.type === 0x1f && checks(sig, primary, primary.hashed, now)) {
        certs.push(sig);
      }
    }
  }
  if (!primary) fail('The pinned key is not in the key data');
  if (revocations.length) fail('The pinned key has been revoked');
  const self = newest(certs);
  if (!self) fail('The pinned key has no valid self-signature');
  const keys = [{ key: primary, flags: self.flags, until: self.keyExpiresAfter ? primary.created + self.keyExpiresAfter : Infinity }];
  if (keys[0].until <= now) fail('The pinned key has expired');
  for (const s of subkeys) {
    const binding = newest(s.bindings);
    if (!binding || s.revoked) continue;
    // A subkey that signs must sign the primary key back, or anyone could attach someone else's subkey.
    if (binding.flags != null && binding.flags & 0x02) {
      let back;
      try { back = binding.embedded ? parseSignature(binding.embedded) : null; } catch { back = null; }
      if (!back || back.type !== 0x19 || !checks(back, s.key, Buffer.concat([primary.hashed, s.key.hashed]), now)) continue;
    }
    keys.push({ key: s.key, flags: binding.flags, until: Math.min(keys[0].until, binding.keyExpiresAfter ? s.key.created + binding.keyExpiresAfter : Infinity) });
  }
  return keys;
}

/**
 * Checks a detached signature over `data` by the key with the pinned `fingerprint` or one of its signing subkeys.
 * @param {{data: Buffer, signature: Buffer|string, key: Buffer|string, fingerprint: string, now?: number}} options
 *   key is the OpenPGP key (binary, as from WKD, or armored); now is in seconds
 * @returns {{signer: string, created: number}} the fingerprint of the key that signed and when
 */
function verifyDetached({ data, signature, key, fingerprint, now = Math.floor(Date.now() / 1000) }) {
  const keys = certifiedKeys(key, fingerprint, now);
  const sigs = packets(dearmor(signature)).filter((p) => p.tag === 2);
  if (!sigs.length) fail('No signature found');
  for (const { body } of sigs) {
    let sig;
    try { sig = parseSignature(body); } catch { continue; }
    if (sig.type !== 0x00 && sig.type !== 0x01) continue;
    const signed = sig.type === 0x01 ? Buffer.from(data.toString('utf8').replace(/\r?\n/g, '\r\n')) : data;
    for (const k of keys) {
      if (k.flags == null || !(k.flags & 0x02)) continue;           // only keys allowed to sign data
      if (sig.issuer && !k.key.fingerprint.endsWith(sig.issuer) && k.key.fingerprint !== sig.issuer) continue;
      if (sig.created == null || sig.created >= k.until) continue;   // made after the key expired
      if (checks(sig, k.key, signed, now)) return { signer: k.key.fingerprint, created: sig.created };
    }
  }
  return fail('The signature does not match the pinned key');
}

module.exports = { verifyDetached, dearmor, packets, PgpError };

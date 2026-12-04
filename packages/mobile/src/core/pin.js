// The PIN locks the app on this phone; the recovery phrase is the real backup. Only a salted hash of the PIN is kept,
// in the phone's secure storage, and wrong attempts make the next try wait longer.
import { hexlify, pbkdf2, toUtf8Bytes } from 'ethers';

export const PIN_LENGTH = 6;
const ROUNDS = 20_000;

export function pinRecord(pin, randomBytes) {
  const salt = hexlify(randomBytes(16));
  return { v: 1, salt, rounds: ROUNDS, hash: pbkdf2(toUtf8Bytes(pin), salt, ROUNDS, 32, 'sha256') };
}

export function pinMatches(pin, record) {
  if (!record?.salt || !record?.hash) return false;
  const got = pbkdf2(toUtf8Bytes(String(pin)), record.salt, record.rounds ?? ROUNDS, 32, 'sha256');
  // compare without an early exit
  let diff = got.length ^ record.hash.length;
  for (let i = 0; i < Math.max(got.length, record.hash.length); i++) diff |= (got.charCodeAt(i) || 0) ^ (record.hash.charCodeAt(i) || 0);
  return diff === 0;
}

/** PINs that are among the first anyone tries. */
export function weakPin(pin) {
  const s = String(pin);
  if (!/^\d{6}$/.test(s)) return true;
  if (/^(\d)\1+$/.test(s)) return true;
  const digits = [...s].map(Number);
  const step = digits[1] - digits[0];
  if (Math.abs(step) === 1 && digits.every((d, i) => i === 0 || d - digits[i - 1] === step)) return true;
  return ['123123', '121212', '112233', '654321', '696969', '159753', '147258'].includes(s);
}

/** How long to wait after this many wrong PINs in a row. The first five are free. */
export function waitAfter(failures) {
  if (failures < 5) return 0;
  const steps = [30_000, 60_000, 300_000, 900_000, 3_600_000];
  return steps[Math.min(steps.length - 1, failures - 5)];
}

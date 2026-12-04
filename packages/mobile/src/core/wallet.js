// Recovery phrase and accounts. The same phrase gives the same accounts as the desktop app and the browser extension:
// a BIP-39 phrase of 24 words (32 bytes of entropy) and accounts m/44'/60'/0'/0/n.
import { HDNodeWallet, Mnemonic, Wallet, getAddress, isHexString, wordlists } from 'ethers';
import { HD_BASE } from './networks.js';

const english = wordlists.en;
let allWords = null;
const words = () => (allWords ??= Array.from({ length: 2048 }, (_, i) => english.getWord(i)));

/** A new 24-word phrase from 32 random bytes. `randomBytes` must be a cryptographically secure source. */
export function newPhrase(randomBytes) {
  const entropy = randomBytes(32);
  if (!(entropy instanceof Uint8Array) || entropy.length !== 32) throw new Error('No secure random numbers on this device');
  return Mnemonic.fromEntropy(entropy).phrase;
}

export const normalizePhrase = (text) => String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** What the typed phrase looks like: the words, which of them are not BIP-39 words, and whether the phrase is valid. */
export function checkPhrase(text) {
  const clean = normalizePhrase(text);
  const list = clean ? clean.split(' ') : [];
  const unknown = list.map((w, i) => (english.getWordIndex(w) < 0 ? i : -1)).filter((i) => i >= 0);
  const lengthOk = [12, 15, 18, 21, 24].includes(list.length);
  return { words: list, count: list.length, unknown, valid: lengthOk && !unknown.length && Mnemonic.isValidMnemonic(clean) };
}

/** Words that start with what the user typed so far. */
export function suggestWords(prefix, limit = 4) {
  const p = String(prefix ?? '').trim().toLowerCase();
  if (!p) return [];
  return words().filter((w) => w.startsWith(p)).slice(0, limit);
}

export const isWord = (w) => english.getWordIndex(String(w ?? '').toLowerCase()) >= 0;

/**
 * The extended key of m/44'/60'/0'/0. Turning the phrase into a seed is slow on a phone (PBKDF2, 2048 rounds),
 * so it is done once and accounts are derived from this key afterwards.
 */
export function rootFromPhrase(phrase) {
  const clean = normalizePhrase(phrase);
  if (!Mnemonic.isValidMnemonic(clean)) throw new Error('Invalid recovery phrase');
  return HDNodeWallet.fromPhrase(clean, undefined, HD_BASE).extendedKey;
}

/** Account n (from 0) of the phrase: m/44'/60'/0'/0/n. */
export function accountAt(root, index) {
  const node = HDNodeWallet.fromExtendedKey(root);
  if (!('privateKey' in node)) throw new Error('The wallet key is incomplete');
  const child = node.deriveChild(index);
  return { address: child.address, privateKey: child.privateKey };
}

/** A private key typed or pasted by the user, with or without 0x. */
export function cleanKey(text) {
  const t = String(text ?? '').trim();
  const hex = t.startsWith('0x') || t.startsWith('0X') ? `0x${t.slice(2)}` : `0x${t}`;
  if (!isHexString(hex, 32)) throw new Error('Invalid private key');
  try {
    return new Wallet(hex).privateKey;
  } catch {
    throw new Error('Invalid private key');
  }
}

export const addressOfKey = (key) => new Wallet(key).address;

export const checksum = (address) => getAddress(address);

/** Three different word positions (from 0) for checking that the phrase was written down. */
export function quizPositions(randomBytes, count = 24, take = 3) {
  const picked = new Set();
  let guard = 0;
  while (picked.size < take && guard++ < 1000) {
    const [b0, b1] = randomBytes(2);
    const n = ((b0 << 8) | b1) % 65536;
    if (n >= 65536 - (65536 % count)) continue;
    picked.add(n % count);
  }
  return [...picked].sort((a, b) => a - b);
}

/** Wrong answers for a quiz question: other words of the phrase are the best decoys, because they look familiar. */
export function quizChoices(phraseWords, position, randomBytes, size = 3) {
  const answer = phraseWords[position];
  const pool = [...new Set(phraseWords.filter((w) => w !== answer))];
  const out = [answer];
  while (out.length < size && pool.length) {
    const [b] = randomBytes(1);
    out.push(pool.splice(b % pool.length, 1)[0]);
  }
  // shuffle
  for (let i = out.length - 1; i > 0; i--) {
    const [b] = randomBytes(1);
    const j = b % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

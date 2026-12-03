// Secure random numbers come from the phone's system generator. ethers asks for them in a few places too.
import * as Crypto from 'expo-crypto';
import { randomBytes as ethersRandom } from 'ethers';

export const secureRandom = (length) => Crypto.getRandomBytes(length);

if (typeof globalThis.crypto !== 'object' || globalThis.crypto === null) globalThis.crypto = {};
if (typeof globalThis.crypto.getRandomValues !== 'function') globalThis.crypto.getRandomValues = (array) => Crypto.getRandomValues(array);
try {
  ethersRandom.register((length) => Crypto.getRandomBytes(length));
} catch { /* already registered (fast refresh) */ }

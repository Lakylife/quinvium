// Secrets (the recovery phrase, keys and the PIN's hash) live in the phone's secure storage: the iOS Keychain or the
// Android Keystore, readable only while the phone is unlocked and never copied to a backup or another phone.
// The web build is only a preview for development: it keeps secrets in memory and forgets them on reload.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { store } from './store.js';

const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const web = Platform.OS === 'web';
const memory = new Map();

export const SECRET_KEYS = ['wallet.phrase', 'wallet.root', 'wallet.keys', 'wallet.pin', 'wallet.pinFails'];

export async function getSecret(key) {
  if (web) return memory.get(key) ?? null;
  return SecureStore.getItemAsync(key, OPTIONS);
}

export async function setSecret(key, value) {
  if (web) {
    memory.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, OPTIONS);
}

export async function deleteSecret(key) {
  if (web) {
    memory.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key, OPTIONS);
}

export async function getSecretJson(key, fallback = null) {
  const v = await getSecret(key);
  if (v == null) return fallback;
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
}

export const setSecretJson = (key, value) => setSecret(key, JSON.stringify(value));

/**
 * The secret of a P2P trade the phone bought into (see core/p2p-secret.js), one entry per trade. Secure storage cannot
 * list its entries, so their names are kept in the app's storage: a name holds only the public hash of the secret.
 */
const P2P_INDEX = 'p2p.secretKeys';
const p2pKey = (chainId, hash) => `p2p.secret.${chainId}.${String(hash).toLowerCase().replace(/^0x/, '')}`;

export const getP2PSecret = (chainId, hash) => getSecret(p2pKey(chainId, hash));

export async function setP2PSecret(chainId, hash, secret) {
  const key = p2pKey(chainId, hash);
  await setSecret(key, secret);
  const list = await store.get(P2P_INDEX, []);
  if (!list.includes(key)) await store.set(P2P_INDEX, [...list, key]);
}

export async function wipeSecrets() {
  const p2p = await store.get(P2P_INDEX, []).catch(() => []);
  await Promise.all([...SECRET_KEYS, ...(Array.isArray(p2p) ? p2p : [])].map((k) => deleteSecret(k).catch(() => {})));
  await store.remove(P2P_INDEX).catch(() => {});
}

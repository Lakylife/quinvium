// Secrets (the recovery phrase, keys and the PIN's hash) live in the phone's secure storage: the iOS Keychain or the
// Android Keystore, readable only while the phone is unlocked and never copied to a backup or another phone.
// The web build is only a preview for development: it keeps secrets in memory and forgets them on reload.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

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

export async function wipeSecrets() {
  await Promise.all(SECRET_KEYS.map((k) => deleteSecret(k).catch(() => {})));
}

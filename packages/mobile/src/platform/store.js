// Settings and public data (addresses, the list of sent transactions, remembered nodes). Nothing secret goes here.
import AsyncStorage from '@react-native-async-storage/async-storage';

// A journal read failure must never look like the absence of an earlier transaction.
async function getStrict(key, fallback) {
  const v = await AsyncStorage.getItem(key);
  return v == null ? fallback : JSON.parse(v);
}

export const store = {
  getStrict,
  async get(key, fallback) {
    try {
      return await getStrict(key, fallback);
    } catch {
      return fallback;
    }
  },
  async set(key, value) {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  },
  async remove(key) {
    await AsyncStorage.removeItem(key);
  },
  async removeMany(keys) {
    await AsyncStorage.multiRemove(keys);
  },
  async keys() {
    return AsyncStorage.getAllKeys();
  },
};

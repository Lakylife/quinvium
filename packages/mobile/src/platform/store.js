// Settings and public data (addresses, the list of sent transactions, remembered nodes). Nothing secret goes here.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const store = {
  async get(key, fallback) {
    try {
      const v = await AsyncStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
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

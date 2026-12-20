// Local key-value storage (AsyncStorage: localStorage on web, native storage on device).
// Everything goes through these two functions so a future Supabase sync can replace or
// extend them without touching the callers.
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Reads a JSON value. Returns null when the key is missing, unreadable or corrupted. */
export async function getJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

/** Writes a JSON value. Returns false (and warns) if the device refused the write. */
export async function setJSON(key: string, value: unknown): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`storage: could not save "${key}"`, error);
    return false;
  }
}

/** Deletes a key. Returns false (and warns) if the device refused. */
export async function removeKey(key: string): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch (error) {
    console.warn(`storage: could not remove "${key}"`, error);
    return false;
  }
}

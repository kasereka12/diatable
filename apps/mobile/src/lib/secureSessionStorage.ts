import AsyncStorage from '@react-native-async-storage/async-storage'
import * as aesjs from 'aes-js'
import { getRandomBytes } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import type { SupportedStorage } from '@supabase/supabase-js'

/**
 * Encrypted session storage, following the pattern recommended by the Supabase
 * Expo guide ("LargeSecureStore"):
 * - SecureStore (Keychain / Keystore) cannot hold values larger than 2 KB, and
 *   a Supabase session is larger than that;
 * - so the session is encrypted with AES-256-CTR, the ciphertext goes to
 *   AsyncStorage and only the 32-byte key goes to SecureStore.
 *
 * A fresh random key is generated on every write, so a key/counter pair is
 * never reused. The key comes from expo-crypto (native CSPRNG), which avoids
 * a global crypto.getRandomValues polyfill.
 *
 * Difference from the guide: aes-js's utf8.fromBytes corrupts 4-byte UTF-8
 * characters (emoji), so a session whose user metadata holds one would come
 * back unreadable. The value is percent-encoded first, so aes-js only ever
 * sees ASCII.
 */
async function encrypt(key: string, value: string): Promise<string> {
  const encryptionKey = getRandomBytes(32)
  const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1))
  const encryptedBytes = cipher.encrypt(aesjs.utils.utf8.toBytes(encodeURIComponent(value)))
  await SecureStore.setItemAsync(key, aesjs.utils.hex.fromBytes(encryptionKey))
  return aesjs.utils.hex.fromBytes(encryptedBytes)
}

async function decrypt(key: string, value: string): Promise<string | null> {
  const encryptionKeyHex = await SecureStore.getItemAsync(key)
  if (!encryptionKeyHex) return null
  const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(encryptionKeyHex), new aesjs.Counter(1))
  const decryptedBytes = cipher.decrypt(aesjs.utils.hex.toBytes(value))
  return decodeURIComponent(aesjs.utils.utf8.fromBytes(decryptedBytes))
}

/**
 * Values already read or written in this run, kept in memory.
 *
 * Why: supabase-js reads the session from storage on every getSession(),
 * and every database or function request calls it (to get the access token),
 * one at a time behind its lock. Without this, each request paid a Keystore
 * read plus an AES decryption: right after sign-in, a dozen requests in a
 * row made the user wait several seconds. Only this app process writes the
 * session, so the memory copy cannot go stale.
 */
const memory = new Map<string, string | null>()

export const secureSessionStorage: SupportedStorage = {
  async getItem(key) {
    if (memory.has(key)) return memory.get(key) ?? null
    const encrypted = await AsyncStorage.getItem(key)
    const value = encrypted ? await decrypt(key, encrypted) : null
    // A write that happened while this read was in flight wins.
    if (!memory.has(key)) memory.set(key, value)
    return memory.get(key) ?? null
  },
  async setItem(key, value) {
    memory.set(key, value)
    const encrypted = await encrypt(key, value)
    await AsyncStorage.setItem(key, encrypted)
  },
  async removeItem(key) {
    memory.set(key, null)
    await AsyncStorage.removeItem(key)
    await SecureStore.deleteItemAsync(key)
  },
}

import { useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { originByCode, type Origin } from '@diatable/core'

// "Le goût de chez moi": the customer's country of origin, on this device only.
// Stored value: a country code, or 'none' ("je découvre"). Missing = never asked.

const KEY = 'diatable.origin'
type Stored = string | null | undefined // undefined: still loading

let cache: Stored
const listeners = new Set<(v: Stored) => void>()
let loading: Promise<void> | null = null

function load() {
  loading ??= AsyncStorage.getItem(KEY)
    .then(v => { cache = v })
    .catch(() => { cache = null })
    .finally(() => listeners.forEach(l => l(cache)))
  return loading
}

export async function setOrigin(code: string | 'none') {
  cache = code
  listeners.forEach(l => l(cache))
  await AsyncStorage.setItem(KEY, code).catch(() => {})
}

/**
 * { origin, asked, ready }: origin is null for "je découvre" or not asked yet;
 * asked tells whether the question was already answered.
 */
export function useOrigin(): { origin: Origin | null; asked: boolean; ready: boolean } {
  const [value, setValue] = useState<Stored>(cache)
  useEffect(() => {
    listeners.add(setValue)
    if (cache === undefined) void load()
    return () => { listeners.delete(setValue) }
  }, [])
  return { origin: originByCode(value ?? null), asked: value != null, ready: value !== undefined }
}

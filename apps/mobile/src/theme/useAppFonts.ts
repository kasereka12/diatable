import { useFonts } from 'expo-font'
import { fontAssets } from './typography'

/**
 * Loads the six DiaTable font files. Returns true once they are ready, or
 * once loading failed (the app then falls back to the system font rather
 * than staying on the splash screen forever).
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(fontAssets)
  if (error && __DEV__) console.warn('[fonts] failed to load, using system font', error)
  return loaded || error != null
}

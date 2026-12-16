import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, useColorScheme } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { darkColors, lightColors, type Palette } from './colors'

/** What the user picked in Settings → Appearance. */
export type ThemePreference = 'system' | 'light' | 'dark'
export type Scheme = 'light' | 'dark'

const STORAGE_KEY = 'diatable.theme'

interface ThemeValue {
  preference: ThemePreference
  setPreference: (p: ThemePreference) => void
  /** The scheme actually shown (system resolved). */
  scheme: Scheme
  colors: Palette
  /** False until the saved preference has been read (avoids a light flash). */
  ready: boolean
}

const ThemeContext = createContext<ThemeValue | null>(null)

/**
 * Light (default) / dark / follow the system. The choice is a per-device convenience,
 * kept in AsyncStorage; the system scheme comes from useColorScheme (app.json
 * userInterfaceStyle "automatic").
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [preference, setPreferenceState] = useState<ThemePreference>('light')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => { if (saved === 'light' || saved === 'dark' || saved === 'system') setPreferenceState(saved) })
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])

  const value = useMemo<ThemeValue>(() => {
    const scheme: Scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference
    return {
      preference,
      setPreference: p => {
        setPreferenceState(p)
        AsyncStorage.setItem(STORAGE_KEY, p).catch(() => {})
      },
      scheme,
      colors: scheme === 'dark' ? darkColors : lightColors,
      ready,
    }
  }, [preference, system, ready])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/**
 * Forces a palette for one part of the app (the driver space is always dark,
 * like the Uber Driver app; validated 2026-12-16). The user's preference is
 * kept for the rest of the app.
 */
export function SchemeOverride({ scheme, colors, children }: { scheme: Scheme; colors: Palette; children: ReactNode }) {
  const parent = useTheme()
  const value = useMemo<ThemeValue>(() => ({ ...parent, scheme, colors }), [parent, scheme, colors])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}

/** The active palette. */
export function useColors(): Palette {
  return useTheme().colors
}

/**
 * Theme-aware StyleSheet: define styles from the palette once, get them back
 * for the active scheme (one StyleSheet per palette, cached).
 *
 *   const useStyles = makeStyles(c => ({ box: { backgroundColor: c.surface } }))
 *   function Box() { const styles = useStyles() … }
 */
type Styles = Parameters<typeof StyleSheet.create>[0]

export function makeStyles<S extends Styles>(
  // "& Styles" gives the literals the same contextual typing StyleSheet.create does.
  factory: (c: Palette) => S & Styles,
) {
  const cache = new Map<Palette, Readonly<S>>()
  return function useStyles(): Readonly<S> {
    const c = useColors()
    const cached = cache.get(c)
    if (cached) return cached
    const styles = StyleSheet.create(factory(c))
    cache.set(c, styles)
    return styles
  }
}

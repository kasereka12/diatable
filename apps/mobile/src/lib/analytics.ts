import { useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { useSegments } from 'expo-router'

/**
 * Google Analytics for the app, through Firebase Analytics, in the same GA4
 * property as the website: the admin's Audience tab shows both (and splits
 * them by platform). Same event names as the web (add_to_cart,
 * begin_checkout, purchase, sign_up, login) plus screen views.
 *
 * No personal data: no name, e-mail, phone or user id is sent, and the
 * advertising id is off (firebase.json). People can turn it off in
 * Paramètres; the choice is kept on the device.
 *
 * Android builds with google-services.json only (app.config.js sets
 * extra.firebaseAnalytics); elsewhere, Expo Go included, every call is a no-op.
 */
const NATIVE = Constants.expoConfig?.extra?.firebaseAnalytics === true
const STORAGE_KEY = 'diatable.analytics'

type Rnfb = typeof import('@react-native-firebase/analytics')
let rnfb: Rnfb | null | undefined

function lib(): Rnfb | null {
  if (!NATIVE) return null
  if (rnfb === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      rnfb = require('@react-native-firebase/analytics') as Rnfb
    } catch {
      rnfb = null
    }
  }
  return rnfb
}

let enabled = true
const listeners = new Set<(on: boolean) => void>()

/** Reads the saved choice once at start. */
void AsyncStorage.getItem(STORAGE_KEY).then(v => {
  if (v === 'off') applyEnabled(false)
}).catch(() => {})

function applyEnabled(on: boolean) {
  enabled = on
  const a = lib()
  if (a) void a.setAnalyticsCollectionEnabled(a.getAnalytics(), on).catch(() => {})
  listeners.forEach(l => l(on))
}

export const analyticsAvailable = () => NATIVE

/** Turns the statistics on or off (Paramètres). */
export function setAnalyticsEnabled(on: boolean) {
  applyEnabled(on)
  void AsyncStorage.setItem(STORAGE_KEY, on ? 'on' : 'off').catch(() => {})
}

export function useAnalyticsEnabled(): boolean {
  const [on, setOn] = useState(enabled)
  useEffect(() => {
    listeners.add(setOn)
    return () => { listeners.delete(setOn) }
  }, [])
  return on
}

/** A key step, same names and parameters as the web's track(). */
export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  const a = lib()
  if (!a || !enabled) return
  try {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined))
    a.logEvent(a.getAnalytics(), event, clean)
  } catch {
    // Never let statistics break the app.
  }
}

/**
 * Screen views from the router. The name is the route pattern
 * ("restaurant/[id]"), not the URL, so ids never reach Analytics and the
 * same screen is counted as one.
 */
export function useScreenTracking() {
  const segments = useSegments()
  const name = segments.filter(s => !s.startsWith('(')).join('/') || 'accueil'
  useEffect(() => {
    const a = lib()
    if (!a || !enabled) return
    void a.logScreenView(a.getAnalytics(), { screen_name: name, screen_class: name }).catch(() => {})
  }, [name])
}

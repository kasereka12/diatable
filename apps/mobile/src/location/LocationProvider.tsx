import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState, Linking } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Location from 'expo-location'
import { serviceAreaAt, type ServiceArea } from '@diatable/core'

/**
 * - unknown: not checked yet
 * - undetermined: never asked (show our explanation card first)
 * - granted / denied: the user answered; denied + !canAskAgain → only the
 *   phone's settings can change it
 */
export type LocationStatus = 'unknown' | 'undetermined' | 'granted' | 'denied'

interface LocationValue {
  status: LocationStatus
  canAskAgain: boolean
  coords: { lat: number; lng: number } | null
  /** Neighbourhood / district from reverse geocoding, when available. */
  place: string | null
  /** Served area at the user's position: an area, null (outside), undefined (unknown). */
  area: ServiceArea | null | undefined
  /** The user tapped "Later" on the explanation card. */
  dismissed: boolean
  /** Shows the system prompt (or opens the phone's settings when it can't be shown again). */
  request: () => Promise<void>
  dismiss: () => void
}

const DISMISS_KEY = 'diatable.location.dismissed'
const LocationContext = createContext<LocationValue | null>(null)

/**
 * Foreground location only ("while using the app"). Never prompts on its
 * own: the Home card explains why first, then calls request(). Position is
 * used to tell whether we deliver there (Casablanca for now) and to show
 * the neighbourhood; it is not stored or sent anywhere.
 */
export function LocationProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LocationStatus>('unknown')
  const [canAskAgain, setCanAskAgain] = useState(true)
  const [coords, setCoords] = useState<LocationValue['coords']>(null)
  const [place, setPlace] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const locate = useCallback(async () => {
    try {
      const last = await Location.getLastKnownPositionAsync()
      const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      setCoords(next)
      const [geo] = await Location.reverseGeocodeAsync({ latitude: next.lat, longitude: next.lng })
      setPlace(geo?.district || geo?.subregion || geo?.city || null)
    } catch {
      // No fix (airplane mode, GPS off): keep the city-level default.
    }
  }, [])

  const applyPermission = useCallback((p: Location.LocationPermissionResponse) => {
    setCanAskAgain(p.canAskAgain)
    const next: LocationStatus = p.granted ? 'granted' : p.status === 'undetermined' ? 'undetermined' : 'denied'
    setStatus(next)
    if (next === 'granted') void locate()
  }, [locate])

  useEffect(() => {
    const check = () => { Location.getForegroundPermissionsAsync().then(applyPermission).catch(() => {}) }
    check()
    AsyncStorage.getItem(DISMISS_KEY).then(v => setDismissed(v === '1')).catch(() => {})
    // Coming back from the phone's settings may have changed the permission.
    const sub = AppState.addEventListener('change', s => { if (s === 'active') check() })
    return () => sub.remove()
  }, [applyPermission])

  const value = useMemo<LocationValue>(() => ({
    status,
    canAskAgain,
    coords,
    place,
    area: coords ? serviceAreaAt(coords.lat, coords.lng) : undefined,
    dismissed,
    request: async () => {
      if (status === 'denied' && !canAskAgain) {
        await Linking.openSettings()
        return
      }
      const p = await Location.requestForegroundPermissionsAsync()
      setCanAskAgain(p.canAskAgain)
      setStatus(p.granted ? 'granted' : 'denied')
      if (p.granted) void locate()
    },
    dismiss: () => {
      setDismissed(true)
      AsyncStorage.setItem(DISMISS_KEY, '1').catch(() => {})
    },
  }), [status, canAskAgain, coords, place, dismissed, locate])

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
}

export function useUserLocation(): LocationValue {
  const value = useContext(LocationContext)
  if (!value) throw new Error('useUserLocation must be used inside <LocationProvider>')
  return value
}

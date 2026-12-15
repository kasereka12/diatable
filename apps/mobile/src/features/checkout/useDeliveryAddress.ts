import { useEffect, useState } from 'react'
import * as Location from 'expo-location'
import { DEFAULT_CITY, serviceAreaAt } from '@diatable/core'
import { useUserLocation } from '@/location/LocationProvider'

export interface LocatedAddress {
  text: string
  coords: { lat: number; lng: number } | null
  /** Neighbourhood, sent as delivery_zone. */
  zone: string | null
  /**
   * The point was placed on the map by the customer: editing the text then
   * keeps it (they add the flat, the floor…) instead of geocoding again.
   */
  pinned?: boolean
}

export function formatAddress(geo: Location.LocationGeocodedAddress | undefined): { text: string; zone: string | null } {
  if (!geo) return { text: '', zone: null }
  const street = [geo.streetNumber, geo.street].filter(Boolean).join(' ')
  const zone = geo.district || geo.subregion || null
  return { text: [street || geo.name, zone].filter(Boolean).join(', '), zone }
}

/** Current position as an address (reverse geocoded); null when unavailable. */
async function readPosition(): Promise<LocatedAddress | null> {
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude }
    const [geo] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng })
    return { ...formatAddress(geo), coords }
  } catch {
    return null
  }
}

/** Coordinates for a typed address, searched in the served city. */
async function geocode(text: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const [hit] = await Location.geocodeAsync(`${text}, ${DEFAULT_CITY}, Maroc`)
    return hit ? { lat: hit.latitude, lng: hit.longitude } : null
  } catch {
    return null
  }
}

const GEOCODE_AFTER_MS = 900

/**
 * Delivery address for the checkout, located as early as possible so the
 * delivery fee shows before ordering:
 * - prefilled from the device position when location is already allowed;
 * - "Use my location" asks for it otherwise;
 * - a typed address is geocoded shortly after typing stops.
 * Typing clears the coordinates so they always match the text.
 */
export function useDeliveryAddress() {
  const location = useUserLocation()
  const [address, setAddress] = useState<LocatedAddress>({ text: '', coords: null, zone: null })
  const [locating, setLocating] = useState(false)
  const [searching, setSearching] = useState(false)

  // Prefill from the position when location is already allowed (never prompts here).
  const granted = location.status === 'granted'
  useEffect(() => {
    if (!granted) return
    let cancelled = false
    readPosition().then(found => {
      if (!cancelled && found) setAddress(prev => (prev.text ? prev : found))
    })
    return () => { cancelled = true }
  }, [granted])

  // Geocode a typed address once typing pauses.
  const pendingText = address.coords ? '' : address.text.trim()
  useEffect(() => {
    if (pendingText.length < 6) return
    let cancelled = false
    const id = setTimeout(() => {
      setSearching(true)
      geocode(pendingText)
        .then(coords => {
          if (!cancelled && coords) setAddress(prev => (prev.text.trim() === pendingText && !prev.coords ? { ...prev, coords } : prev))
        })
        .finally(() => { if (!cancelled) setSearching(false) })
    }, GEOCODE_AFTER_MS)
    return () => { cancelled = true; clearTimeout(id) }
  }, [pendingText])

  /** Fills the address from the current position (asks for permission if needed). */
  async function locateMe(): Promise<boolean> {
    if (location.status !== 'granted') {
      await location.request()
      const p = await Location.getForegroundPermissionsAsync()
      if (!p.granted) return false
    }
    setLocating(true)
    const found = await readPosition()
    setLocating(false)
    if (found) setAddress(found)
    return !!found
  }

  /** Coordinates for the current text: the known ones, or geocoded in the served city. */
  async function resolve(): Promise<LocatedAddress> {
    if (address.coords || !address.text.trim()) return address
    const coords = await geocode(address.text)
    if (!coords) return address
    const resolved = { ...address, coords }
    setAddress(resolved)
    return resolved
  }

  return {
    address,
    locating,
    /** A typed address is being located. */
    searching,
    // Emptying the field drops the pin: a new address will be typed.
    setText: (text: string) => setAddress(prev => (prev.pinned && text.trim() ? { ...prev, text } : { text, coords: null, zone: null })),
    /** The exact point chosen on the map (MapPicker). */
    pin: (point: LocatedAddress) => setAddress({ ...point, pinned: true }),
    /** Uses a saved address as is (already located). */
    choose: (saved: LocatedAddress) => setAddress({ ...saved, pinned: !!saved.coords }),
    locateMe,
    resolve,
    /** null while unknown (no coordinates yet). */
    inArea: address.coords ? serviceAreaAt(address.coords.lat, address.coords.lng) !== null : null,
  }
}

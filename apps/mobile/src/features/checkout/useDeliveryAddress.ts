import { useState } from 'react'
import * as Location from 'expo-location'
import { DEFAULT_CITY, serviceAreaAt } from '@diatable/core'
import { useUserLocation } from '@/location/LocationProvider'

export interface LocatedAddress {
  text: string
  coords: { lat: number; lng: number } | null
  /** Neighbourhood, sent as delivery_zone. */
  zone: string | null
}

function formatAddress(geo: Location.LocationGeocodedAddress | undefined): { text: string; zone: string | null } {
  if (!geo) return { text: '', zone: null }
  const street = [geo.streetNumber, geo.street].filter(Boolean).join(' ')
  const zone = geo.district || geo.subregion || null
  return { text: [street || geo.name, zone].filter(Boolean).join(', '), zone }
}

/**
 * Delivery address for the checkout: from the device position (reverse
 * geocoded, editable), or typed by hand and geocoded when the order is
 * placed. Typing clears the coordinates so they always match the text.
 */
export function useDeliveryAddress() {
  const location = useUserLocation()
  const [address, setAddress] = useState<LocatedAddress>({ text: '', coords: null, zone: null })
  const [locating, setLocating] = useState(false)

  /** Fills the address from the current position (asks for permission if needed). */
  async function locateMe(): Promise<boolean> {
    if (location.status !== 'granted') {
      await location.request()
      const p = await Location.getForegroundPermissionsAsync()
      if (!p.granted) return false
    }
    setLocating(true)
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      const [geo] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng })
      const { text, zone } = formatAddress(geo)
      setAddress({ text, coords, zone })
      return true
    } catch {
      return false
    } finally {
      setLocating(false)
    }
  }

  /** Coordinates for the current text: the known ones, or geocoded in the served city. */
  async function resolve(): Promise<LocatedAddress> {
    if (address.coords || !address.text.trim()) return address
    try {
      const [hit] = await Location.geocodeAsync(`${address.text}, ${DEFAULT_CITY}, Maroc`)
      if (!hit) return address
      const resolved = { ...address, coords: { lat: hit.latitude, lng: hit.longitude } }
      setAddress(resolved)
      return resolved
    } catch {
      return address
    }
  }

  return {
    address,
    locating,
    setText: (text: string) => setAddress({ text, coords: null, zone: null }),
    locateMe,
    resolve,
    /** null while unknown (no coordinates yet). */
    inArea: address.coords ? serviceAreaAt(address.coords.lat, address.coords.lng) !== null : null,
  }
}

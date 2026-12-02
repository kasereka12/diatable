import { haversineKm } from '../utils/geo'

/**
 * Where DiaTable delivers. Casablanca only for now: add a city here (and
 * restaurants with that `location`) to open it in every app.
 */
export interface ServiceArea {
  /** Matches restaurants.location. */
  city: string
  center: { lat: number; lng: number }
  /** Delivery radius around the centre. 18 km covers the city up to Bouskoura (≈15 km) but not Mohammedia (≈23 km) or Dar Bouazza (≈21 km). */
  radiusKm: number
}

export const SERVICE_AREAS: readonly ServiceArea[] = [
  { city: 'Casablanca', center: { lat: 33.5731, lng: -7.5898 }, radiusKm: 18 },
]

/** The city the apps show by default. */
export const DEFAULT_CITY = SERVICE_AREAS[0].city

/** The served area containing this point, or null (we don't deliver there yet). */
export function serviceAreaAt(lat: number, lng: number): ServiceArea | null {
  return SERVICE_AREAS.find(a => haversineKm(lat, lng, a.center.lat, a.center.lng) <= a.radiusKm) ?? null
}

// Loads the Google Maps JavaScript API once, on demand (address search).
// Key: VITE_GOOGLE_MAPS_KEY, a browser key restricted by HTTP referrer
// (diatable.com, www, Vercel previews, localhost) with "Maps JavaScript API"
// and "Places API (New)" enabled. Without a key the address field stays a
// plain text field.

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window { google: any; __diatableMapsReady?: () => void }
}

const KEY: string | undefined = import.meta.env.VITE_GOOGLE_MAPS_KEY

let loading: Promise<any | null> | null = null

export const googleMapsConfigured = () => !!KEY

/** Resolves to window.google, or null when there is no key or loading failed. */
export function loadGoogleMaps(language = 'fr'): Promise<any | null> {
  if (!KEY) return Promise.resolve(null)
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google)
  if (loading) return loading

  loading = new Promise(resolve => {
    window.__diatableMapsReady = () => resolve(window.google)
    const s = document.createElement('script')
    const params = new URLSearchParams({
      key: KEY, v: 'weekly', loading: 'async', callback: '__diatableMapsReady',
      language, region: 'MA',
    })
    s.src = `https://maps.googleapis.com/maps/api/js?${params}`
    s.async = true
    s.onerror = () => { loading = null; resolve(null) }
    document.head.appendChild(s)
  })
  return loading
}

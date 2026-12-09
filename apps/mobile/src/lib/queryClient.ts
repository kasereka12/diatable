import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { QueryClient, focusManager, onlineManager, type Query } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'

const DAY = 24 * 60 * 60 * 1000

// Same defaults as the web (apps/web/src/lib/queryClient.ts).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Shown straight from the cache, refreshed in the background once older than 5 minutes.
      staleTime: 5 * 60 * 1000,
      // Kept 24 h so it can be saved on the phone and reused at the next launch.
      gcTime:    DAY,
      retry: 1,
    },
  },
})

// Online state from the device's network status. NetInfo reports
// isInternetReachable = null while it is still checking: only treat the
// device as offline once it is known to be.
onlineManager.setEventListener(setOnline =>
  NetInfo.addEventListener(state => {
    setOnline(state.isConnected !== false && state.isInternetReachable !== false)
  }),
)

/**
 * React Native has no window focus event: tell React Query the app is
 * "focused" when it comes back to the foreground, so stale queries refetch.
 * Mount once, in the root layout.
 */
export function useAppStateFocus(): void {
  useEffect(() => {
    if (Platform.OS === 'web') return
    const subscription = AppState.addEventListener('change', status => {
      focusManager.setFocused(status === 'active')
    })
    return () => subscription.remove()
  }, [])
}

/**
 * Only public data is saved on the phone (AsyncStorage): restaurant lists,
 * restaurant pages, menus, reviews, delivery prices, the sign-in photo.
 * Orders, profile, favourites, messages, driver and vendor data stay in
 * memory only.
 */
const PUBLIC_ROOTS = new Set(['restaurant-listings', 'delivery-pricing', 'showcase-photo'])
const PUBLIC_VENDEUR_PARTS = new Set(['detail', 'listing', 'plats', 'avis'])

function isPublicQuery(query: Query): boolean {
  if (query.state.status !== 'success') return false
  const [root, , part] = query.queryKey as unknown[]
  if (typeof root !== 'string') return false
  if (root === 'vendeur') return typeof part === 'string' && PUBLIC_VENDEUR_PARTS.has(part)
  return PUBLIC_ROOTS.has(root)
}

export const persistOptions = {
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'diatable-cache', throttleTime: 2000 }),
  maxAge: DAY,
  // Bump to throw away every saved cache after a data-shape change.
  buster: 'v1',
  dehydrateOptions: { shouldDehydrateQuery: isPublicQuery },
}

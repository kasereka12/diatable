import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { QueryClient, focusManager, onlineManager, type Mutation, type Query } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'

const DAY = 24 * 60 * 60 * 1000

// Same defaults as the web (apps/web/src/lib/queryClient.ts).
/**
 * Exponential backoff: a failed read is retried only when it may succeed
 * later (network cut, server error), up to 3 times, waiting 1 s, 2 s, 4 s
 * (at most 15 s). A refusal (rights, not found, bad request) is not retried.
 */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 3) return false
  const e = error as { status?: number; code?: string } | null
  if (typeof e?.status === 'number' && e.status >= 400 && e.status < 500) return false
  if (typeof e?.code === 'string' && /^(PGRST|42|23|22)/.test(e.code)) return false
  return true
}
const retryDelay = (attempt: number) => Math.min(1000 * 2 ** attempt, 15_000)

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Shown straight from the cache, refreshed in the background once older than 5 minutes.
      staleTime: 5 * 60 * 1000,
      // Kept 24 h so it can be saved on the phone and reused at the next launch.
      gcTime:    DAY,
      retry: shouldRetry,
      retryDelay,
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
 * Offline first: what was last seen is saved on the phone (AsyncStorage) and
 * shown at once at the next launch, then refreshed in the background.
 *
 * - Public data: restaurant lists, restaurant pages, menus, reviews,
 *   delivery prices, the sign-in photo.
 * - The signed-in user's own data (a phone is personal): profile and role,
 *   orders, favourites, notifications, conversations, the vendor's tables /
 *   orders / menu, the driver's runs / offers / cash, partner status.
 *   Removed from the phone at sign-out or when another account signs in
 *   (clearPrivateCache, called by the SessionProvider).
 * - Never saved: the delivery code, signed document links, identity photos,
 *   live positions and anything only meaningful right now (assignable
 *   drivers, promo preview, portions left).
 */
const PUBLIC_ROOTS = new Set(['restaurant-listings', 'delivery-pricing', 'showcase-photo', 'deposit-accounts', 'rendezvous'])
const PUBLIC_VENDEUR_PARTS = new Set(['detail', 'listing', 'plats', 'avis'])
const PRIVATE_ROOTS = new Set([
  'profile', 'orders', 'favorites', 'notifications', 'messaging',
  'vendor-restaurants', 'vendor-orders', 'vendor-menu', 'vendor-plan', 'dish-options',
  'driver', 'driver-cash', 'driver-rating', 'driver-review', 'partner',
])

function rootOf(query: Query): string | null {
  const root = (query.queryKey as unknown[])[0]
  return typeof root === 'string' ? root : null
}

export function isPublicQuery(query: Query): boolean {
  const root = rootOf(query)
  if (root === 'vendeur') {
    const part = (query.queryKey as unknown[])[2]
    return typeof part === 'string' && PUBLIC_VENDEUR_PARTS.has(part)
  }
  return root !== null && PUBLIC_ROOTS.has(root)
}

function isSavedQuery(query: Query): boolean {
  if (query.state.status !== 'success') return false
  const root = rootOf(query)
  return isPublicQuery(query) || (root !== null && PRIVATE_ROOTS.has(root))
}

/**
 * Drops everything tied to an account (memory and, through the persister,
 * the phone), keeping the public catalogue. Sign-out or account switch.
 */
export function clearPrivateCache(): void {
  void queryClient.cancelQueries({ predicate: q => !isPublicQuery(q) })
  queryClient.removeQueries({ predicate: q => !isPublicQuery(q) })
  // Actions waiting for the network belong to that account too.
  queryClient.getMutationCache().clear()
}

export const persistOptions = {
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'diatable-cache', throttleTime: 1000 }),
  maxAge: DAY,
  // Bump to throw away every saved cache after a data-shape change.
  buster: 'v2',
  dehydrateOptions: {
    shouldDehydrateQuery: isSavedQuery,
    // Actions made offline (lib/offlineActions) wait on the phone until sent.
    shouldDehydrateMutation: (m: Mutation) => m.state.isPaused,
  },
}

import { QueryClient, type Query } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'

const DAY = 24 * 60 * 60 * 1000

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
      // Kept 24 h so it can be saved and reused on the next visit.
      gcTime:    DAY,
      refetchOnWindowFocus: false,
      retry: shouldRetry,
      retryDelay,
    },
  },
})

/**
 * Only public data is saved in the browser (localStorage): restaurant lists,
 * restaurant pages, menus, reviews, delivery prices, home tables. Anything tied
 * to a person (orders, profile, favourites, messages, likes, own review) stays
 * in memory only, so it never sits on a shared computer.
 */
const PUBLIC_ROOTS = new Set(['restaurant-listings', 'vendeurs', 'home-featured-tables', 'delivery-pricing', 'delivery-time-slots', 'public'])
const PUBLIC_VENDEUR_PARTS = new Set(['detail', 'listing', 'plats', 'avis'])

export function isPublicQuery(query: Query): boolean {
  if (query.state.status !== 'success') return false
  const [root, , part] = query.queryKey as unknown[]
  if (typeof root !== 'string') return false
  if (root === 'vendeur') return typeof part === 'string' && PUBLIC_VENDEUR_PARTS.has(part)
  return PUBLIC_ROOTS.has(root)
}

/**
 * Drops everything tied to an account from memory (dashboards, orders,
 * profile…), keeping the public catalogue. Called at sign-out.
 */
export function clearPrivateCache(): void {
  queryClient.removeQueries({ predicate: q => !isPublicQuery(q) })
}

export const queryPersister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: 'diatable-cache',
  throttleTime: 2000,
})

export const persistOptions = {
  persister: queryPersister,
  maxAge: DAY,
  // Bump to throw away every saved cache after a data-shape change.
  buster: 'v1',
  dehydrateOptions: { shouldDehydrateQuery: isPublicQuery },
}

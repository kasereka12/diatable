import { useEffect, useRef } from 'react'
import { useQuery, type QueryKey } from '@tanstack/react-query'

/**
 * Stale-while-revalidate for pages that keep their data in local state
 * (dashboards): the page's whole load is one `fetcher` returning a
 * snapshot, kept by React Query in memory (never saved in the browser:
 * private data). Coming back to the page shows the last snapshot at once,
 * then a fresh one replaces it silently.
 *
 * `apply(snapshot, first)` copies the snapshot into the page's state; it is
 * called once per new snapshot. `first` is true for the first one this
 * mount: later ones must not overwrite what the user is typing (forms).
 *
 * Returns `loading`: true only while there is nothing to show yet.
 */
export function useCachedSnapshot<T>(
  key: QueryKey,
  fetcher: () => Promise<T>,
  apply: (snapshot: T, first: boolean) => void,
  enabled = true,
): { loading: boolean; refresh: () => Promise<unknown> } {
  const query = useQuery({
    queryKey: key,
    queryFn: fetcher,
    enabled,
    // Always revalidate when the page opens; keep the snapshot 30 min.
    staleTime: 0,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: 'always',
  })

  const applyRef = useRef(apply)
  applyRef.current = apply
  const applied = useRef<number>(0)
  const firstDone = useRef(false)

  useEffect(() => {
    if (!query.data || query.dataUpdatedAt === applied.current) return
    applied.current = query.dataUpdatedAt
    applyRef.current(query.data, !firstDone.current)
    firstDone.current = true
  }, [query.data, query.dataUpdatedAt])

  return {
    loading: enabled && query.data === undefined && !query.isError,
    refresh: () => query.refetch(),
  }
}

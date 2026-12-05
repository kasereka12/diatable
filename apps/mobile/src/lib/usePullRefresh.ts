import { useCallback, useState } from 'react'

/**
 * Pull-to-refresh state for a RefreshControl. The spinner shows only while
 * the user's own pull is refetching, never during background updates
 * (polling, realtime, focus refetch), which stay invisible.
 */
export function usePullRefresh(refetch: () => Promise<unknown> | unknown) {
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void Promise.resolve(refetch()).finally(() => setRefreshing(false))
  }, [refetch])
  return { refreshing, onRefresh }
}

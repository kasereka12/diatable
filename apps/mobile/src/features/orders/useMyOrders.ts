import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchMyOrders, isOrderActive, queryKeys } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'

const LIVE_REFRESH_MS = 15_000

/**
 * The signed-in customer's orders, split into ongoing and history.
 * While an order is ongoing the list refreshes every 15 s (and on focus /
 * pull-to-refresh), so its status moves without reopening the app.
 */
export function useMyOrders() {
  const { session } = useSession()
  const userId = session?.user.id

  const query = useQuery({
    queryKey: queryKeys.myOrders(userId),
    queryFn: () => fetchMyOrders(supabase, userId as string),
    enabled: !!userId,
    staleTime: 15_000,
    refetchInterval: q => (q.state.data?.some(o => isOrderActive(o.status)) ? LIVE_REFRESH_MS : false),
  })

  const { active, history } = useMemo(() => {
    const all = query.data ?? []
    return { active: all.filter(o => isOrderActive(o.status)), history: all.filter(o => !isOrderActive(o.status)) }
  }, [query.data])

  return { ...query, active, history }
}

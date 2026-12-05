import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cancelOrder, fetchOrder, isOrderActive, queryKeys, type OrderDetail } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'

/**
 * One of the customer's orders, kept live: a realtime channel on the row
 * moves the status as the table confirms, prepares and hands it over
 * (same channel the web's order tracking listens to).
 */
export function useOrder(orderId: string) {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id
  const key = queryKeys.order(orderId)

  const order = useQuery({
    queryKey: key,
    queryFn: () => fetchOrder(supabase, orderId),
    enabled: !!userId && !!orderId,
    // Safety net if the realtime channel drops: poll while the order moves.
    refetchInterval: q => (q.state.data && isOrderActive(q.state.data.status) ? 30_000 : false),
  })

  useEffect(() => {
    if (!userId || !orderId) return
    const channel = supabase
      .channel(`order-${orderId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` }, payload => {
        queryClient.setQueryData<OrderDetail | null>(queryKeys.order(orderId), old => (old ? { ...old, ...(payload.new as Partial<OrderDetail>) } : old))
        void queryClient.invalidateQueries({ queryKey: queryKeys.myOrders(userId) })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [orderId, queryClient, userId])

  const cancel = useMutation({
    mutationFn: () => cancelOrder(supabase, orderId),
    onSuccess: () => {
      queryClient.setQueryData<OrderDetail | null>(key, old => (old ? { ...old, status: 'cancelled' } : old))
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrders(userId) })
    },
    // The status may have moved on server-side: show the real one.
    onError: () => queryClient.invalidateQueries({ queryKey: key }),
  })

  return { order, cancel }
}

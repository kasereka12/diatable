import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { confirmDelivery, fetchDeliveryCode, fetchDriverCash, fetchDriverRatingSummary, queryKeys, summarizeCash } from '@diatable/core'
import { supabase } from '@/lib/supabase'

export type CashPeriod = 'today' | 'week' | 'month'

/** Start of today, of the last 7 days or of the last 30 days, as ISO. */
function since(period: CashPeriod): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  if (period === 'week') d.setDate(d.getDate() - 6)
  if (period === 'month') d.setDate(d.getDate() - 29)
  return d.toISOString()
}

/** Keys + fetchers, shared with the tab prefetch (driver layout). */
export const driverCashQuery = (driverId: string | undefined, period: CashPeriod) => ({
  queryKey: ['driver-cash', driverId, period],
  queryFn: () => fetchDriverCash(supabase, driverId as string, since(period)),
})
export const driverRatingQuery = (driverId: string | undefined) => ({
  queryKey: ['driver-rating', driverId],
  queryFn: () => fetchDriverRatingSummary(supabase, driverId as string),
})

/** Delivered runs of the period and their cash summary (collected, owed to restaurants, earned). */
export function useDriverCash(driverId: string | undefined, period: CashPeriod) {
  const query = useQuery({
    ...driverCashQuery(driverId, period),
    enabled: !!driverId,
  })
  return { ...query, summary: summarizeCash(query.data ?? []) }
}

/** The driver closes a run with the customer's code; refreshes runs and cash on success. */
export function useConfirmDelivery(driverId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, code }: { orderId: string; code: string }) => confirmDelivery(supabase, orderId, code),
    onSuccess: result => {
      if (result.result !== 'ok') return
      void queryClient.invalidateQueries({ queryKey: queryKeys.driverRuns(driverId) })
      void queryClient.invalidateQueries({ queryKey: ['driver-cash', driverId] })
    },
  })
}

/** The customer's hand-over code, once a driver has the order. */
export function useDeliveryCode(orderId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['delivery-code', orderId],
    queryFn: () => fetchDeliveryCode(supabase, orderId as string),
    enabled: !!orderId && enabled,
    staleTime: Infinity,
  })
}

import { useTranslation } from 'react-i18next'
import { createContext, useContext, useEffect, useRef } from 'react'
import { Vibration } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchMyRestaurants,
  fetchVendorMenu,
  fetchVendorOrders,
  setDishAvailable,
  setRestaurantOpen,
  setVendorOrderStatus,
  type VendorDish,
  type VendorOrder,
  type VendorRestaurant,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { alertIfNotReady } from '@/features/trust/notReady'
import { supabase } from '@/lib/supabase'

export const vendorKeys = {
  restaurants: (userId: string | undefined) => ['vendor-restaurants', userId] as const,
  orders: (restaurantId: string | undefined) => ['vendor-orders', restaurantId] as const,
  menu: (restaurantId: string | undefined) => ['vendor-menu', restaurantId] as const,
}

/** The signed-in vendor's tables. */
export function useMyRestaurants() {
  const { session } = useSession()
  const userId = session?.user.id
  return useQuery({
    queryKey: vendorKeys.restaurants(userId),
    queryFn: () => fetchMyRestaurants(supabase, userId as string),
    enabled: !!userId,
  })
}

/** The table shown in the vendor tabs (the first one; a vendor with several can switch). */
export const VendorContext = createContext<{ restaurant: VendorRestaurant; restaurants: VendorRestaurant[]; select: (id: string) => void } | null>(null)

export function useVendorTable() {
  const value = useContext(VendorContext)
  if (!value) throw new Error('useVendorTable must be used inside the vendor tabs')
  return value
}

/**
 * Orders of the table, kept live. A new order vibrates the phone while the
 * app is open (the push notification rings when it is closed).
 */
export function useVendorOrders(restaurantId: string | undefined) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: vendorKeys.orders(restaurantId),
    queryFn: () => fetchVendorOrders(supabase, restaurantId as string),
    enabled: !!restaurantId,
    refetchInterval: 30_000,
  })
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!restaurantId) return
    const channel = supabase
      .channel(`vendor-app-${restaurantId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: vendorKeys.orders(restaurantId) })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [restaurantId, queryClient])

  // Vibrate when a pending order appears that was not there before.
  useEffect(() => {
    const pending = (query.data?.active ?? []).filter(o => o.status === 'pending').map(o => o.id)
    if (seen.current && pending.some(id => !seen.current!.has(id))) Vibration.vibrate([0, 400, 200, 400])
    if (query.data) seen.current = new Set(pending)
  }, [query.data])

  return query
}

export function useVendorOrderStatus(restaurantId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ order, status }: { order: VendorOrder; status: VendorOrder['status'] }) => setVendorOrderStatus(supabase, order.id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vendorKeys.orders(restaurantId) }),
  })
}

export function useVendorMenu(restaurantId: string | undefined) {
  const queryClient = useQueryClient()
  const key = vendorKeys.menu(restaurantId)
  const menu = useQuery({ queryKey: key, queryFn: () => fetchVendorMenu(supabase, restaurantId as string), enabled: !!restaurantId })
  const toggle = useMutation({
    mutationFn: ({ dish, available }: { dish: VendorDish; available: boolean }) => setDishAvailable(supabase, dish.id, available),
    onMutate: ({ dish, available }) => queryClient.setQueryData<VendorDish[]>(key, old => old?.map(d => (d.id === dish.id ? { ...d, is_available: available } : d))),
    onError: () => queryClient.invalidateQueries({ queryKey: key }),
  })
  return { menu, toggle }
}

export function useRestaurantOpenSwitch() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { session } = useSession()
  const key = vendorKeys.restaurants(session?.user.id)
  return useMutation({
    mutationFn: ({ id, open }: { id: string; open: boolean }) => setRestaurantOpen(supabase, id, open),
    onMutate: ({ id, open }) => queryClient.setQueryData<VendorRestaurant[]>(key, old => old?.map(r => (r.id === id ? { ...r, is_open: open } : r))),
    onError: e => {
      alertIfNotReady(e, 'homecook', t)
      void queryClient.invalidateQueries({ queryKey: key })
    },
  })
}

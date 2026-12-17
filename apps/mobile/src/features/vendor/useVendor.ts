import { useTranslation } from 'react-i18next'
import { createContext, useContext, useEffect, useRef } from 'react'
import { Vibration } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  assignOrderDriver,
  autoAssignDriver,
  fetchAssignableDrivers,
  deleteVendorDish,
  DISH_IMAGE_BUCKET,
  dishImagePath,
  fetchMyRestaurants,
  fetchVendorPlan,
  fetchVendorMenu,
  fetchVendorOrders,
  saveOptionGroups,
  saveVendorDish,
  setDishImage,
  setVendorOrderStatus,
  vendorConfirmDelivery,
  type OptionGroupInput,
  type VendorDish,
  type VendorOrder,
  type VendorRestaurant,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { alertIfNotReady } from '@/features/trust/notReady'
import { OFFLINE_ACTIONS } from '@/lib/offlineActions'
import { toastActionFailed } from '@/lib/actionFailed'
import { callEdgeFunction, supabase } from '@/lib/supabase'

export const vendorKeys = {
  restaurants: (userId: string | undefined) => ['vendor-restaurants', userId] as const,
  orders: (restaurantId: string | undefined) => ['vendor-orders', restaurantId] as const,
  menu: (restaurantId: string | undefined) => ['vendor-menu', restaurantId] as const,
}

/** Keys + fetchers of the Carte tab, shared with the tab prefetch (vendor layout). */
export const vendorMenuQuery = (restaurantId: string | undefined) => ({
  queryKey: vendorKeys.menu(restaurantId),
  queryFn: () => fetchVendorMenu(supabase, restaurantId as string),
})
export const vendorPlanQuery = (userId: string | undefined) => ({
  queryKey: ['vendor-plan', userId],
  queryFn: () => fetchVendorPlan(supabase, userId as string),
  staleTime: 10 * 60_000,
})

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

/** The restaurant closes a delivery run with the customer's code. */
export function useVendorConfirmDelivery(restaurantId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, code }: { orderId: string; code: string }) => vendorConfirmDelivery(supabase, orderId, code),
    onSuccess: result => {
      if (result.result === 'ok') void queryClient.invalidateQueries({ queryKey: vendorKeys.orders(restaurantId) })
    },
  })
}

export function useVendorMenu(restaurantId: string | undefined) {
  const queryClient = useQueryClient()
  const key = vendorKeys.menu(restaurantId)
  const menu = useQuery({ ...vendorMenuQuery(restaurantId), enabled: !!restaurantId })
  // Works offline: shown at once, sent when the network returns (lib/offlineActions).
  const toggle = useMutation<void, Error, { dishId: string; available: boolean }>({
    mutationKey: OFFLINE_ACTIONS.dishAvailable,
    onMutate: ({ dishId, available }) => { queryClient.setQueryData<VendorDish[]>(key, old => old?.map(d => (d.id === dishId ? { ...d, is_available: available } : d))) },
    onError: () => { toastActionFailed(); void queryClient.invalidateQueries({ queryKey: key }) },
  })
  return { menu, toggle }
}

export function useRestaurantOpenSwitch() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { session } = useSession()
  const key = vendorKeys.restaurants(session?.user.id)
  // Works offline: shown at once, sent when the network returns (lib/offlineActions).
  return useMutation<void, Error, { id: string; open: boolean }>({
    mutationKey: OFFLINE_ACTIONS.tableOpen,
    onMutate: ({ id, open }) => { queryClient.setQueryData<VendorRestaurant[]>(key, old => old?.map(r => (r.id === id ? { ...r, is_open: open } : r))) },
    onError: e => {
      if (!alertIfNotReady(e, 'homecook', t)) toastActionFailed()
      void queryClient.invalidateQueries({ queryKey: key })
    },
  })
}

/** The vendor's plan: the free plan is limited to FREE_PLAN_DISH_LIMIT dishes. */
export function useVendorPlan() {
  const { session } = useSession()
  const userId = session?.user.id
  return useQuery({
    ...vendorPlanQuery(userId),
    enabled: !!userId,
  })
}

/** Uploads a dish photo to the public menu bucket and returns its URL. */
async function uploadDishPhoto(restaurantId: string, dishId: string, uri: string): Promise<string> {
  const body = await (await fetch(uri)).arrayBuffer()
  const path = dishImagePath(restaurantId, dishId)
  const { error } = await supabase.storage.from(DISH_IMAGE_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' })
  if (error) throw error
  const { data } = supabase.storage.from(DISH_IMAGE_BUCKET).getPublicUrl(path)
  // Same path on every change: a version makes caches load the new photo.
  return `${data.publicUrl}?v=${Date.now()}`
}

export class DishPhotoError extends Error {}
export class DishOptionsError extends Error {}

/**
 * Saves a dish, then its option groups (only when edited: undefined keeps
 * them), then its new photo if one was picked. A failed step after the dish
 * keeps the saved dish and throws DishOptionsError / DishPhotoError so the
 * screen can say so.
 */
export function useSaveDish(restaurantId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dishId, row, photoUri, optionGroups }: {
      dishId: string | null
      row: Record<string, unknown>
      photoUri: string | null
      optionGroups?: OptionGroupInput[]
    }) => {
      const id = await saveVendorDish(supabase, restaurantId, dishId, row)
      if (optionGroups) {
        try {
          await saveOptionGroups(supabase, id, optionGroups)
        } catch {
          throw new DishOptionsError(id)
        }
        void queryClient.invalidateQueries({ queryKey: ['dish-options', id] })
      }
      if (photoUri) {
        try {
          await setDishImage(supabase, id, await uploadDishPhoto(restaurantId, id, photoUri))
        } catch {
          throw new DishPhotoError(id)
        }
      }
      return id
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: vendorKeys.menu(restaurantId) }),
  })
}

export function useDeleteDish(restaurantId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dishId: string) => deleteVendorDish(supabase, dishId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: vendorKeys.menu(restaurantId) }),
  })
}

/** Drivers the table can call on (own + external), with distance and load; loaded when the sheet opens. */
export function useAssignableDrivers(restaurantId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['assignable-drivers', restaurantId],
    queryFn: () => fetchAssignableDrivers(supabase, restaurantId),
    enabled,
    staleTime: 15_000,
  })
}

const estimate = (orderId: string) => () => callEdgeFunction('estimate-delivery', { order_id: orderId })

/** Manual choice (driver) or removal (null) of the driver of an order. */
export function useAssignDriver(restaurantId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ orderId, driver }: { orderId: string; driver: { id: string; full_name: string } | null }) => {
      await assignOrderDriver(supabase, orderId, driver)
      // New driver: the delivery time is recomputed (best effort).
      if (driver) await estimate(orderId)().catch(() => undefined)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: vendorKeys.orders(restaurantId) })
      void queryClient.invalidateQueries({ queryKey: ['assignable-drivers', restaurantId] })
    },
  })
}

/** Automatic assignment: own nearest driver, else offers to the nearest external ones. */
export function useAutoAssign(restaurantId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, pool }: { orderId: string; pool?: 'own' | 'diatable' }) =>
      autoAssignDriver(supabase, orderId, restaurantId, estimate(orderId), 5, pool),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: vendorKeys.orders(restaurantId) })
      void queryClient.invalidateQueries({ queryKey: ['assignable-drivers', restaurantId] })
    },
  })
}

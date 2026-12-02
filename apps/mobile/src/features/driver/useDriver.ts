import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import * as Location from 'expo-location'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  acceptDriverOffer,
  declineDriverOffer,
  fetchDriverOffers,
  fetchDriverRuns,
  fetchMyDriver,
  markRunDelivered,
  queryKeys,
  setDriverAvailability,
  updateDriverLocation,
  updateDriverProfile,
  type DeliveryDriver,
  type DriverOffer,
  type DriverProfileInput,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { callEdgeFunction, supabase } from '@/lib/supabase'

/** The signed-in driver's row (null: no driver record yet → onboarding). */
export function useDriver() {
  const { session } = useSession()
  const userId = session?.user.id
  return useQuery({
    queryKey: queryKeys.driver(userId),
    queryFn: () => fetchMyDriver(supabase, userId as string, session?.user.email),
    enabled: !!userId,
  })
}

/**
 * Runs and offers for an active driver, kept live: new offers (delivery_offers)
 * and order changes (status, assignment) refresh through realtime, like the
 * web dashboard.
 */
export function useDriverWork(driver: DeliveryDriver | null | undefined) {
  const queryClient = useQueryClient()
  const driverId = driver?.is_active ? driver.id : undefined

  const runs = useQuery({
    queryKey: queryKeys.driverRuns(driverId),
    queryFn: () => fetchDriverRuns(supabase, driverId as string),
    enabled: !!driverId,
  })
  const offers = useQuery({
    queryKey: queryKeys.driverOffers(driverId),
    queryFn: () => fetchDriverOffers(supabase, driverId as string),
    enabled: !!driverId,
  })

  useEffect(() => {
    if (!driverId) return
    const channel = supabase
      .channel(`driver-${driverId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_offers', filter: `driver_id=eq.${driverId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.driverOffers(driverId) })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `driver_id=eq.${driverId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.driverRuns(driverId) })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [driverId, queryClient])

  return { runs, offers }
}

/** Accept / decline an offer, mark delivered, availability, profile edits. */
export function useDriverActions(driver: DeliveryDriver | null | undefined) {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const driverKey = queryKeys.driver(session?.user.id)
  const driverId = driver?.id

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.driverRuns(driverId) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.driverOffers(driverId) }),
    queryClient.invalidateQueries({ queryKey: driverKey }),
  ])

  const dropOffer = (offerId: string) =>
    queryClient.setQueryData<DriverOffer[]>(queryKeys.driverOffers(driverId), old => old?.filter(o => o.id !== offerId))

  const accept = useMutation({
    mutationFn: (offer: DriverOffer) =>
      acceptDriverOffer(supabase, offer, { id: driver!.id, full_name: driver!.full_name }, async orderId => {
        await callEdgeFunction('estimate-delivery', { order_id: orderId })
      }),
    onSuccess: (_r, offer) => { dropOffer(offer.id); void refresh() },
  })

  const decline = useMutation({
    mutationFn: (offer: DriverOffer) => declineDriverOffer(supabase, offer.id),
    onSuccess: (_r, offer) => dropOffer(offer.id),
  })

  const delivered = useMutation({
    mutationFn: (orderId: string) => markRunDelivered(supabase, orderId),
    onSuccess: refresh,
  })

  const availability = useMutation({
    mutationFn: (available: boolean) => setDriverAvailability(supabase, driverId as string, available),
    onMutate: available => queryClient.setQueryData<DeliveryDriver | null>(driverKey, old => (old ? { ...old, is_available: available } : old)),
    onError: () => queryClient.invalidateQueries({ queryKey: driverKey }),
  })

  const saveProfile = useMutation({
    mutationFn: (input: DriverProfileInput) => updateDriverProfile(supabase, driverId as string, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: driverKey }),
  })

  return { accept, decline, delivered, availability, saveProfile }
}

export type GpsStatus = 'idle' | 'requesting' | 'active' | 'denied'

/**
 * Shares the driver's position while the app is open (foreground), like the
 * web dashboard: every ~15 s or 30 m. Stops in the background.
 */
export function useDriverGps(driverId: string | undefined) {
  const [status, setStatus] = useState<GpsStatus>('idle')
  const [appActive, setAppActive] = useState(AppState.currentState === 'active')

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => setAppActive(s === 'active'))
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!driverId || !appActive) return
    let subscription: Location.LocationSubscription | null = null
    let cancelled = false
    ;(async () => {
      setStatus('requesting')
      const { granted } = await Location.requestForegroundPermissionsAsync()
      if (cancelled) return
      if (!granted) { setStatus('denied'); return }
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 30 },
        pos => {
          setStatus('active')
          updateDriverLocation(supabase, driverId, pos.coords.latitude, pos.coords.longitude).catch(() => { /* next fix retries */ })
        },
      )
      if (cancelled) subscription.remove()
    })().catch(() => { if (!cancelled) setStatus('denied') })
    return () => { cancelled = true; subscription?.remove() }
  }, [driverId, appActive])

  return status
}

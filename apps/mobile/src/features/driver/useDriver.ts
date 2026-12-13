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
  queryKeys,
  setDriverAvailability,
  updateDriverLocation,
  updateDriverProfile,
  type DeliveryDriver,
  type DriverOffer,
  type DriverProfileInput,
} from '@diatable/core'
import { useTranslation } from 'react-i18next'
import { toastActionFailed } from '@/lib/actionFailed'
import { useSession } from '@/auth/SessionProvider'
import { startBackgroundTracking, stopBackgroundTracking, type BackgroundResult } from './backgroundLocation'
import { alertIfNotReady } from '@/features/trust/notReady'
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

/** Accept / decline an offer, availability, profile edits (delivery: useConfirmDelivery). */
export function useDriverActions(driver: DeliveryDriver | null | undefined) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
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

  const availability = useMutation({
    mutationFn: (available: boolean) => setDriverAvailability(supabase, driverId as string, available),
    onMutate: available => queryClient.setQueryData<DeliveryDriver | null>(driverKey, old => (old ? { ...old, is_available: available } : old)),
    onError: e => {
      if (!alertIfNotReady(e, 'driver', t)) toastActionFailed()
      void queryClient.invalidateQueries({ queryKey: driverKey })
    },
  })

  const saveProfile = useMutation({
    mutationFn: (input: DriverProfileInput) => updateDriverProfile(supabase, driverId as string, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: driverKey }),
  })

  return { accept, decline, availability, saveProfile }
}

/**
 * idle/requesting: asking for permission · active: shared while the app is
 * open · background: shared even with the app closed (run in progress) ·
 * background_denied: run in progress but "Always" was refused, shared only
 * while the app is open · denied: location refused.
 */
export type GpsStatus = 'idle' | 'requesting' | 'active' | 'background' | 'background_denied' | 'denied'

/**
 * Shares the driver's position (every ~15 s or 30 m, like the web
 * dashboard). With a run in progress (`inRun`) it keeps going in the
 * background so the table and the customer can follow the delivery;
 * otherwise only while the app is open.
 */
export function useDriverGps(driverId: string | undefined, inRun = false) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<GpsStatus>('idle')
  // Result of the background start, for the driver and run it was started for.
  const [started, setStarted] = useState<{ for: string; result: BackgroundResult } | null>(null)
  const runKey = driverId && inRun ? driverId : null
  const background = runKey && started?.for === runKey ? started.result : null
  const [appActive, setAppActive] = useState(AppState.currentState === 'active')

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => setAppActive(s === 'active'))
    return () => sub.remove()
  }, [])

  // Background sharing: only during a run.
  useEffect(() => {
    if (!runKey) {
      void stopBackgroundTracking()
      return
    }
    let cancelled = false
    startBackgroundTracking(runKey, { title: t('mobile.driver.gps_notice_title'), body: t('mobile.driver.gps_notice_body') })
      .then(result => { if (!cancelled) setStarted({ for: runKey, result }) })
      .catch(() => { if (!cancelled) setStarted({ for: runKey, result: 'unavailable' }) })
    return () => { cancelled = true }
  }, [runKey, t])

  // Foreground sharing: whenever the app is open and the background task is not running.
  useEffect(() => {
    if (!driverId || !appActive) return
    // The background task already sends the position, or is still starting.
    if (background === 'background' || (inRun && background === null)) return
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
          setStatus(background === 'background_denied' ? 'background_denied' : 'active')
          updateDriverLocation(supabase, driverId, pos.coords.latitude, pos.coords.longitude).catch(() => { /* next fix retries */ })
        },
      )
      if (cancelled) subscription.remove()
    })().catch(() => { if (!cancelled) setStatus('denied') })
    return () => { cancelled = true; subscription?.remove() }
  }, [driverId, appActive, inRun, background])

  return background === 'background' ? 'background' : status
}

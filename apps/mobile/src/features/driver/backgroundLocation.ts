import * as Location from 'expo-location'
import * as SecureStore from 'expo-secure-store'
import * as TaskManager from 'expo-task-manager'
import { updateDriverLocation } from '@diatable/core'
import { supabase } from '@/lib/supabase'

// Driver position while a run is in progress, also when the app is in the
// background or closed: a location task (Android shows a permanent
// notification, iOS the blue location indicator). Only during a run; when
// the driver is simply available, the position is shared while the app is
// open (useDriverGps).
//
// The task can be started again by the system without any screen mounted,
// so it is defined at import time (this module is imported by the root
// layout) and the driver id is kept in SecureStore.

const TASK = 'diatable-driver-location'
const DRIVER_KEY = 'diatable.trackingDriverId'

/** Last position sent, to skip duplicates when the system delivers a batch. */
let lastSentAt = 0

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return
  const latest = data.locations[data.locations.length - 1]
  if (!latest || latest.timestamp <= lastSentAt) return
  const driverId = await SecureStore.getItemAsync(DRIVER_KEY)
  if (!driverId) return
  try {
    await updateDriverLocation(supabase, driverId, latest.coords.latitude, latest.coords.longitude)
    lastSentAt = latest.timestamp
  } catch {
    // Offline or session expired: the next position retries.
  }
})

export type BackgroundResult = 'background' | 'background_denied' | 'denied' | 'unavailable'

/**
 * Starts sharing the position in the background for this driver. Asks for
 * "Allow all the time" (iOS: "Always") on top of the in-use permission;
 * without it, returns 'background_denied' and the caller keeps the
 * foreground-only sharing.
 */
export async function startBackgroundTracking(driverId: string, notice: { title: string; body: string }): Promise<BackgroundResult> {
  if (!(await TaskManager.isAvailableAsync())) return 'unavailable'

  const fg = await Location.requestForegroundPermissionsAsync()
  if (!fg.granted) return 'denied'
  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null)
  if (!bg?.granted) return 'background_denied'

  await SecureStore.setItemAsync(DRIVER_KEY, driverId)
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) return 'background'
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 15_000,
    distanceInterval: 30,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: notice.title,
      notificationBody: notice.body,
      notificationColor: '#c8481a',
      killServiceOnDestroy: false,
    },
  })
  return 'background'
}

/** Stops the background sharing (run delivered, driver unavailable, sign out). */
export async function stopBackgroundTracking(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(DRIVER_KEY)
    if (await TaskManager.isAvailableAsync() && await Location.hasStartedLocationUpdatesAsync(TASK)) {
      await Location.stopLocationUpdatesAsync(TASK)
    }
  } catch {
    // Not started, or unavailable (Expo Go): nothing to stop.
  }
}

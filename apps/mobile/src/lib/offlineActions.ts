import { markAllNotificationsRead, markNotificationRead, setDishAvailable, setRestaurantOpen } from '@diatable/core'
import { toastActionFailed } from './actionFailed'
import { queryClient } from './queryClient'
import { supabase } from './supabase'

/**
 * Actions that work without network. Made offline, they are shown at once
 * (optimistic update in the screen's hook), kept on the phone with the
 * saved cache (paused mutations, lib/queryClient persistOptions) and sent
 * as soon as the network is back, even after the app was closed.
 *
 * Only simple, repeatable switches: the result is the same whenever they
 * arrive. Anything a customer is waiting on (accepting an order, a
 * payment, a delivery code) stays online-only so nobody is misled.
 *
 * The function of each action is registered here, by key, so that a
 * mutation restored after a restart knows what to run. Imported once by
 * the root layout, before the cache is restored.
 */
export const OFFLINE_ACTIONS = {
  dishAvailable: ['offline', 'dish-available'] as const,
  tableOpen: ['offline', 'table-open'] as const,
  notificationRead: ['offline', 'notification-read'] as const,
  notificationsAllRead: ['offline', 'notifications-all-read'] as const,
}

queryClient.setMutationDefaults(OFFLINE_ACTIONS.dishAvailable, {
  mutationFn: ({ dishId, available }: { dishId: string; available: boolean }) => setDishAvailable(supabase, dishId, available),
  // Sent after a restart (no screen to report to): the user is told by a toast.
  onError: toastActionFailed,
})

queryClient.setMutationDefaults(OFFLINE_ACTIONS.tableOpen, {
  mutationFn: ({ id, open }: { id: string; open: boolean }) => setRestaurantOpen(supabase, id, open),
  onError: toastActionFailed,
})

queryClient.setMutationDefaults(OFFLINE_ACTIONS.notificationRead, {
  mutationFn: (id: string) => markNotificationRead(supabase, id),
  onError: toastActionFailed,
})

queryClient.setMutationDefaults(OFFLINE_ACTIONS.notificationsAllRead, {
  mutationFn: (userId: string) => markAllNotificationsRead(supabase, userId),
  onError: toastActionFailed,
})

/** Sends what was done offline (after the cache is restored, and when the network returns). */
export function resumeOfflineActions(): void {
  const waiting = queryClient.getMutationCache().getAll().some(m => m.state.isPaused)
  if (!waiting) return
  // Then the screens reload what the server now holds.
  void queryClient.resumePausedMutations().then(() => queryClient.invalidateQueries())
}

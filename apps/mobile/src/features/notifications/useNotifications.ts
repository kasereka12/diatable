import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchNotifications, queryKeys, type Notification } from '@diatable/core'
import type { Href } from 'expo-router'
import { useSession } from '@/auth/SessionProvider'
import { OFFLINE_ACTIONS } from '@/lib/offlineActions'
import { toastActionFailed } from '@/lib/actionFailed'
import { supabase } from '@/lib/supabase'
import { showInAppNotice } from './InAppBanner'
import { hasPushToken } from './push'

/** The user's last notifications, newest first, with the unread count. */
export function useNotifications() {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id
  const key = queryKeys.notifications(userId)

  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchNotifications(supabase, userId as string),
    enabled: !!userId,
  })

  const setRead = (match: (n: Notification) => boolean) =>
    queryClient.setQueryData<Notification[]>(key, old => old?.map(n => (match(n) ? { ...n, is_read: true } : n)))

  // Both work offline: shown at once, sent when the network returns (lib/offlineActions).
  const markRead = useMutation<void, Error, string>({
    mutationKey: OFFLINE_ACTIONS.notificationRead,
    onMutate: id => { setRead(n => n.id === id) },
    onError: () => { toastActionFailed(); void queryClient.invalidateQueries({ queryKey: key }) },
  })
  const markAllFor = useMutation<void, Error, string>({
    mutationKey: OFFLINE_ACTIONS.notificationsAllRead,
    onMutate: () => { setRead(() => true) },
    onError: () => { toastActionFailed(); void queryClient.invalidateQueries({ queryKey: key }) },
  })
  const markAll = { ...markAllFor, mutate: () => { if (userId) markAllFor.mutate(userId) } }

  const items = userId ? query.data ?? [] : []
  return { ...query, items, unread: items.filter(n => !n.is_read).length, markRead, markAll }
}

/** New notifications arrive live (same channel as the web), mounted once in the tabs. */
export function useNotificationsRealtime() {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, payload => {
        const n = payload.new as Notification
        queryClient.setQueryData<Notification[]>(queryKeys.notifications(userId), old => [n, ...(old ?? [])])
        // No push on this device (Expo Go, no EAS project, permission refused): show it in the app.
        if (!hasPushToken()) showInAppNotice({ title: n.title, body: n.body ?? null, link: n.link ?? null })
        void queryClient.invalidateQueries({ queryKey: ['vendor-orders'] })
        void queryClient.invalidateQueries({ queryKey: ['driver'] })
        // An order notification means its status moved: refresh the orders too.
        if ((payload.new as Notification).type === 'order') void queryClient.invalidateQueries({ queryKey: ['orders'] })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [queryClient, userId])
}

/** The web links the triggers write, mapped to the app's screens. */
export function notificationTarget(link: string | null): Href | null {
  if (!link) return null
  if (link.startsWith('/mes-commandes')) {
    const order = /[?&]order=([0-9a-f-]{36})/i.exec(link)?.[1]
    return order ? { pathname: '/commande/[id]', params: { id: order } } : '/commandes'
  }
  if (link.startsWith('/messages')) {
    const conv = /[?&]conv=([0-9a-f-]{36})/i.exec(link)?.[1]
    return conv ? { pathname: '/conversation/[id]', params: { id: conv } } : '/messages'
  }
  if (link.startsWith('/livreur')) return '/courses'
  if (link.startsWith('/tableau-de-bord')) return '/vendeur'
  return null
}

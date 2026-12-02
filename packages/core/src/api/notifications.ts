import type { DiaTableClient } from './client'
import type { Notification } from '../types/supabase'

// In-app notifications, written by database triggers (new order status,
// new message, driver assigned, run offered). RLS: the user's own rows.

export const NOTIFICATIONS_LIMIT = 50

type NotificationWrites = {
  update: (row: { is_read: true }) => { eq: (c: string, v: string | boolean) => { eq: (c: string, v: string | boolean) => PromiseLike<{ error: Error | null }> } & PromiseLike<{ error: Error | null }> }
}
const writes = (client: DiaTableClient) => client.from('notifications') as unknown as NotificationWrites

export async function fetchNotifications(client: DiaTableClient, userId: string): Promise<Notification[]> {
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(NOTIFICATIONS_LIMIT)
  if (error) throw error
  return (data ?? []) as Notification[]
}

export async function markNotificationRead(client: DiaTableClient, notificationId: string): Promise<void> {
  const { error } = await writes(client).update({ is_read: true }).eq('id', notificationId)
  if (error) throw error
}

export async function markAllNotificationsRead(client: DiaTableClient, userId: string): Promise<void> {
  const { error } = await writes(client).update({ is_read: true }).eq('user_id', userId).eq('is_read', false)
  if (error) throw error
}

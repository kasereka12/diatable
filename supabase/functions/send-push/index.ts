// Sends each new notification to the user's phones as a push (Expo push
// service, which relays to APNs / FCM).
//
// Called by a Database Webhook, not by the apps. Setup (dashboard, once):
//   1. Edge Functions → Secrets: PUSH_WEBHOOK_SECRET = a long random string
//      (optional: EXPO_ACCESS_TOKEN if "enhanced push security" is turned on
//      in the Expo project).
//   2. Database → Webhooks → Create: table public.notifications, event
//      INSERT, type "Supabase Edge Functions" → send-push, method POST,
//      HTTP header  x-push-secret: <the same secret>.
// verify_jwt is off for this function (supabase/config.toml): the shared
// secret header is what authenticates the webhook.

import { createClient } from 'npm:@supabase/supabase-js@2'

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
const EXPO_BATCH = 100

interface NotificationRow {
  id: string
  user_id: string | null
  type: string
  title: string
  body: string | null
  link: string | null
}

interface ExpoTicket {
  status: 'ok' | 'error'
  message?: string
  details?: { error?: string }
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Constant-time comparison of the shared secret. */
function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method Not Allowed' })

  const expected = Deno.env.get('PUSH_WEBHOOK_SECRET')
  const given = req.headers.get('x-push-secret') ?? ''
  if (!expected || !sameSecret(given, expected)) return json(401, { error: 'Unauthorized' })

  try {
    const payload = await req.json()
    const record = payload?.record as NotificationRow | undefined
    if (payload?.type !== 'INSERT' || payload?.table !== 'notifications' || !record?.user_id) {
      return json(200, { sent: 0, skipped: 'not a new notification' })
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: tokens, error } = await supabase
      .from('push_tokens')
      .select('token')
      .eq('user_id', record.user_id)
    if (error) throw error
    if (!tokens || tokens.length === 0) return json(200, { sent: 0 })

    // Order steps carry the order id in their link (migration 20261237): on
    // Android the tag makes each step replace the previous notification, so
    // one notification follows the order on the lock screen.
    const orderId = record.type === 'order' ? /[?&]order=([0-9a-f-]{36})/i.exec(record.link ?? '')?.[1] : undefined
    const tracking = orderId ? { tag: `order-${orderId}`, collapseId: `order-${orderId}` } : {}

    const messages = tokens.map(({ token }) => ({
      to: token,
      title: record.title,
      body: record.body ?? undefined,
      sound: 'default',
      priority: 'high',
      channelId: 'default',
      ...tracking,
      // Read by the app when the push is tapped, to open the right screen.
      data: { notificationId: record.id, type: record.type, link: record.link },
    }))

    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' }
    const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN')
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`

    let sent = 0
    const dead: string[] = []
    for (let i = 0; i < messages.length; i += EXPO_BATCH) {
      const batch = messages.slice(i, i + EXPO_BATCH)
      const res = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(batch) })
      if (!res.ok) {
        console.error('send-push: Expo push service error', res.status, await res.text())
        continue
      }
      const { data } = await res.json() as { data: ExpoTicket[] }
      data.forEach((ticket, j) => {
        if (ticket.status === 'ok') sent++
        // Uninstalled app or revoked permission: forget the token.
        else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(batch[j].to)
        else console.error('send-push: ticket error', ticket.message, ticket.details)
      })
    }

    if (dead.length > 0) await supabase.from('push_tokens').delete().in('token', dead)
    return json(200, { sent, removed: dead.length })
  } catch (err) {
    console.error('send-push', err)
    return json(500, { error: 'Internal Server Error' })
  }
})

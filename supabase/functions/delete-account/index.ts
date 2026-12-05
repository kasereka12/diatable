// Deletes the caller's own account, from inside the app (App Store rule
// 5.1.1(v): account deletion must be initiated and completed in the app).
//
// - Refused while an order is still in progress (as customer or as driver),
//   so nobody is left with food on the way and no account behind it.
// - Admin accounts are not deleted from the app (no lock-out by mistake).
// - The vendor's tables and the driver's row are switched off first; then the
//   auth user is deleted. Profiles and personal rows follow by cascade;
//   past orders keep their lines for the restaurants' books (customer_id
//   becomes null through the existing ON DELETE SET NULL).

import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildResponseHeaders, handleCors } from '../_shared/secureHeaders.ts'
import { validateOrigin } from '../_shared/csrf.ts'
import { checkRateLimit } from '../_shared/ratelimit.ts'
import { requireCaller } from '../_shared/auth.ts'

const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }) })

Deno.serve(async (req: Request) => {
  const preflight = handleCors(req)
  if (preflight) return preflight

  try {
    validateOrigin(req)
    const caller = await requireCaller(req)
    await checkRateLimit(caller.id, 'delete-account', 5, 3600)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    })

    const { data: profile } = await admin.from('profiles').select('role').eq('id', caller.id).maybeSingle()
    if (profile?.role === 'admin') return json(req, 403, { error: 'admin' })

    // Orders still in progress, as customer or as driver.
    const { data: driverRows } = await admin.from('delivery_drivers').select('id').eq('profile_id', caller.id)
    const driverIds = (driverRows ?? []).map((d: { id: string }) => d.id)
    const active = ['pending', 'confirmed', 'preparing', 'ready']
    const { count: asCustomer } = await admin.from('orders').select('id', { count: 'exact', head: true })
      .eq('customer_id', caller.id).in('status', active)
    let asDriver = 0
    if (driverIds.length) {
      const { count } = await admin.from('orders').select('id', { count: 'exact', head: true })
        .in('driver_id', driverIds).in('status', active)
      asDriver = count ?? 0
    }
    if ((asCustomer ?? 0) > 0 || asDriver > 0) return json(req, 409, { error: 'active_orders' })

    // Switch off what other people could still see or order from.
    await admin.from('restaurants').update({ is_active: false, is_open: false }).eq('owner_id', caller.id)
    if (driverIds.length) await admin.from('delivery_drivers').update({ is_active: false, is_available: false }).in('id', driverIds)

    const { error } = await admin.auth.admin.deleteUser(caller.id)
    if (error) {
      console.error('delete-account: deleteUser failed', error)
      return json(req, 500, { error: 'delete' })
    }
    return json(req, 200, { ok: true })
  } catch (err) {
    if (err instanceof Response) {
      const body = await err.text()
      return new Response(body, { status: err.status, headers: buildResponseHeaders(req, Object.fromEntries(err.headers.entries())) })
    }
    console.error('delete-account failed', err)
    return json(req, 500, { error: 'delete' })
  }
})

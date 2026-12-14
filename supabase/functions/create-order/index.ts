// Creates an order with its items, computing subtotal/delivery_fee/total
// server-side from trusted data (real menu_items prices, restaurant
// coordinates, platform_settings) instead of trusting client-supplied
// amounts. The client only sends menu_item_id + quantity, never a price.
//
// This closes a gap where a client could otherwise insert an order directly
// (via the Supabase client) with an arbitrary total and then pay that
// (much smaller) amount by card while getting the real order fulfilled.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { buildResponseHeaders, handleCors } from '../_shared/secureHeaders.ts'
import { validateOrigin } from '../_shared/csrf.ts'
import { requireCaller } from '../_shared/auth.ts'
import { checkRateLimit } from '../_shared/ratelimit.ts'

const RATE_LIMIT_MAX = 20
const RATE_LIMIT_WINDOW_SEC = 3600

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/** Minutes since midnight in Casablanca (UTC+1, or UTC+0 during Ramadan: Intl knows). */
function casablancaMinuteOfDay(date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date)
  const h = Number(parts.find(p => p.type === 'hour')?.value ?? 0)
  const m = Number(parts.find(p => p.type === 'minute')?.value ?? 0)
  return (h % 24) * 60 + m
}

/**
 * Multiplier of the active delivery_time_slots slot right now (highest one
 * if they overlap; a slot with start > end crosses midnight). 1 outside any
 * slot, or if the table is not there yet.
 */
// deno-lint-ignore no-explicit-any
async function timeOfDayMultiplier(supabase: any): Promise<number> {
  const { data, error } = await supabase
    .from('delivery_time_slots')
    .select('start_minute, end_minute, multiplier')
    .eq('active', true)
  if (error || !data) return 1
  const minute = casablancaMinuteOfDay()
  let best = 1
  for (const s of data as { start_minute: number; end_minute: number; multiplier: number }[]) {
    const inSlot = s.start_minute <= s.end_minute
      ? minute >= s.start_minute && minute < s.end_minute
      : minute >= s.start_minute || minute < s.end_minute
    if (inSlot) best = Math.max(best, Number(s.multiplier))
  }
  return best
}

function estimateTravelMin(distKm: number) {
  return Math.ceil(distKm * 3)
}

Deno.serve(async (req: Request) => {
  // Last step reached, reported with unexpected failures (see catch).
  let stage = 'auth'
  let pgCode: string | null = null
  const preflight = handleCors(req)
  if (preflight) return preflight

  try {
    validateOrigin(req)

    const user = await requireCaller(req)

    stage = 'rate_limit'
    await checkRateLimit(user.id, 'create-order', RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_SEC)
    stage = 'validate'

    const body = await req.json()
    const {
      restaurant_id, items, delivery_mode, payment_method,
      delivery_address, delivery_phone, delivery_notes, customer_name,
      delivery_zone, delivery_lat, delivery_lng, promo_code, scheduled_for,
    } = body

    if (!restaurant_id || !Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Panier invalide' }), {
        status: 400,
        headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
      })
    }
    if (!['delivery', 'pickup'].includes(delivery_mode)) {
      return new Response(JSON.stringify({ error: 'Mode de livraison invalide' }), {
        status: 400,
        headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
      })
    }

    // Order for later: start of a slot, 20 min to 48 h from now.
    let scheduledFor: string | null = null
    if (scheduled_for != null && scheduled_for !== '') {
      const when = new Date(String(scheduled_for))
      const ahead = when.getTime() - Date.now()
      if (Number.isNaN(when.getTime()) || ahead < 20 * 60_000 || ahead > 48 * 3600_000) {
        return new Response(JSON.stringify({ error: 'schedule' }), {
          status: 400,
          headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
        })
      }
      scheduledFor = when.toISOString()
    }

    // A delivery needs a located address: the fee is computed from the
    // distance, and without coordinates it used to fall back to 0 MAD.
    const lat = Number(delivery_lat)
    const lng = Number(delivery_lng)
    const hasCoords = delivery_lat != null && delivery_lng != null &&
      Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    if (delivery_mode === 'delivery' && !hasCoords) {
      return new Response(JSON.stringify({ error: 'location' }), {
        status: 400,
        headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    stage = 'restaurant'
    const { data: restaurant, error: restErr } = await supabase
      .from('restaurants')
      .select('id, is_active, latitude, longitude, prep_time_min, prep_time_max')
      .eq('id', restaurant_id)
      .maybeSingle()

    if (restErr || !restaurant || !restaurant.is_active) {
      return new Response(JSON.stringify({ error: 'Restaurant introuvable' }), {
        status: 404,
        headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
      })
    }

    // A home cook's exact position is private (migration 20261232): the one
    // on restaurants is rounded to about 1 km. Ignored if the table is missing.
    const { data: exactPos } = await supabase
      .from('restaurant_private_locations')
      .select('latitude, longitude')
      .eq('restaurant_id', restaurant_id)
      .maybeSingle()
    if (exactPos?.latitude != null && exactPos?.longitude != null) {
      restaurant.latitude = exactPos.latitude
      restaurant.longitude = exactPos.longitude
    }

    const menuItemIds = items.map((i: { menu_item_id: string }) => i.menu_item_id)
    stage = 'menu'
    const { data: menuItems, error: menuErr } = await supabase
      .from('menu_items')
      // '*': weekly_day / daily_portions (migration 20261215) are read when present.
      .select('*')
      .in('id', menuItemIds)

    if (menuErr) throw menuErr

    const menuById = new Map((menuItems || []).map((m: any) => [m.id, m])) // eslint-disable-line @typescript-eslint/no-explicit-any

    // Weekly dish ("Thiéboudienne du vendredi"): orderable on its day only,
    // judged on the delivery day in Casablanca (the chosen slot, or now).
    stage = 'weekly'
    const dayName = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Casablanca', weekday: 'short' }).format(new Date(scheduledFor ?? Date.now()))
    const deliveryWeekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(dayName)
    for (const m of (menuItems || []) as { name: string; weekly_day?: number | null }[]) {
      if (m.weekly_day != null && m.weekly_day !== deliveryWeekday) {
        return new Response(JSON.stringify({ error: 'not_today', item: m.name }), {
          status: 409,
          headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
        })
      }
    }

    // Limited portions: never beyond what is left today.
    stage = 'portions'
    const limited = ((menuItems || []) as { id: string; daily_portions?: number | null }[]).filter(m => m.daily_portions != null).map(m => m.id)
    if (limited.length > 0) {
      const wanted = new Map<string, number>()
      for (const it of items as { menu_item_id: string; quantity: number }[]) {
        wanted.set(it.menu_item_id, (wanted.get(it.menu_item_id) ?? 0) + Number(it.quantity || 0))
      }
      const { data: left, error: leftErr } = await (supabase as any).rpc('dish_portions_left', { p_item_ids: limited }) // eslint-disable-line @typescript-eslint/no-explicit-any
      if (leftErr) throw leftErr
      for (const row of (left ?? []) as { menu_item_id: string; portions_left: number }[]) {
        if ((wanted.get(row.menu_item_id) ?? 0) > row.portions_left) {
          return new Response(JSON.stringify({ error: 'sold_out', item: menuById.get(row.menu_item_id)?.name, left: row.portions_left }), {
            status: 409,
            headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
          })
        }
      }
    }

    // Option groups of the ordered dishes (size, side, drink…): chosen
    // options are checked and priced here, never trusted from the client.
    stage = 'options'
    const { data: groupRows, error: groupErr } = await (supabase.from('menu_option_groups') as any)
      .select('id, menu_item_id, name, min_select, max_select, menu_options(id, name, price_delta, is_available)')
      .in('menu_item_id', menuItemIds)
    if (groupErr) throw groupErr
    type OptionRow = { id: string; name: string; price_delta: number; is_available: boolean }
    type GroupRow = { id: string; menu_item_id: string; name: string; min_select: number; max_select: number; menu_options: OptionRow[] }
    const groupsByItem = new Map<string, GroupRow[]>()
    for (const g of (groupRows ?? []) as GroupRow[]) {
      groupsByItem.set(g.menu_item_id, [...(groupsByItem.get(g.menu_item_id) ?? []), g])
    }
    const badOptions = (name: string) => new Response(JSON.stringify({ error: 'options', item: name }), {
      status: 409,
      headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
    })

    let subtotal = 0

    let vendorSubtotal = 0
    const orderItemsToInsert: Record<string, unknown>[] = []
    for (const item of items) {
      const menuItem = menuById.get(item.menu_item_id)
      const quantity = Number(item.quantity)
      if (!menuItem || menuItem.restaurant_id !== restaurant_id || !menuItem.is_available) {
        return new Response(JSON.stringify({ error: `Plat indisponible : ${item.menu_item_id}` }), {
          status: 409,
          headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
        })
      }
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
        return new Response(JSON.stringify({ error: 'Quantité invalide' }), {
          status: 400,
          headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
        })
      }
      // Unit price: the dish (its promo price when set) plus the chosen options.
      const optionIds: string[] = Array.isArray(item.option_ids) ? [...new Set(item.option_ids.map(String))] : []
      const groups = groupsByItem.get(menuItem.id) ?? []
      const chosen: { id: string; group: string; name: string; price: number }[] = []
      let optionsPrice = 0
      for (const g of groups) {
        const picked = g.menu_options.filter(o => optionIds.includes(o.id))
        if (picked.some(o => !o.is_available)) return badOptions(menuItem.name)
        if (picked.length < g.min_select || picked.length > g.max_select) return badOptions(menuItem.name)
        for (const o of picked) {
          chosen.push({ id: o.id, group: g.name, name: o.name, price: Number(o.price_delta) })
          optionsPrice += Number(o.price_delta)
        }
      }
      // An option id that belongs to none of this dish's groups.
      if (chosen.length !== optionIds.length) return badOptions(menuItem.name)

      const base = menuItem.promo_price != null ? Number(menuItem.promo_price) : Number(menuItem.price)
      const price = Math.round((base + optionsPrice) * 100) / 100
      subtotal += price * quantity
      // The vendor's own price (before the platform markup, migration 20261220).
      const vendorBase = menuItem.promo_price != null ? Number(menuItem.promo_price)
        : Number(menuItem.vendor_price ?? menuItem.price)
      vendorSubtotal += Math.round((vendorBase + optionsPrice) * 100) / 100 * quantity
      const notes = typeof item.notes === 'string' && item.notes.trim() ? item.notes.trim().slice(0, 300) : null
      orderItemsToInsert.push({ menu_item_id: menuItem.id, name: menuItem.name, price, quantity, options: chosen, notes })
    }
    subtotal = Math.round(subtotal * 100) / 100
    vendorSubtotal = Math.round(vendorSubtotal * 100) / 100

    const isPickup = delivery_mode === 'pickup'
    let deliveryFee = 0
    let travelMin = 0
    // '*': the customer-fee columns (migration 20261220) are read when present.
    const { data: settings } = await (supabase.from('platform_settings') as any) // eslint-disable-line @typescript-eslint/no-explicit-any
      .select('*')
      .eq('id', 1)
      .maybeSingle()
    const feeColumns = !!settings && 'customer_delivery_fee' in settings

    if (!isPickup && restaurant.latitude && restaurant.longitude && delivery_lat && delivery_lng) {
      const baseFee    = Number(settings?.delivery_base_fee ?? 8)
      const pricePerKm = Number(settings?.delivery_price_per_km ?? 2.5)
      const maxFee     = Number(settings?.delivery_max_fee ?? 30)

      const distanceKm = haversineKm(
        Number(restaurant.latitude), Number(restaurant.longitude),
        Number(delivery_lat), Number(delivery_lng),
      )
      travelMin = estimateTravelMin(distanceKm)
      const rawFee = baseFee + pricePerKm * distanceKm
      const capped = maxFee > 0 ? Math.min(rawFee, maxFee) : rawFee
      // Time-of-day surcharge (cap included), same rule as @diatable/core estimateDelivery.
      stage = 'pricing'
      const multiplier = await timeOfDayMultiplier(supabase)
      deliveryFee = Math.round(capped * multiplier)
    }

    // Customer side (same rule as @diatable/core customerFees): delivery
    // capped (15 DH by default), the rest of the driver's fee covered by the
    // dish markup and a service fee. The driver keeps the real fee.
    const driverFee = deliveryFee
    let serviceFee = 0
    if (feeColumns && !isPickup) {
      const cap = Number(settings.customer_delivery_fee)
      const pct = Number(settings.dish_markup_pct ?? 0)
      const customerDelivery = Math.min(driverFee, cap)
      const missing = Math.max(0, driverFee - customerDelivery)
      const markupShare = pct > 0 ? (subtotal * pct) / (100 + pct) : 0
      serviceFee = Math.max(Number(settings.service_fee_min ?? 0), Math.ceil(Math.max(0, missing - markupShare)))
      deliveryFee = customerDelivery
    }

    // Promo code: same rule as the checkout preview (evaluate_promo).
    let discount = 0
    let appliedCode: string | null = null
    if (typeof promo_code === 'string' && promo_code.trim()) {
      stage = 'promo'
      const { data: promo, error: promoErr } = await (supabase as any).rpc('evaluate_promo', {
        p_code: promo_code, p_user_id: user.id, p_restaurant_id: restaurant_id,
        p_subtotal: subtotal, p_delivery_fee: deliveryFee,
      })
      if (promoErr) throw promoErr
      const result = Array.isArray(promo) ? promo[0] : promo
      if (!result?.ok) {
        return new Response(JSON.stringify({ error: 'promo', reason: result?.reason ?? 'invalid' }), {
          status: 409,
          headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
        })
      }
      discount = Math.round(Number(result.discount) * 100) / 100
      appliedCode = result.code
    }

    const total = Math.max(0, Math.round((subtotal + deliveryFee + serviceFee - discount) * 100) / 100)
    // Preparation: the dishes are cooked in parallel, so the order is ready
    // when its slowest dish is (largest max entered by the vendor). Dishes
    // without a time are skipped; none known: the restaurant's window, else
    // no estimate (rather than a made-up one).
    const dishMax = (menuItems || [])
      .map((m: any) => (m.prep_time_min != null && m.prep_time_max != null ? Number(m.prep_time_max) : null)) // eslint-disable-line @typescript-eslint/no-explicit-any
      .filter((v: number | null): v is number => v != null && v > 0)
    const prepTime: number | null = dishMax.length > 0
      ? Math.max(...dishMax)
      : restaurant.prep_time_max != null ? Number(restaurant.prep_time_max) : null
    const estimatedTime = prepTime == null ? null
      : isPickup ? prepTime
      : travelMin > 0 ? prepTime + travelMin : null

    stage = 'insert_order'
    const { data: order, error: orderErr } = await (supabase.from('orders') as any)
      .insert({
        customer_id: user.id,
        restaurant_id,
        payment_method: ['cash_on_delivery', 'card', 'mobile_payment'].includes(payment_method)
          ? payment_method : 'cash_on_delivery',
        delivery_mode,
        subtotal,
        delivery_fee: deliveryFee,
        discount,
        promo_code: appliedCode,
        total,
        delivery_address: String(delivery_address || '').slice(0, 500),
        delivery_phone: String(delivery_phone || '').slice(0, 50),
        delivery_notes: String(delivery_notes || '').slice(0, 1000),
        customer_name: String(customer_name || '').slice(0, 200),
        delivery_zone: delivery_zone || null,
        delivery_lat: !isPickup ? delivery_lat ?? null : null,
        delivery_lng: !isPickup ? delivery_lng ?? null : null,
        estimated_time: estimatedTime,
        estimated_prep_min: prepTime,
        scheduled_for: scheduledFor,
        ...(feeColumns ? { service_fee: serviceFee, driver_fee: isPickup ? null : driverFee, vendor_subtotal: vendorSubtotal } : {}),
      })
      .select()
      .single()

    if (orderErr || !order) {
      console.error('create-order: order insert failed', orderErr)
      pgCode = orderErr?.code ?? null
      throw new Error('order')
    }

    stage = 'insert_items'
    const { error: itemsErr } = await (supabase.from('order_items') as any)
      .insert(orderItemsToInsert.map(item => ({ ...item, order_id: order.id })))

    if (itemsErr) {
      console.error('create-order: order_items insert failed', itemsErr)
      // Best-effort cleanup so a failed items insert doesn't leave a
      // zero-item order behind.
      await supabase.from('orders').delete().eq('id', order.id)
      throw new Error('items')
    }

    if (appliedCode && discount > 0) {
      stage = 'promo_redemption'
      const { error: redemptionErr } = await (supabase.from('promo_redemptions') as any)
        .insert({ order_id: order.id, code: appliedCode, user_id: user.id, discount })
      if (redemptionErr) console.error('create-order: promo redemption insert failed', redemptionErr)
    }

    return new Response(JSON.stringify(order), {
      status: 201,
      headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
    })
  } catch (err) {
    if (err instanceof Response) {
      const body = await err.text()
      return new Response(body, {
        status: err.status,
        headers: buildResponseHeaders(req, Object.fromEntries(err.headers.entries())),
      })
    }
    const message = err instanceof Error ? err.message : 'unknown'
    if (message === 'items') {
      return new Response(JSON.stringify({ error: 'items' }), {
        status: 500,
        headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
      })
    }
    console.error(`create-order failed at ${stage}`, err)
    // stage + Postgres error code help diagnose from the client without exposing internals.
    return new Response(JSON.stringify({ error: 'order', stage, code: pgCode }), {
      status: 500,
      headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }),
    })
  }
})

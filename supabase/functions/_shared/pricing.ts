// Order pricing used by create-order: pure functions, no Deno or network
// API, so the same file is unit-tested from Node (vitest, in the web repo).
// Same rules as @diatable/core (estimateDelivery, customerFees), which only
// shows an estimate before ordering: this file is what is charged.

export const round2 = (n: number): number => Math.round(n * 100) / 100

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/** Travel time for the estimate: 3 min per km, rounded up. */
export function estimateTravelMin(distKm: number): number {
  return Math.ceil(distKm * 3)
}

export interface TimeSlot { start_minute: number; end_minute: number; multiplier: number | string }

/**
 * Multiplier of the slot in force at `minute` (minutes since midnight,
 * Casablanca): the highest one if slots overlap, a slot with start > end
 * crosses midnight, 1 outside any slot. Never below 1.
 */
export function slotMultiplier(slots: TimeSlot[], minute: number): number {
  let best = 1
  for (const s of slots) {
    const inSlot = s.start_minute <= s.end_minute
      ? minute >= s.start_minute && minute < s.end_minute
      : minute >= s.start_minute || minute < s.end_minute
    if (inSlot) best = Math.max(best, Number(s.multiplier))
  }
  return best
}

// ─── Dish lines ───────────────────────────────────────────────────────────────

export interface OptionRow { id: string; name: string; price_delta: number | string; is_available: boolean }
export interface GroupRow { id: string; menu_item_id: string; name: string; min_select: number; max_select: number; menu_options: OptionRow[] }
export interface PricedDish {
  id: string
  name: string
  /** Customer price (vendor price + platform markup). */
  price: number | string
  promo_price?: number | string | null
  /** Vendor's own price (migration 20261220); absent before it. */
  vendor_price?: number | string | null
}
export interface ChosenOption { id: string; group: string; name: string; price: number }
export type PricedLine =
  | { ok: true; price: number; vendorPrice: number; chosen: ChosenOption[] }
  | { ok: false }

/**
 * Unit price of a dish with the options chosen by the customer, checked
 * against its option groups (availability, min/max per group, ids that
 * belong to the dish). Promo price, when set, replaces both prices.
 */
export function priceLine(dish: PricedDish, groups: GroupRow[], rawOptionIds: unknown): PricedLine {
  const optionIds: string[] = Array.isArray(rawOptionIds) ? [...new Set(rawOptionIds.map(String))] : []
  const chosen: ChosenOption[] = []
  let optionsPrice = 0
  for (const g of groups) {
    const picked = g.menu_options.filter(o => optionIds.includes(o.id))
    if (picked.some(o => !o.is_available)) return { ok: false }
    if (picked.length < g.min_select || picked.length > g.max_select) return { ok: false }
    for (const o of picked) {
      chosen.push({ id: o.id, group: g.name, name: o.name, price: Number(o.price_delta) })
      optionsPrice += Number(o.price_delta)
    }
  }
  // An option id that belongs to none of this dish's groups.
  if (chosen.length !== optionIds.length) return { ok: false }

  const base = dish.promo_price != null ? Number(dish.promo_price) : Number(dish.price)
  const vendorBase = dish.promo_price != null ? Number(dish.promo_price) : Number(dish.vendor_price ?? dish.price)
  return {
    ok: true,
    price: round2(base + optionsPrice),
    vendorPrice: round2(vendorBase + optionsPrice),
    chosen,
  }
}

// ─── Fees ─────────────────────────────────────────────────────────────────────

/** platform_settings row (id = 1); every column optional. */
export type FeeSettings = Record<string, unknown> | null | undefined

/** True once migration 20261220 (customer fee columns) is applied. */
export function hasCustomerFeeColumns(settings: FeeSettings): settings is Record<string, unknown> {
  return !!settings && 'customer_delivery_fee' in settings
}

/**
 * What the driver is paid for a delivery:
 * round(multiplier × min(base + per_km × km, max_fee)); max_fee 0 = no cap.
 */
export function driverDeliveryFee(settings: FeeSettings, distanceKm: number, multiplier: number): number {
  const baseFee = Number(settings?.delivery_base_fee ?? 8)
  const pricePerKm = Number(settings?.delivery_price_per_km ?? 2.5)
  const maxFee = Number(settings?.delivery_max_fee ?? 30)
  const rawFee = baseFee + pricePerKm * distanceKm
  const capped = maxFee > 0 ? Math.min(rawFee, maxFee) : rawFee
  return Math.round(capped * multiplier)
}

/**
 * Customer side of the driver's fee: delivery capped (customer_delivery_fee),
 * what is still missing, minus the share of the dish markup already in the
 * subtotal, becomes the service fee (never under service_fee_min).
 * Before migration 20261220, or for a pickup: the fee as is, no service fee.
 */
export function splitCustomerFees(settings: FeeSettings, driverFee: number, subtotal: number, isPickup: boolean): { deliveryFee: number; serviceFee: number } {
  if (!hasCustomerFeeColumns(settings) || isPickup) return { deliveryFee: driverFee, serviceFee: 0 }
  const cap = Number(settings.customer_delivery_fee)
  const pct = Number(settings.dish_markup_pct ?? 0)
  const customerDelivery = Math.min(driverFee, cap)
  const missing = Math.max(0, driverFee - customerDelivery)
  const markupShare = pct > 0 ? (subtotal * pct) / (100 + pct) : 0
  const serviceFee = Math.max(Number(settings.service_fee_min ?? 0), Math.ceil(Math.max(0, missing - markupShare)))
  return { deliveryFee: customerDelivery, serviceFee }
}

/** Amount charged: never negative, to the centime. */
export function orderTotal(subtotal: number, deliveryFee: number, serviceFee: number, discount: number): number {
  return Math.max(0, round2(subtotal + deliveryFee + serviceFee - discount))
}

/**
 * Preparation estimate: dishes are cooked in parallel, so the order is ready
 * when its slowest dish is (largest max). Dishes without both times are
 * skipped; none known: the restaurant's max, else no estimate.
 */
export function orderPrepMinutes(
  dishes: { prep_time_min?: number | string | null; prep_time_max?: number | string | null }[],
  restaurantMax: number | string | null | undefined,
): number | null {
  const dishMax = dishes
    .map(m => (m.prep_time_min != null && m.prep_time_max != null ? Number(m.prep_time_max) : null))
    .filter((v): v is number => v != null && v > 0)
  if (dishMax.length > 0) return Math.max(...dishMax)
  return restaurantMax != null ? Number(restaurantMax) : null
}

/** Total estimated time shown to the customer, or null when unknown. */
export function orderEstimatedMinutes(prepTime: number | null, isPickup: boolean, travelMin: number): number | null {
  if (prepTime == null) return null
  if (isPickup) return prepTime
  return travelMin > 0 ? prepTime + travelMin : null
}

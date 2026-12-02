import type { DiaTableClient } from './client'
import { haversineKm } from '../utils/geo'

/**
 * Delivery pricing (platform_settings + delivery_time_slots, readable by
 * everyone). Same rule as the create-order Edge Function, which recomputes
 * the fee on its side: the apps only show an estimate before ordering.
 */
export interface DeliveryPricing {
  baseFee: number
  pricePerKm: number
  /** 0 = no cap. */
  maxFee: number
}

/** Defaults used by create-order when a setting is missing. */
export const DEFAULT_DELIVERY_PRICING: DeliveryPricing = { baseFee: 8, pricePerKm: 2.5, maxFee: 30 }

export async function fetchDeliveryPricing(client: DiaTableClient): Promise<DeliveryPricing> {
  const settings = client.from('platform_settings' as never) as unknown as {
    select: (cols: string) => { eq: (c: string, v: number) => { maybeSingle: () => PromiseLike<{ data: Record<string, unknown> | null; error: Error | null }> } }
  }
  const { data, error } = await settings
    .select('delivery_base_fee, delivery_price_per_km, delivery_max_fee')
    .eq('id', 1)
    .maybeSingle()
  if (error) throw error
  return {
    baseFee:    Number(data?.delivery_base_fee ?? DEFAULT_DELIVERY_PRICING.baseFee),
    pricePerKm: Number(data?.delivery_price_per_km ?? DEFAULT_DELIVERY_PRICING.pricePerKm),
    maxFee:     Number(data?.delivery_max_fee ?? DEFAULT_DELIVERY_PRICING.maxFee),
  }
}

// ─── Time of day (delivery_time_slots) ───────────────────────────────────────

/** A pricing slot: minutes since midnight, Casablanca time. start > end crosses midnight. */
export interface DeliveryTimeSlot {
  label: string
  start_minute: number
  end_minute: number
  multiplier: number
}

/** Active slots. An error (e.g. table not migrated yet) yields none: normal rate. */
export async function fetchDeliveryTimeSlots(client: DiaTableClient): Promise<DeliveryTimeSlot[]> {
  const slots = client.from('delivery_time_slots' as never) as unknown as {
    select: (cols: string) => { eq: (c: string, v: boolean) => PromiseLike<{ data: DeliveryTimeSlot[] | null; error: Error | null }> }
  }
  const { data, error } = await slots.select('label, start_minute, end_minute, multiplier').eq('active', true)
  if (error) return []
  return (data ?? []).map(s => ({ ...s, multiplier: Number(s.multiplier) }))
}

/**
 * Minutes since midnight in Casablanca. Uses the Africa/Casablanca time zone
 * (Morocco's offset changes: UTC+1 most of the year until 2026, UTC+0 during
 * Ramadan and from late 2026 per tzdata 2026e). Falls back to the device's
 * local time if Intl has no time-zone data.
 */
export function casablancaMinuteOfDay(date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
    const h = Number(parts.find(p => p.type === 'hour')?.value)
    const m = Number(parts.find(p => p.type === 'minute')?.value)
    if (Number.isFinite(h) && Number.isFinite(m)) return (h % 24) * 60 + m
  } catch {
    // fall through
  }
  return date.getHours() * 60 + date.getMinutes()
}

/** The slot in force at that time (the highest multiplier if slots overlap), or null for the normal rate. */
export function deliverySlotAt(slots: DeliveryTimeSlot[], date: Date = new Date()): DeliveryTimeSlot | null {
  const minute = casablancaMinuteOfDay(date)
  const inSlot = (s: DeliveryTimeSlot) =>
    s.start_minute <= s.end_minute
      ? minute >= s.start_minute && minute < s.end_minute
      : minute >= s.start_minute || minute < s.end_minute
  return slots.filter(inSlot).sort((a, b) => b.multiplier - a.multiplier)[0] ?? null
}

// ─── Estimate ────────────────────────────────────────────────────────────────

export interface DeliveryEstimate {
  distanceKm: number
  fee: number
  /** Time-of-day multiplier applied (1 = normal rate). */
  multiplier: number
  /** Travel time only (create-order: 3 min per km); add the preparation time. */
  travelMin: number
}

/**
 * Fee and travel time between a restaurant and a delivery point
 * (straight-line distance), same rule as create-order:
 * round(multiplier × min(base + per_km × km, max_fee)).
 */
export function estimateDelivery(
  pricing: DeliveryPricing,
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  multiplier = 1,
): DeliveryEstimate {
  const distanceKm = haversineKm(from.lat, from.lng, to.lat, to.lng)
  const rawFee = pricing.baseFee + pricing.pricePerKm * distanceKm
  const capped = pricing.maxFee > 0 ? Math.min(rawFee, pricing.maxFee) : rawFee
  return { distanceKm, fee: Math.round(capped * multiplier), multiplier, travelMin: Math.ceil(distanceKm * 3) }
}

/** Lowest possible fee right now (distance 0), for "from X MAD". */
export function minimumDeliveryFee(pricing: DeliveryPricing, multiplier = 1): number {
  return Math.round(pricing.baseFee * multiplier)
}

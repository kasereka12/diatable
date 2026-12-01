import type { DiaTableClient } from './client'
import { haversineKm } from '../utils/geo'

/**
 * Delivery pricing (platform_settings, readable by everyone). Same rule as
 * the create-order Edge Function, which recomputes the fee on its side: the
 * apps only show an estimate before ordering.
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

export interface DeliveryEstimate {
  distanceKm: number
  fee: number
  /** Travel time only (create-order: 3 min per km); add the preparation time. */
  travelMin: number
}

/** Fee and travel time between a restaurant and a delivery point (straight-line distance, as create-order). */
export function estimateDelivery(
  pricing: DeliveryPricing,
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): DeliveryEstimate {
  const distanceKm = haversineKm(from.lat, from.lng, to.lat, to.lng)
  const rawFee = pricing.baseFee + pricing.pricePerKm * distanceKm
  const fee = Math.round(pricing.maxFee > 0 ? Math.min(rawFee, pricing.maxFee) : rawFee)
  return { distanceKm, fee, travelMin: Math.ceil(distanceKm * 3) }
}

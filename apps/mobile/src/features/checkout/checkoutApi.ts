import type { CartItem, DeliveryMode, Order } from '@diatable/core'
import { callEdgeFunction, supabase } from '@/lib/supabase'

/** Error with a translation key under mobile.checkout.* */
export class CheckoutError extends Error {
  constructor(
    readonly messageKey: 'err_location' | 'err_schedule' | 'err_not_today' | 'err_sold_out' | 'err_items' | 'err_options' | 'err_promo' | 'err_rate' | 'err_card_unavailable' | 'err_generic' | 'sign_in_needed',
    /** What actually happened (status + server message), for diagnosis. */
    readonly detail?: string,
  ) {
    super(detail ? `${messageKey}: ${detail}` : messageKey)
    this.name = 'CheckoutError'
    if (detail) console.warn('[checkout]', detail)
  }
}

export interface PlaceOrderInput {
  restaurantId: string
  items: CartItem[]
  deliveryMode: DeliveryMode
  paymentMethod: 'cash_on_delivery' | 'card'
  address: string
  notes: string
  phone: string
  name: string
  zone: string | null
  coords: { lat: number; lng: number } | null
  /** Checked beforehand with previewPromo; create-order applies it again. */
  promoCode: string | null
  /** Order for later: start of the chosen slot (ISO), null for as soon as possible. */
  scheduledFor: string | null
}

/**
 * Creates the order through the create-order Edge Function (prices, fee and
 * total are recomputed server-side from the menu and the coordinates).
 */
export async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  let res: Response
  try {
    res = await callEdgeFunction('create-order', {
      restaurant_id: input.restaurantId,
      items: input.items.map(i => ({ menu_item_id: i.menuItemId, quantity: i.quantity, option_ids: (i.options ?? []).map(o => o.id) })),
      promo_code: input.promoCode,
      scheduled_for: input.scheduledFor,
      delivery_mode: input.deliveryMode,
      payment_method: input.paymentMethod,
      delivery_address: input.deliveryMode === 'delivery' ? input.address : '',
      delivery_notes: input.notes,
      delivery_phone: input.phone,
      customer_name: input.name,
      delivery_zone: input.zone,
      delivery_lat: input.deliveryMode === 'delivery' ? input.coords?.lat ?? null : null,
      delivery_lng: input.deliveryMode === 'delivery' ? input.coords?.lng ?? null : null,
    })
  } catch (e) {
    throw new CheckoutError('err_generic', `network: ${e instanceof Error ? e.message : String(e)}`)
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok) return data as Order
  const detail = `create-order ${res.status}: ${JSON.stringify(data)}`
  if (res.status === 401) throw new CheckoutError('sign_in_needed', detail)
  if (res.status === 429) throw new CheckoutError('err_rate', detail)
  if (data?.error === 'location') throw new CheckoutError('err_location', detail)
  if (data?.error === 'promo') throw new CheckoutError('err_promo', detail)
  if (data?.error === 'schedule') throw new CheckoutError('err_schedule', detail)
  if (data?.error === 'not_today') throw new CheckoutError('err_not_today', detail)
  if (data?.error === 'sold_out') throw new CheckoutError('err_sold_out', detail)
  if (data?.error === 'options') throw new CheckoutError('err_options', detail)
  if (res.status === 409 || data?.error === 'items') throw new CheckoutError('err_items', detail)
  throw new CheckoutError('err_generic', detail)
}

/** YouCan Pay hosted payment page for an order (create-payment-token). */
export async function requestPaymentUrl(orderId: string): Promise<string> {
  let res: Response
  try {
    res = await callEdgeFunction('create-payment-token', { order_id: orderId })
  } catch (e) {
    throw new CheckoutError('err_generic', `network: ${e instanceof Error ? e.message : String(e)}`)
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok && typeof data?.payment_url === 'string') return data.payment_url
  const detail = `create-payment-token ${res.status}: ${JSON.stringify(data)}`
  if (res.status === 503) throw new CheckoutError('err_card_unavailable', detail)
  if (res.status === 429) throw new CheckoutError('err_rate', detail)
  throw new CheckoutError('err_generic', detail)
}

/**
 * Waits for the youcanpay-webhook to mark the order paid (polls the order,
 * readable by its customer). Resolves true when paid, false after `timeoutMs`.
 */
export async function waitForPayment(orderId: string, timeoutMs = 45_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const { data } = await supabase.from('orders').select('payment_status').eq('id', orderId).maybeSingle()
    if ((data as { payment_status?: string } | null)?.payment_status === 'paid') return true
    await new Promise(r => setTimeout(r, 2500))
  }
  return false
}

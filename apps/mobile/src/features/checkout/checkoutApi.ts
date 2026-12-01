import type { CartItem, DeliveryMode, Order } from '@diatable/core'
import { callEdgeFunction, supabase } from '@/lib/supabase'

/** Error with a translation key under mobile.checkout.* */
export class CheckoutError extends Error {
  constructor(readonly messageKey: 'err_location' | 'err_items' | 'err_rate' | 'err_card_unavailable' | 'err_generic' | 'sign_in_needed') {
    super(messageKey)
    this.name = 'CheckoutError'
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
      items: input.items.map(i => ({ menu_item_id: i.menuItemId, quantity: i.quantity })),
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
  } catch {
    throw new CheckoutError('err_generic')
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok) return data as Order
  if (res.status === 401) throw new CheckoutError('sign_in_needed')
  if (res.status === 429) throw new CheckoutError('err_rate')
  if (data?.error === 'location') throw new CheckoutError('err_location')
  if (res.status === 409 || data?.error === 'items') throw new CheckoutError('err_items')
  throw new CheckoutError('err_generic')
}

/** YouCan Pay hosted payment page for an order (create-payment-token). */
export async function requestPaymentUrl(orderId: string): Promise<string> {
  let res: Response
  try {
    res = await callEdgeFunction('create-payment-token', { order_id: orderId })
  } catch {
    throw new CheckoutError('err_generic')
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok && typeof data?.payment_url === 'string') return data.payment_url
  if (res.status === 503) throw new CheckoutError('err_card_unavailable')
  if (res.status === 429) throw new CheckoutError('err_rate')
  throw new CheckoutError('err_generic')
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

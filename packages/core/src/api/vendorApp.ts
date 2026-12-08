import type { DiaTableClient } from './client'
import type { OrderItemOption } from '../types/supabase'

// Vendor space in the mobile app: the vendor's tables, today's orders and
// their progress, dish availability and the open / closed switch. Same
// tables and RLS as the web dashboard (owner_id = auth.uid()).

export interface VendorRestaurant {
  id: string
  name: string
  type: 'restaurant' | 'homecook' | 'popup'
  rating?: number | null
  reviews?: number
  location?: string | null
  is_open: boolean
  image_url: string | null
  hours: string | null
}

export interface VendorOrder {
  id: string
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled'
  delivery_mode: 'delivery' | 'pickup'
  payment_method: 'cash_on_delivery' | 'card' | 'mobile_payment'
  total: number
  subtotal?: number
  /** The vendor's own prices (migration 20261220); older orders: subtotal. */
  vendor_subtotal?: number | null
  customer_name: string | null
  delivery_phone: string | null
  delivery_notes: string | null
  driver_id: string | null
  driver_name: string | null
  estimated_prep_min: number | null
  scheduled_for?: string | null
  created_at: string
  order_items: { id: string; name: string; quantity: number; options: OrderItemOption[] | null; notes: string | null }[]
}

export interface VendorDish {
  id: string
  name: string
  category: string
  price: number
  is_available: boolean
  image_url: string | null
}

type Upd = { update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> } }
const writes = (client: DiaTableClient, t: 'orders' | 'menu_items' | 'restaurants') => client.from(t) as unknown as Upd

export async function fetchMyRestaurants(client: DiaTableClient, userId: string): Promise<VendorRestaurant[]> {
  const { data, error } = await client
    .from('restaurants')
    .select('id, name, type, is_open, image_url, hours, rating, reviews, location')
    .eq('owner_id', userId)
    .order('created_at')
  if (error) throw error
  return (data ?? []) as unknown as VendorRestaurant[]
}

/**
 * Orders still in progress (any day: a scheduled order may be for tomorrow)
 * and those finished since the start of today.
 */
export async function fetchVendorOrders(client: DiaTableClient, restaurantId: string): Promise<{ active: VendorOrder[]; done: VendorOrder[] }> {
  // '*' rather than a column list: a column added by a migration not applied
  // yet (scheduled_for…) must not make the whole list fail.
  const cols = '*, order_items(*)'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [active, done] = await Promise.all([
    client.from('orders').select(cols).eq('restaurant_id', restaurantId).in('status', ['pending', 'confirmed', 'preparing', 'ready']).order('created_at', { ascending: false }).limit(100),
    client.from('orders').select(cols).eq('restaurant_id', restaurantId).in('status', ['delivered', 'cancelled']).gte('updated_at', today.toISOString()).order('updated_at', { ascending: false }).limit(100),
  ])
  if (active.error) throw active.error
  if (done.error) throw done.error
  const byWhen = (o: VendorOrder) => new Date(o.scheduled_for ?? o.created_at).getTime()
  return {
    // New first, then the soonest wanted.
    active: ((active.data ?? []) as unknown as VendorOrder[]).sort((a, b) =>
      Number(b.status === 'pending') - Number(a.status === 'pending') || byWhen(a) - byWhen(b)),
    done: (done.data ?? []) as unknown as VendorOrder[],
  }
}

/** Next step the vendor can take, or null (delivery runs are closed by the driver's code). */
export function nextVendorStatus(o: Pick<VendorOrder, 'status' | 'delivery_mode' | 'driver_id'>): VendorOrder['status'] | null {
  switch (o.status) {
    case 'pending': return 'confirmed'
    case 'confirmed': return 'preparing'
    case 'preparing': return 'ready'
    case 'ready': return o.delivery_mode === 'pickup' ? 'delivered' : null
    default: return null
  }
}

export async function setVendorOrderStatus(client: DiaTableClient, orderId: string, status: VendorOrder['status']): Promise<void> {
  const { error } = await writes(client, 'orders').update({ status }).eq('id', orderId)
  if (error) throw error
}

export async function fetchVendorMenu(client: DiaTableClient, restaurantId: string): Promise<VendorDish[]> {
  const { data, error } = await client
    .from('menu_items')
    // '*': vendor_price (migration 20261220) is read when present.
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('category')
    .order('name')
  if (error) throw error
  // The vendor sees their own price, not the customer price (with the markup).
  return ((data ?? []) as unknown as (VendorDish & { vendor_price?: number | null })[])
    .map(d => ({ ...d, price: d.vendor_price ?? d.price }))
}

export async function setDishAvailable(client: DiaTableClient, dishId: string, available: boolean): Promise<void> {
  const { error } = await writes(client, 'menu_items').update({ is_available: available }).eq('id', dishId)
  if (error) throw error
}

export async function setRestaurantOpen(client: DiaTableClient, restaurantId: string, open: boolean): Promise<void> {
  const { error } = await writes(client, 'restaurants').update({ is_open: open }).eq('id', restaurantId)
  if (error) throw error
}

import type { DiaTableClient } from './client'
import type { OrderItemOption } from '../types/supabase'
import type { DeliveryCodeResult } from './driver'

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
  /** The vendor's own price (vendor_price), not the customer price. */
  price: number
  is_available: boolean
  image_url: string | null
  description?: string | null
  is_popular?: boolean
  prep_time_min?: number | null
  prep_time_max?: number | null
  promo_price?: number | null
  dietary_tags?: string[] | null
  allergens?: string[] | null
  explanation?: string | null
  eaten_with?: string | null
  weekly_day?: number | null
  daily_portions?: number | null
}

/** Dish form as typed by the vendor (strings straight from the fields). */
export interface DishDraft {
  name: string
  category: string
  price: string
  promoPrice: string
  description: string
  prepMin: string
  prepMax: string
  isPopular: boolean
  dietaryTags: string[]
  allergens: string[]
  explanation: string
  eatenWith: string
  /** '' = every day, '0'…'6' = that weekday (0 = Sunday). */
  weeklyDay: string
  portions: string
}

export const DEFAULT_DISH_CATEGORY = 'Plats Principaux'
/** Dishes allowed on the free plan (same rule as the web dashboard). */
export const FREE_PLAN_DISH_LIMIT = 3
export const DISH_IMAGE_BUCKET = 'menuimages'

export function dishDraftFrom(d?: VendorDish | null, category = DEFAULT_DISH_CATEGORY): DishDraft {
  const num = (v: number | null | undefined) => (v == null ? '' : String(v))
  return {
    name: d?.name ?? '',
    category: d?.category || category,
    price: d ? String(d.price) : '',
    promoPrice: num(d?.promo_price),
    description: d?.description ?? '',
    prepMin: d?.prep_time_max != null ? num(d.prep_time_min) : '',
    prepMax: num(d?.prep_time_max),
    isPopular: !!d?.is_popular,
    dietaryTags: d?.dietary_tags ?? [],
    allergens: d?.allergens ?? [],
    explanation: d?.explanation ?? '',
    eatenWith: d?.eaten_with ?? '',
    weeklyDay: num(d?.weekly_day),
    portions: num(d?.daily_portions),
  }
}

const toNumber = (s: string) => Number(s.trim().replace(',', '.'))

/**
 * Checks the form like the web dashboard does. Returns the columns to write,
 * or the i18n key of the first problem.
 */
export function dishRowFromDraft(d: DishDraft): { row: Record<string, unknown> } | { error: string } {
  if (!d.name.trim()) return { error: 'mobile.vendor_menu.name_required' }
  const price = toNumber(d.price)
  if (!d.price.trim() || !Number.isFinite(price) || price <= 0) return { error: 'mobile.vendor_menu.price_invalid' }
  if (!d.prepMin.trim() || !d.prepMax.trim()) return { error: 'vd.prep_required' }
  const prepMin = toNumber(d.prepMin)
  const prepMax = toNumber(d.prepMax)
  if (!Number.isInteger(prepMin) || !Number.isInteger(prepMax) || prepMin < 1 || prepMax > 300 || prepMax < prepMin) return { error: 'vd.prep_invalid' }
  const promo = d.promoPrice.trim() ? toNumber(d.promoPrice) : null
  if (promo != null && !(Number.isFinite(promo) && promo >= 0 && promo < price)) return { error: 'vd.promo_price_invalid' }
  const portions = d.portions.trim() ? toNumber(d.portions) : null
  if (portions != null && !(Number.isInteger(portions) && portions >= 1 && portions <= 500)) return { error: 'vd.portions_invalid' }
  return {
    row: {
      name: d.name.trim().slice(0, 120),
      category: d.category.trim().slice(0, 60) || DEFAULT_DISH_CATEGORY,
      // Both columns: the markup trigger recomputes the customer price from vendor_price.
      price,
      vendor_price: price,
      promo_price: promo,
      description: d.description.trim() || null,
      prep_time_min: prepMin,
      prep_time_max: prepMax,
      is_popular: d.isPopular,
      dietary_tags: d.dietaryTags,
      allergens: d.allergens,
      explanation: d.explanation.trim().slice(0, 300) || null,
      eaten_with: d.eatenWith.trim().slice(0, 120) || null,
      weekly_day: d.weeklyDay === '' ? null : Number(d.weeklyDay),
      daily_portions: portions,
    },
  }
}

/** Creates (dishId null) or updates a dish of the vendor's table; returns its id. */
export async function saveVendorDish(client: DiaTableClient, restaurantId: string, dishId: string | null, row: Record<string, unknown>): Promise<string> {
  if (dishId) {
    const { error } = await writes(client, 'menu_items').update(row).eq('id', dishId)
    if (error) throw error
    return dishId
  }
  const table = client.from('menu_items') as unknown as {
    insert: (r: Record<string, unknown>) => { select: (c: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: Error | null }> } }
  }
  const { data, error } = await table.insert({ ...row, restaurant_id: restaurantId, is_available: true }).select('id').single()
  if (error || !data) throw error ?? new Error('insert failed')
  return data.id
}

export async function setDishImage(client: DiaTableClient, dishId: string, imageUrl: string | null): Promise<void> {
  const { error } = await writes(client, 'menu_items').update({ image_url: imageUrl }).eq('id', dishId)
  if (error) throw error
}

export async function deleteVendorDish(client: DiaTableClient, dishId: string): Promise<void> {
  const table = client.from('menu_items') as unknown as { delete: () => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> } }
  const { error } = await table.delete().eq('id', dishId)
  if (error) throw error
}

/** Storage path of a dish photo (same layout as the web: <restaurant>/<dish>.<ext>). */
export function dishImagePath(restaurantId: string, dishId: string): string {
  return `${restaurantId}/${dishId}.jpg`
}

/** The vendor's plan ('free' without an active subscription). */
export async function fetchVendorPlan(client: DiaTableClient, userId: string): Promise<'free' | 'pro' | 'premium'> {
  const { data } = await client.from('subscriptions').select('plan').eq('vendor_id', userId).eq('status', 'active').limit(1)
  return ((data as { plan?: 'free' | 'pro' | 'premium' }[] | null)?.[0]?.plan) ?? 'free'
}

type Upd ={ update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> } }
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

/** The restaurant closes a delivery run with the customer's code (vendor_confirm_delivery, migration 20261239). */
export async function vendorConfirmDelivery(client: DiaTableClient, orderId: string, code: string): Promise<DeliveryCodeResult> {
  // Called on the client itself: a detached client.rpc loses its 'this'.
  const rpcClient = client as unknown as { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: Error | null }> }
  const { data, error } = await rpcClient.rpc('vendor_confirm_delivery', { p_order_id: orderId, p_code: code })
  if (error) throw error
  return data as DeliveryCodeResult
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

import type { DiaTableClient } from './client'
import type { CartItem, CartOption, CustomerAddress, MenuOptionGroup, OrderItemOption, PromoCode } from '../types/supabase'

// Customer features: dish options, saved addresses, live tracking, promo
// codes, order again. Tables added by migration 20261209 (not in the
// generated Database type yet, hence the casts).

type Rows<T> = PromiseLike<{ data: T | null; error: Error | null }>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (client: DiaTableClient, name: string) => (client as any).from(name)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (client: DiaTableClient, fn: string, args: Record<string, unknown>) => (client as any).rpc(fn, args) as Rows<any>

// ─── Prices ──────────────────────────────────────────────────────────────────

/** What a dish costs now: its promo price when one is set. */
export function dishPrice(item: { price: number; promo_price?: number | null }): number {
  return item.promo_price != null && Number(item.promo_price) < Number(item.price) ? Number(item.promo_price) : Number(item.price)
}

/** Percentage off for a promo price (e.g. 20 for -20 %), or null. */
export function promoPercent(item: { price: number; promo_price?: number | null }): number | null {
  if (item.promo_price == null || Number(item.promo_price) >= Number(item.price) || Number(item.price) <= 0) return null
  return Math.round((1 - Number(item.promo_price) / Number(item.price)) * 100)
}

// ─── Dish options ────────────────────────────────────────────────────────────

/** Option groups in display order, options sorted, unavailable options kept (shown disabled). */
export function sortOptionGroups(groups: MenuOptionGroup[] | undefined | null): MenuOptionGroup[] {
  return [...(groups ?? [])]
    .sort((a, b) => a.position - b.position)
    .map(g => ({ ...g, menu_options: [...(g.menu_options ?? [])].sort((a, b) => a.position - b.position) }))
}

/** Is this choice complete? Returns the first group that is not, or null. */
export function missingOptionGroup(groups: MenuOptionGroup[], selected: string[]): MenuOptionGroup | null {
  for (const g of groups) {
    const n = g.menu_options.filter(o => selected.includes(o.id)).length
    if (n < g.min_select || n > g.max_select) return g
  }
  return null
}

/** Cart options for the selected ids, in group order. */
export function toCartOptions(groups: MenuOptionGroup[], selected: string[]): CartOption[] {
  return groups.flatMap(g => g.menu_options
    .filter(o => selected.includes(o.id))
    .map(o => ({ id: o.id, group: g.name, name: o.name, price: Number(o.price_delta) })))
}

/** "Grande, Frites, Coca" */
export function optionsLabel(options: { name: string }[] | undefined | null): string {
  return (options ?? []).map(o => o.name).join(', ')
}

/** Group being edited by the vendor (no ids yet for new ones). */
export interface OptionGroupInput {
  name: string
  min_select: number
  max_select: number
  options: { name: string; price_delta: number; is_available?: boolean }[]
}

/**
 * Replaces a dish's option groups (vendor). Past orders keep what was
 * chosen: order_items.options is a frozen copy.
 */
export async function saveOptionGroups(client: DiaTableClient, menuItemId: string, groups: OptionGroupInput[]): Promise<void> {
  const del = await from(client, 'menu_option_groups').delete().eq('menu_item_id', menuItemId)
  if (del.error) throw del.error
  for (const [position, g] of groups.entries()) {
    const ins = await from(client, 'menu_option_groups')
      .insert({ menu_item_id: menuItemId, name: g.name.trim(), min_select: g.min_select, max_select: g.max_select, position })
      .select('id')
      .single()
    if (ins.error) throw ins.error
    if (g.options.length === 0) continue
    const opts = await from(client, 'menu_options').insert(g.options.map((o, i) => ({
      group_id: ins.data.id, name: o.name.trim(), price_delta: o.price_delta, is_available: o.is_available ?? true, position: i,
    })))
    if (opts.error) throw opts.error
  }
}

/** A dish's option groups (vendor editing). */
export async function fetchOptionGroups(client: DiaTableClient, menuItemId: string): Promise<MenuOptionGroup[]> {
  const { data, error } = await from(client, 'menu_option_groups')
    .select('id, menu_item_id, name, min_select, max_select, position, menu_options(id, group_id, name, price_delta, is_available, position)')
    .eq('menu_item_id', menuItemId)
  if (error) throw error
  return sortOptionGroups(data as MenuOptionGroup[])
}

// ─── Saved addresses ─────────────────────────────────────────────────────────

export async function fetchAddresses(client: DiaTableClient): Promise<CustomerAddress[]> {
  const { data, error } = await from(client, 'customer_addresses').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as CustomerAddress[]
}

export interface AddressInput {
  label: string
  address: string
  latitude: number | null
  longitude: number | null
  zone: string | null
}

export async function saveAddress(client: DiaTableClient, input: AddressInput): Promise<CustomerAddress> {
  const { data, error } = await from(client, 'customer_addresses').insert(input).select('*').single()
  if (error) throw error
  return data as CustomerAddress
}

/** Moves a saved address to the exact point chosen on the map (and its text). */
export async function updateAddressPoint(
  client: DiaTableClient,
  id: string,
  point: { latitude: number; longitude: number; address?: string; zone?: string | null },
): Promise<CustomerAddress> {
  const { data, error } = await from(client, 'customer_addresses').update(point).eq('id', id).select('*').single()
  if (error) throw error
  return data as CustomerAddress
}

export async function deleteAddress(client: DiaTableClient, id: string): Promise<void> {
  const { error } = await from(client, 'customer_addresses').delete().eq('id', id)
  if (error) throw error
}

// ─── Live tracking ───────────────────────────────────────────────────────────

export interface LatLng { lat: number; lng: number }

export interface OrderTracking {
  driver: (LatLng & { updatedAt: string | null }) | null
  restaurant: LatLng | null
  destination: LatLng | null
}

const point = (lat: unknown, lng: unknown): LatLng | null =>
  lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) ? { lat: Number(lat), lng: Number(lng) } : null

/** Positions for the customer's map (order_tracking RPC: own delivery orders only). */
export async function fetchOrderTracking(client: DiaTableClient, orderId: string): Promise<OrderTracking | null> {
  const { data, error } = await rpc(client, 'order_tracking', { p_order_id: orderId })
  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return null
  const driver = point(row.driver_lat, row.driver_lng)
  return {
    driver: driver ? { ...driver, updatedAt: row.driver_updated_at ?? null } : null,
    restaurant: point(row.restaurant_lat, row.restaurant_lng),
    destination: point(row.delivery_lat, row.delivery_lng),
  }
}

// ─── Promo codes ─────────────────────────────────────────────────────────────

export type PromoRejection = 'invalid' | 'expired' | 'restaurant' | 'min_subtotal' | 'exhausted' | 'already_used' | 'first_order'

export type PromoPreview =
  | { ok: true; code: string; discount: number }
  | { ok: false; reason: PromoRejection }

/** Checks a code for the signed-in customer; create-order applies the same rule. */
export async function previewPromo(
  client: DiaTableClient,
  input: { code: string; restaurantId: string; subtotal: number; deliveryFee: number },
): Promise<PromoPreview> {
  const { data, error } = await rpc(client, 'preview_promo', {
    p_code: input.code, p_restaurant_id: input.restaurantId, p_subtotal: input.subtotal, p_delivery_fee: input.deliveryFee,
  })
  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  if (!row?.ok) return { ok: false, reason: (row?.reason ?? 'invalid') as PromoRejection }
  return { ok: true, code: row.code, discount: Number(row.discount) }
}

/** Admin: every code, newest first. */
export async function fetchPromoCodes(client: DiaTableClient): Promise<PromoCode[]> {
  const { data, error } = await from(client, 'promo_codes').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as PromoCode[]
}

/** Admin: create or update a code. */
export async function upsertPromoCode(client: DiaTableClient, code: Omit<PromoCode, 'created_at'>): Promise<void> {
  const { error } = await from(client, 'promo_codes').upsert({ ...code, code: code.code.trim().toUpperCase() })
  if (error) throw error
}

/** Admin: number of non-cancelled orders per code. */
export async function fetchPromoUsage(client: DiaTableClient): Promise<Record<string, number>> {
  const { data, error } = await from(client, 'promo_redemptions').select('code, orders(status)')
  if (error) throw error
  const usage: Record<string, number> = {}
  for (const r of (data ?? []) as { code: string; orders: { status: string } | null }[]) {
    if (r.orders?.status === 'cancelled') continue
    usage[r.code] = (usage[r.code] ?? 0) + 1
  }
  return usage
}

// ─── Order again ─────────────────────────────────────────────────────────────

export interface ReorderResult {
  items: CartItem[]
  /** Dishes no longer available (or whose options changed): left out. */
  skipped: string[]
}

/**
 * Cart lines for ordering again: same dishes and options, at today's
 * prices. A dish that is gone, unavailable, or whose options no longer
 * exist is left out and named in skipped.
 */
export async function buildReorder(
  client: DiaTableClient,
  lines: { menu_item_id: string | null; name: string; quantity: number; options?: OrderItemOption[] | null }[],
): Promise<ReorderResult> {
  const ids = [...new Set(lines.map(l => l.menu_item_id).filter((id): id is string => !!id))]
  const skipped: string[] = []
  if (ids.length === 0) return { items: [], skipped: lines.map(l => l.name) }
  const { data, error } = await from(client, 'menu_items')
    .select('id, name, price, promo_price, is_available, menu_option_groups(id, menu_item_id, name, min_select, max_select, position, menu_options(id, group_id, name, price_delta, is_available, position))')
    .in('id', ids)
  if (error) throw error
  type Dish = { id: string; name: string; price: number; promo_price: number | null; is_available: boolean; menu_option_groups: MenuOptionGroup[] }
  const byId = new Map(((data ?? []) as Dish[]).map(d => [d.id, d]))
  const items: CartItem[] = []
  for (const line of lines) {
    const dish = line.menu_item_id ? byId.get(line.menu_item_id) : undefined
    if (!dish || !dish.is_available) { skipped.push(line.name); continue }
    const groups = sortOptionGroups(dish.menu_option_groups)
    const selected = (line.options ?? []).map(o => o.id).filter(Boolean)
    const stillThere = selected.every(id => groups.some(g => g.menu_options.some(o => o.id === id && o.is_available)))
    if (!stillThere || missingOptionGroup(groups, selected)) { skipped.push(line.name); continue }
    const options = toCartOptions(groups, selected)
    const price = dishPrice(dish) + options.reduce((s, o) => s + o.price, 0)
    items.push({ menuItemId: dish.id, name: dish.name, price, quantity: line.quantity, options })
  }
  return { items, skipped }
}

// ─── Option groups being edited (web + app) ─────────────────────────────────

/** A group as typed in the form (strings straight from the fields). */
export interface OptionGroupDraft {
  name: string
  required: boolean
  /** How many options the customer may pick (1 = single choice). */
  max: string
  options: { name: string; price: string; is_available: boolean }[]
}

export function draftsFromOptionGroups(groups: MenuOptionGroup[]): OptionGroupDraft[] {
  return sortOptionGroups(groups).map(g => ({
    name: g.name,
    required: g.min_select > 0,
    max: String(g.max_select),
    options: g.menu_options.map(o => ({ name: o.name, price: String(o.price_delta), is_available: o.is_available })),
  }))
}

/**
 * Checks the drafts (same rules as the web dashboard): blank groups are
 * dropped, a group needs a name and at least one option, extra prices are
 * numbers ≥ 0, max is between 1 and the number of options. Returns the
 * groups to save or the i18n key of the problem.
 */
export function toOptionGroups(drafts: OptionGroupDraft[]): { groups: OptionGroupInput[] } | { error: string } {
  const groups: OptionGroupInput[] = []
  for (const d of drafts) {
    const options = d.options.filter(o => o.name.trim())
    if (!d.name.trim() && options.length === 0) continue
    if (!d.name.trim() || options.length === 0) return { error: 'vd.options_incomplete' }
    const prices = options.map(o => (o.price.trim() === '' ? 0 : Number(o.price.trim().replace(',', '.'))))
    if (prices.some(p => !(p >= 0))) return { error: 'vd.options_price' }
    groups.push({
      name: d.name.trim(),
      min_select: d.required ? 1 : 0,
      max_select: Math.max(1, Math.min(options.length, parseInt(d.max) || 1)),
      options: options.map((o, i) => ({ name: o.name.trim(), price_delta: Math.round(prices[i] * 100) / 100, is_available: o.is_available })),
    })
  }
  return { groups }
}

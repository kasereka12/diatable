import type { DiaTableClient } from './client'
import type { DeliveryDriver } from '../types/supabase'

// Driver space, same tables and rules as the web dashboard (/livreur):
// delivery_drivers (the driver's own row), delivery_offers (runs proposed to
// external drivers, first to accept wins), orders assigned through driver_id.
// Everything goes through RLS with the driver's session.

export type VehicleType = NonNullable<DeliveryDriver['vehicle_type']>
export const VEHICLE_TYPES: readonly VehicleType[] = ['moto', 'voiture', 'velo', 'pieton']

/** Documents the admin needs before activating a driver (same list as the web). */
export const DRIVER_DOC_FIELDS = [
  'license_number', 'license_photo_url', 'vehicle_brand', 'vehicle_plate',
  'photo_front', 'photo_back', 'photo_left', 'photo_right',
] as const

export type DriverPhotoKey = 'license' | 'front' | 'back' | 'left' | 'right'
export const DRIVER_PHOTO_COLUMN: Record<DriverPhotoKey, 'license_photo_url' | 'photo_front' | 'photo_back' | 'photo_left' | 'photo_right'> = {
  license: 'license_photo_url',
  front: 'photo_front',
  back: 'photo_back',
  left: 'photo_left',
  right: 'photo_right',
}

/**
 * Private bucket of the licence and vehicle photos. The driver row stores
 * the object path (`<driverId>/<key>_<time>.jpg`); rows saved before the
 * bucket went private hold the former public URL instead.
 */
export const DRIVER_DOCUMENTS_BUCKET = 'driver-documents'

/** Object path inside the bucket, from a stored path or a former public/signed URL. */
export function driverDocumentPath(value: string | null | undefined): string | null {
  if (!value) return null
  if (!/^https?:\/\//.test(value)) return value
  const match = value.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/driver-documents\/([^?#]+)/)
  return match?.[1] ? decodeURIComponent(match[1]) : null
}

/**
 * Short-lived URLs to display stored driver documents (same order as
 * `values`, null where missing or not readable by this user).
 */
export async function signDriverDocuments(
  client: DiaTableClient,
  values: readonly (string | null | undefined)[],
  expiresInSec = 3600,
): Promise<(string | null)[]> {
  const paths = values.map(driverDocumentPath)
  const wanted = [...new Set(paths.filter((p): p is string => !!p))]
  if (wanted.length === 0) return paths.map(() => null)
  const { data, error } = await client.storage.from(DRIVER_DOCUMENTS_BUCKET).createSignedUrls(wanted, expiresInSec)
  if (error) throw error
  const byPath = new Map((data ?? []).map(d => [d.path, d.error ? null : d.signedUrl]))
  return paths.map(p => (p ? byPath.get(p) ?? null : null))
}

export function isDriverProfileComplete(d: DeliveryDriver): boolean {
  return DRIVER_DOC_FIELDS.every(f => !!d[f])
}

/** A run assigned to the driver. */
export interface DriverRun {
  id: string
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled'
  total: number
  delivery_fee: number
  /** What the driver earns (real fee, migration 20261220); null on older orders: delivery_fee. */
  driver_fee?: number | null
  service_fee?: number | null
  payment_method: 'cash_on_delivery' | 'card' | 'mobile_payment'
  order_items: { name: string; quantity: number; options: { name: string }[] | null }[]
  delivery_address: string | null
  delivery_lat: number | null
  delivery_lng: number | null
  delivery_phone: string | null
  delivery_notes: string | null
  customer_name: string | null
  created_at: string
  /** Set when the driver reported the customer (no answer…): the run moved to the end of the queue. */
  handover_deferred_at?: string | null
  /** Driver tapped "Récupérée" (customer sees "En route"). */
  picked_up_at?: string | null
  handover_defer_reason?: 'no_answer' | 'absent' | 'address' | null
  restaurant: { name: string; location: string | null; latitude: number | null; longitude: number | null; phone: string | null } | null
}

function queueKey(r: Pick<DriverRun, 'created_at' | 'handover_deferred_at'>): number {
  return new Date(r.handover_deferred_at ?? r.created_at).getTime()
}

/** The driver has the order: the customer now sees "En route". */
export async function markPickedUp(client: DiaTableClient, orderId: string): Promise<void> {
  const rpcClient = client as unknown as { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: Error | null }> }
  const { error } = await rpcClient.rpc('mark_picked_up', { p_order_id: orderId })
  if (error) throw error
}

export type HandoverProblem = 'no_answer' | 'absent' | 'address'

/** The customer cannot be reached: the run goes to the end of the queue (once per run). */
export async function reportHandoverProblem(client: DiaTableClient, orderId: string, reason: HandoverProblem): Promise<void> {
  const rpcClient = client as unknown as { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: Error | null }> }
  const { error } = await rpcClient.rpc('report_handover_problem', { p_order_id: orderId, p_reason: reason })
  if (error) throw error
}

/** A run proposed to the driver, waiting for an answer. */
export interface DriverOffer {
  id: string
  order_id: string
  distance_km: number | null
  created_at: string
  /** The offer lapses after this (pg_cron expires it). */
  expires_at: string | null
  order: {
    id: string
    total: number
    delivery_fee: number
    driver_fee?: number | null
    payment_method: 'cash_on_delivery' | 'card' | 'mobile_payment'
    delivery_address: string | null
    customer_name: string | null
    status: string
    restaurant: { name: string; location: string | null } | null
  } | null
}

type Writes = {
  insert: (row: Record<string, unknown>) => PromiseLike<{ error: Error | null }>
  update: (row: Record<string, unknown>) => {
    eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> & {
      eq: (c: string, v: string) => PromiseLike<{ error: Error | null }>
      is: (c: string, v: null) => { select: (c: string) => PromiseLike<{ data: { id: string }[] | null; error: Error | null }> }
    }
  }
}
const table = (client: DiaTableClient, name: 'delivery_drivers' | 'delivery_offers' | 'orders' | 'profiles') =>
  client.from(name) as unknown as Writes

/**
 * The signed-in driver's row. Like the web, a row created for this email
 * without an account yet (vendor-added driver) is claimed by linking it.
 */
export async function fetchMyDriver(client: DiaTableClient, userId: string, email: string | null | undefined): Promise<DeliveryDriver | null> {
  const byProfile = await client.from('delivery_drivers').select('*').eq('profile_id', userId).maybeSingle()
  if (byProfile.error) throw byProfile.error
  if (byProfile.data) return byProfile.data as DeliveryDriver
  if (!email) return null
  const byEmail = await client.from('delivery_drivers').select('*').eq('email', email).is('profile_id', null).maybeSingle()
  if (byEmail.error) throw byEmail.error
  const row = byEmail.data as DeliveryDriver | null
  if (!row) return null
  const { error } = await table(client, 'delivery_drivers').update({ profile_id: userId }).eq('id', row.id)
  if (error) throw error
  return { ...row, profile_id: userId }
}

// '*' rather than a column list: columns added by a later migration
// (handover_deferred_at…) must not make the runs list fail before it is applied.
const RUN_COLUMNS = '*, order_items(name, quantity, options), restaurant:restaurants(name, location, latitude, longitude, phone)'
// A home cook's exact position (migration 20261232): the public one is
// rounded to about 1 km; RLS lets a driver read the exact one during a run.
const RUN_COLUMNS_EXACT = '*, order_items(name, quantity, options), restaurant:restaurants(name, location, latitude, longitude, phone, private:restaurant_private_locations(latitude, longitude))'

type PrivatePosition = { latitude: number | null; longitude: number | null }
type RawRun = Omit<DriverRun, 'restaurant'> & {
  restaurant: (NonNullable<DriverRun['restaurant']> & { private?: PrivatePosition | PrivatePosition[] | null }) | null
}

/** Uses the exact pickup position when the driver may see it. */
function withExactPickup(run: RawRun): DriverRun {
  if (!run.restaurant) return run as DriverRun
  const { private: priv, ...restaurant } = run.restaurant
  const exact = Array.isArray(priv) ? priv[0] : priv
  return {
    ...run,
    restaurant: exact?.latitude != null && exact.longitude != null
      ? { ...restaurant, latitude: exact.latitude, longitude: exact.longitude }
      : restaurant,
  }
}

async function selectRuns(client: DiaTableClient, driverId: string, columns: string) {
  return Promise.all([
    client.from('orders').select(columns).eq('driver_id', driverId).not('status', 'in', '("delivered","cancelled")').order('created_at', { ascending: true }),
    client.from('orders').select(columns).eq('driver_id', driverId).eq('status', 'delivered').order('created_at', { ascending: false }).limit(30),
  ])
}

/** Runs in progress and the last 30 delivered. */
export async function fetchDriverRuns(client: DiaTableClient, driverId: string): Promise<{ active: DriverRun[]; history: DriverRun[] }> {
  let [active, history] = await selectRuns(client, driverId, RUN_COLUMNS_EXACT)
  // Table not created yet (migration not applied): same list without it.
  if (active.error?.code === 'PGRST200' || history.error?.code === 'PGRST200') {
    [active, history] = await selectRuns(client, driverId, RUN_COLUMNS)
  }
  if (active.error) throw active.error
  if (history.error) throw history.error
  // Queue order: order time, or the report time for a reported customer.
  const queue = ((active.data ?? []) as unknown as RawRun[]).map(withExactPickup).sort((a, b) =>
    queueKey(a) - queueKey(b) || a.id.localeCompare(b.id))
  return { active: queue, history: ((history.data ?? []) as unknown as RawRun[]).map(withExactPickup) }
}

export async function fetchDriverOffers(client: DiaTableClient, driverId: string): Promise<DriverOffer[]> {
  const { data, error } = await client
    .from('delivery_offers')
    .select('id, order_id, distance_km, created_at, expires_at, order:orders(*, restaurant:restaurants(name, location))')
    .eq('driver_id', driverId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as DriverOffer[]
}

/**
 * Accepts a proposed run (same steps as the web's acceptOffer): refuses if
 * another driver already took the order, otherwise estimates the delivery
 * (before assigning, so the customer's "driver on the way" notification has
 * the time), assigns, marks the driver busy, closes the other offers.
 */
export async function acceptDriverOffer(
  client: DiaTableClient,
  offer: { id: string; order_id: string },
  driver: { id: string; full_name: string },
  estimateDelivery: (orderId: string) => Promise<void>,
): Promise<'accepted' | 'already_taken'> {
  const now = new Date().toISOString()
  const { data: order, error } = await client.from('orders').select('driver_id').eq('id', offer.order_id).maybeSingle()
  if (error) throw error
  if (!order || (order as { driver_id: string | null }).driver_id) {
    await table(client, 'delivery_offers').update({ status: 'expired', responded_at: now }).eq('id', offer.id)
    return 'already_taken'
  }

  await estimateDelivery(offer.order_id).catch(() => { /* estimate is best effort */ })

  // Only claims the order if still unassigned, so two drivers accepting at once cannot both win.
  const claim = await table(client, 'orders')
    .update({ driver_id: driver.id, driver_name: driver.full_name })
    .eq('id', offer.order_id)
    .is('driver_id', null)
    .select('id')
  if (claim.error) throw claim.error
  if (!claim.data || claim.data.length === 0) {
    await table(client, 'delivery_offers').update({ status: 'expired', responded_at: now }).eq('id', offer.id)
    return 'already_taken'
  }

  await table(client, 'delivery_offers').update({ status: 'accepted', responded_at: now }).eq('id', offer.id)
  await table(client, 'delivery_offers').update({ status: 'expired' }).eq('order_id', offer.order_id).eq('status', 'pending')
  return 'accepted'
}

export async function declineDriverOffer(client: DiaTableClient, offerId: string): Promise<void> {
  const { error } = await table(client, 'delivery_offers').update({ status: 'declined', responded_at: new Date().toISOString() }).eq('id', offerId)
  if (error) throw error
}

export async function setDriverAvailability(client: DiaTableClient, driverId: string, available: boolean): Promise<void> {
  const { error } = await table(client, 'delivery_drivers').update({ is_available: available }).eq('id', driverId)
  if (error) throw error
}

/** Live position, read by the vendor's assignment (closest driver) and the customer's tracking. */
export async function updateDriverLocation(client: DiaTableClient, driverId: string, lat: number, lng: number): Promise<void> {
  const { error } = await table(client, 'delivery_drivers')
    .update({ current_lat: lat, current_lng: lng, location_updated_at: new Date().toISOString() })
    .eq('id', driverId)
  if (error) throw error
}

export type DeliveryCodeResult =
  | { result: 'ok' }
  | { result: 'wrong'; attempts_left: number }
  | { result: 'locked' }
  /** An older run of this driver must be handed over first. */
  | { result: 'not_first' }

/**
 * The driver closes a run with the 4-digit code the customer gives at the
 * door. After 5 wrong codes the run is locked and the admins are told.
 */
/** A driver carries at most this many runs at once (enforced by the database). */
export const MAX_ACTIVE_RUNS = 3

export async function confirmDelivery(client: DiaTableClient, orderId: string, code: string): Promise<DeliveryCodeResult> {
  // Called on the client itself: a detached client.rpc loses its 'this' ("cannot read property 'rest' of undefined").
  const rpcClient = client as unknown as { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: Error | null }> }
  const { data, error } = await rpcClient.rpc('confirm_delivery', { p_order_id: orderId, p_code: code })
  if (error) throw error
  return data as DeliveryCodeResult
}

/** The customer's hand-over code for an order (null when none, e.g. pickup). */
export async function fetchDeliveryCode(client: DiaTableClient, orderId: string): Promise<string | null> {
  const { data, error } = await (client.from('order_delivery_codes' as never) as unknown as {
    select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => PromiseLike<{ data: { code: string } | null; error: Error | null }> } }
  }).select('code').eq('order_id', orderId).maybeSingle()
  if (error) throw error
  return data?.code ?? null
}

/** A delivered run, as the driver's cash screen needs it. */
export interface CashRun {
  id: string
  total: number
  delivery_fee: number
  driver_fee?: number | null
  service_fee?: number | null
  payment_method: 'cash_on_delivery' | 'card' | 'mobile_payment'
  delivered_at: string | null
  updated_at: string
  restaurant: { id: string; name: string } | null
}

/** Runs the driver delivered since a date (delivered_at, or updated_at for older runs). */
export async function fetchDriverCash(client: DiaTableClient, driverId: string, sinceIso: string): Promise<CashRun[]> {
  const { data, error } = await client
    .from('orders')
    .select('*, restaurant:restaurants(id, name)')
    .eq('driver_id', driverId)
    .eq('status', 'delivered')
    .or(`delivered_at.gte.${sinceIso},and(delivered_at.is.null,updated_at.gte.${sinceIso})`)
    .order('delivered_at', { ascending: false, nullsFirst: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as CashRun[]
}

export interface CashSummary {
  runs: number
  /** Cash taken from customers. */
  collected: number
  /** Price of the food, owed to the restaurants (cash runs). */
  toRestaurants: number
  /** Delivery fees, kept by the driver. */
  earned: number
  byRestaurant: { id: string; name: string; amount: number }[]
}

/**
 * Pilot rule: the driver takes the whole cash total and keeps his fee (the
 * real fee, driverEarning). The rest (total minus what the customer paid for
 * delivery and service) goes to the restaurant; the platform's share (dish
 * markup, service fee minus the part of the driver's fee it covers) is settled
 * with the restaurant, not by the driver.
 */
/** What the driver earns on a run: the real fee, or the delivery fee on older orders. */
export function driverEarning(r: { delivery_fee: number; driver_fee?: number | null }): number {
  return Number(r.driver_fee ?? r.delivery_fee) || 0
}

export function summarizeCash(runs: CashRun[]): CashSummary {
  const by = new Map<string, { id: string; name: string; amount: number }>()
  let collected = 0
  let toRestaurants = 0
  let earned = 0
  for (const r of runs) {
    earned += driverEarning(r)
    if (r.payment_method !== 'cash_on_delivery') continue
    const total = Number(r.total) || 0
    const owed = Math.max(0, total - driverEarning(r))
    collected += total
    toRestaurants += owed
    const key = r.restaurant?.id ?? 'unknown'
    const e = by.get(key) ?? { id: key, name: r.restaurant?.name ?? '—', amount: 0 }
    e.amount += owed
    by.set(key, e)
  }
  return {
    runs: runs.length,
    collected,
    toRestaurants,
    earned,
    byRestaurant: [...by.values()].filter(e => e.amount > 0).sort((a, b) => b.amount - a.amount),
  }
}

export interface DriverProfileInput {
  full_name: string
  phone: string | null
  email: string | null
  vehicle_type: VehicleType
}

export async function updateDriverProfile(client: DiaTableClient, driverId: string, input: DriverProfileInput): Promise<void> {
  const { error } = await table(client, 'delivery_drivers').update({
    full_name: input.full_name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    vehicle_type: input.vehicle_type,
  }).eq('id', driverId)
  if (error) throw error
}

/** Vehicle and licence details plus the uploaded photo URLs. */
export async function submitDriverDocuments(client: DiaTableClient, driverId: string, payload: Partial<Pick<DeliveryDriver, (typeof DRIVER_DOC_FIELDS)[number]>>): Promise<void> {
  const { error } = await table(client, 'delivery_drivers').update(payload).eq('id', driverId)
  if (error) throw error
}

/**
 * "Become a driver" for a signed-in user (same as the web onboarding): an
 * external driver row, inactive until the admin validates the documents,
 * then the profile switches to the driver role (allowed by the profile guard
 * trigger for client → driver).
 */
export async function applyAsDriver(
  client: DiaTableClient,
  user: { id: string; email: string | null },
  input: { full_name: string; phone: string; vehicle_type: VehicleType },
): Promise<void> {
  const { error } = await table(client, 'delivery_drivers').insert({
    profile_id: user.id,
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    email: user.email,
    vehicle_type: input.vehicle_type,
    type: 'external',
    is_active: false,
    is_available: true,
  })
  if (error) throw error
  const { error: roleError } = await table(client, 'profiles').update({ role: 'driver' }).eq('id', user.id)
  if (roleError) throw roleError
}

/**
 * Drivers a restaurant may call on for a run (its own active drivers and
 * the active external ones), without their contact details or exact
 * position: distance_km is the distance to the restaurant, computed in the
 * database (null without a recent position). Owner of the restaurant or
 * admin only.
 */
export interface AssignableDriver {
  id: string
  full_name: string
  type: 'external' | 'restaurant'
  restaurant_id: string | null
  vehicle_type: VehicleType | null
  is_available: boolean
  is_active: boolean
  is_suspended: boolean
  distance_km: number | null
  /** Runs in progress (a driver carries at most MAX_ACTIVE_RUNS). */
  active_runs?: number
}

export async function fetchAssignableDrivers(client: DiaTableClient, restaurantId: string): Promise<AssignableDriver[]> {
  const rpc = client as unknown as {
    rpc: (fn: 'assignable_drivers', args: { p_restaurant_id: string }) => PromiseLike<{ data: unknown; error: Error | null }>
  }
  const { data, error } = await rpc.rpc('assignable_drivers', { p_restaurant_id: restaurantId })
  if (error) throw error
  return ((data ?? []) as AssignableDriver[]).map(d => ({ ...d, distance_km: d.distance_km == null ? null : Number(d.distance_km) }))
}

// ── Vendor: give a delivery run to a driver ─────────────────────────────────
// Same algorithm as the web dashboard (apps/web lib/driverAssignment):
// 1. the restaurant's own available drivers → the nearest is assigned;
// 2. a restaurant that has its own drivers, none of them free (offline,
//    busy), is asked first: it can pick one of them by hand, or send the run
//    to DiaTable drivers (allowExternal);
// 3. otherwise the nearest available external drivers get an offer, the
//    first to accept takes the run;
// 4. otherwise nobody is free.

export type AutoAssignResult =
  | { method: 'restaurant'; driver: { id: string; full_name: string }; distanceKm: number | null }
  | { method: 'external_offer'; offered: number }
  | { method: 'own_unavailable'; drivers: { id: string; full_name: string }[] }
  | { method: 'none' }

/** A driver can take one more run: available, not suspended, under MAX_ACTIVE_RUNS. */
export function driverIsFree(d: Pick<AssignableDriver, 'is_available' | 'is_suspended' | 'active_runs'>): boolean {
  return d.is_available && !d.is_suspended && (d.active_runs ?? 0) < MAX_ACTIVE_RUNS
}

/** Nearest first; drivers without a recent position last. */
export function byProximity<T extends { distance_km: number | null }>(drivers: T[]): T[] {
  return [...drivers].sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity))
}

type OrdersWrite = { update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> } }

/** Assigns (or, with null, removes) the driver of an order. */
export async function assignOrderDriver(client: DiaTableClient, orderId: string, driver: { id: string; full_name: string } | null): Promise<void> {
  const { error } = await (client.from('orders') as unknown as OrdersWrite)
    .update({ driver_id: driver?.id ?? null, driver_name: driver?.full_name ?? null })
    .eq('id', orderId)
  if (error) throw error
}

/**
 * Automatic assignment. `estimate` recomputes the delivery time (Edge
 * Function estimate-delivery); it runs before the assignment so the
 * customer's notification shows the estimated time. Best effort.
 */
export async function autoAssignDriver(
  client: DiaTableClient,
  orderId: string,
  restaurantId: string,
  estimate: () => Promise<unknown>,
  maxOffers = 5,
  options: { allowExternal?: boolean } = {},
): Promise<AutoAssignResult> {
  const all = await fetchAssignableDrivers(client, restaurantId)
  const free = all.filter(driverIsFree)
  const isOwn = (d: AssignableDriver) => d.type === 'restaurant' && d.restaurant_id === restaurantId

  const own = byProximity(free.filter(isOwn))
  if (own.length > 0) {
    const best = own[0]
    await estimate().catch(() => undefined)
    await assignOrderDriver(client, orderId, best)
    return { method: 'restaurant', driver: { id: best.id, full_name: best.full_name }, distanceKm: best.distance_km }
  }

  // Own drivers exist but none is free: the restaurant decides.
  const ownOthers = all.filter(d => isOwn(d) && !d.is_suspended)
  if (ownOthers.length > 0 && !options.allowExternal) {
    return { method: 'own_unavailable', drivers: ownOthers.map(d => ({ id: d.id, full_name: d.full_name })) }
  }

  const external = byProximity(free.filter(d => d.type === 'external')).slice(0, maxOffers)
  if (external.length > 0) {
    const offers = client.from('delivery_offers') as unknown as {
      update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> } }
      upsert: (rows: Record<string, unknown>[], opts: { onConflict: string }) => PromiseLike<{ error: Error | null }>
    }
    // Older pending offers for this order expire, then the new ones are sent.
    await offers.update({ status: 'expired' }).eq('order_id', orderId).eq('status', 'pending')
    const { error } = await offers.upsert(
      external.map(d => ({ order_id: orderId, driver_id: d.id, status: 'pending', distance_km: d.distance_km != null ? Number(d.distance_km.toFixed(2)) : null })),
      { onConflict: 'order_id,driver_id' },
    )
    if (error) throw error
    return { method: 'external_offer', offered: external.length }
  }

  return { method: 'none' }
}

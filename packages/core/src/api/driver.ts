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
  delivery_address: string | null
  delivery_lat: number | null
  delivery_lng: number | null
  delivery_phone: string | null
  delivery_notes: string | null
  customer_name: string | null
  created_at: string
  restaurant: { name: string; location: string | null; latitude: number | null; longitude: number | null; phone: string | null } | null
}

/** A run proposed to the driver, waiting for an answer. */
export interface DriverOffer {
  id: string
  order_id: string
  distance_km: number | null
  created_at: string
  order: {
    id: string
    total: number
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

const RUN_COLUMNS =
  'id, status, total, delivery_address, delivery_lat, delivery_lng, delivery_phone, delivery_notes, customer_name, created_at, ' +
  'restaurant:restaurants(name, location, latitude, longitude, phone)'

/** Runs in progress and the last 30 delivered. */
export async function fetchDriverRuns(client: DiaTableClient, driverId: string): Promise<{ active: DriverRun[]; history: DriverRun[] }> {
  const [active, history] = await Promise.all([
    client.from('orders').select(RUN_COLUMNS).eq('driver_id', driverId).not('status', 'in', '("delivered","cancelled")').order('created_at', { ascending: false }),
    client.from('orders').select(RUN_COLUMNS).eq('driver_id', driverId).eq('status', 'delivered').order('created_at', { ascending: false }).limit(30),
  ])
  if (active.error) throw active.error
  if (history.error) throw history.error
  return { active: (active.data ?? []) as unknown as DriverRun[], history: (history.data ?? []) as unknown as DriverRun[] }
}

export async function fetchDriverOffers(client: DiaTableClient, driverId: string): Promise<DriverOffer[]> {
  const { data, error } = await client
    .from('delivery_offers')
    .select('id, order_id, distance_km, created_at, order:orders(id, total, delivery_address, customer_name, status, restaurant:restaurants(name, location))')
    .eq('driver_id', driverId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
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

  await table(client, 'delivery_drivers').update({ is_available: false }).eq('id', driver.id)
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

export async function markRunDelivered(client: DiaTableClient, orderId: string): Promise<void> {
  const { error } = await table(client, 'orders').update({ status: 'delivered' }).eq('id', orderId)
  if (error) throw error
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
}

export async function fetchAssignableDrivers(client: DiaTableClient, restaurantId: string): Promise<AssignableDriver[]> {
  const rpc = client as unknown as {
    rpc: (fn: 'assignable_drivers', args: { p_restaurant_id: string }) => PromiseLike<{ data: unknown; error: Error | null }>
  }
  const { data, error } = await rpc.rpc('assignable_drivers', { p_restaurant_id: restaurantId })
  if (error) throw error
  return ((data ?? []) as AssignableDriver[]).map(d => ({ ...d, distance_km: d.distance_km == null ? null : Number(d.distance_km) }))
}

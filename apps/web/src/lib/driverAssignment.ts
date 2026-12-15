import { fetchAssignableDrivers, MAX_ACTIVE_RUNS, type AssignableDriver } from '@diatable/core'
import { supabase, callEdgeFunction } from './supabase'

/**
 * Algorithme d'attribution d'un livreur à une commande.
 *
 * 1. On cherche d'abord les livreurs RATTACHÉS au restaurant qui sont disponibles.
 *    → le plus proche du restaurant (GPS) est assigné directement.
 * 2. Si aucun rattaché n'est disponible, on cherche les livreurs EXTERNES disponibles
 *    et on leur PROPOSE la course (offres). Le premier qui accepte remporte la course.
 * 3. À l'acceptation, on (re)calcule la durée de livraison selon l'état de la commande.
 *
 * Un restaurant qui a ses propres livreurs choisit le groupe (pool) :
 * 'own' = ses livreurs seulement, 'diatable' = offres aux livreurs DiaTable
 * seulement (utile si les siens sont loin ou déjà en course).
 */

type DriverRow = AssignableDriver

export type AssignResult =
  | { method: 'restaurant'; driver: { id: string; full_name: string }; distanceKm: number | null }
  | { method: 'external_offer'; offered: { id: string; full_name: string; distanceKm: number | null }[] }
  | { method: 'none' }

/** Trie une liste de livreurs par proximité du restaurant (les sans-GPS en dernier). */
function sortByProximity(drivers: DriverRow[]): { driver: DriverRow; distanceKm: number | null }[] {
  return drivers
    .map(driver => ({ driver, distanceKm: driver.distance_km }))
    .sort((a, b) => {
      if (a.distanceKm == null) return 1
      if (b.distanceKm == null) return -1
      return a.distanceKm - b.distanceKm
    })
}

/**
 * Lance l'attribution automatique pour une commande.
 * `maxOffers` limite le nombre de livreurs externes sollicités (les plus proches).
 */
export async function autoAssignDriver(
  orderId: string,
  restaurantId: string,
  maxOffers = 5,
  pool?: 'own' | 'diatable',
): Promise<AssignResult> {
  // Tous les livreurs actifs & disponibles, rattachés OU externes. La distance
  // au restaurant est calculée en base : la position exacte des livreurs
  // n'est pas exposée au vendeur.
  const drivers: DriverRow[] = (await fetchAssignableDrivers(supabase, restaurantId))
    .filter(d => d.is_available && !d.is_suspended && (d.active_runs ?? 0) < MAX_ACTIVE_RUNS)

  // ── Étape 1 : livreurs rattachés au restaurant ──────────────────────────────
  const restaurantDrivers = pool === 'diatable' ? [] : drivers.filter(d => d.type === 'restaurant' && d.restaurant_id === restaurantId)
  if (restaurantDrivers.length > 0) {
    const [best] = sortByProximity(restaurantDrivers)
    // ETA calculé AVANT l'assignation pour que la notif client affiche l'heure estimée
    await computeDeliveryDuration(orderId)
    await assignDirect(orderId, best.driver.id, best.driver.full_name)
    return { method: 'restaurant', driver: { id: best.driver.id, full_name: best.driver.full_name }, distanceKm: best.distanceKm }
  }

  if (pool === 'own') return { method: 'none' }

  // ── Étape 2 : proposer aux livreurs externes disponibles ────────────────────
  const externalDrivers = drivers.filter(d => d.type === 'external')
  if (externalDrivers.length > 0) {
    const ranked = sortByProximity(externalDrivers).slice(0, maxOffers)

    // Nettoie les anciennes offres en attente pour cette commande, puis crée les nouvelles
    await (supabase.from('delivery_offers') as any)
      .update({ status: 'expired' })
      .eq('order_id', orderId)
      .eq('status', 'pending')

    const offers = ranked.map(({ driver, distanceKm }) => ({
      order_id:    orderId,
      driver_id:   driver.id,
      status:      'pending',
      distance_km: distanceKm != null ? Number(distanceKm.toFixed(2)) : null,
    }))
    await (supabase.from('delivery_offers') as any).upsert(offers, { onConflict: 'order_id,driver_id' })

    return {
      method: 'external_offer',
      offered: ranked.map(({ driver, distanceKm }) => ({ id: driver.id, full_name: driver.full_name, distanceKm })),
    }
  }

  // ── Étape 3 : aucun livreur disponible ──────────────────────────────────────
  return { method: 'none' }
}

/** Assigne directement un livreur à la commande et le marque occupé. */
async function assignDirect(orderId: string, driverId: string, driverName: string) {
  await (supabase.from('orders') as any)
    .update({ driver_id: driverId, driver_name: driverName })
    .eq('id', orderId)
}

/**
 * Un livreur externe accepte une proposition.
 * Vérifie que la commande n'a pas déjà été prise, assigne, expire les autres offres,
 * puis calcule la durée de livraison.
 */
export async function acceptOffer(offerId: string, orderId: string, driverId: string, driverName: string): Promise<
  | { ok: true }
  | { ok: false; reason: 'already_taken' | 'error' }
> {
  // La commande est-elle déjà attribuée ?
  const { data: order } = await supabase
    .from('orders')
    .select('driver_id')
    .eq('id', orderId)
    .single()

  if (order && (order as { driver_id: string | null }).driver_id) {
    await (supabase.from('delivery_offers') as any)
      .update({ status: 'expired', responded_at: new Date().toISOString() })
      .eq('id', offerId)
    return { ok: false, reason: 'already_taken' }
  }

  // Étape 3 : durée selon l'état de la commande — AVANT l'assignation pour que la
  // notification envoyée au client (trigger sur driver_id) affiche l'heure estimée.
  await computeDeliveryDuration(orderId)

  // Attribution — seulement si la commande est encore libre : deux livreurs
  // qui acceptent en même temps ne peuvent pas l'obtenir tous les deux.
  const { data: claimed, error: claimErr } = await (supabase.from('orders') as any)
    .update({ driver_id: driverId, driver_name: driverName })
    .eq('id', orderId)
    .is('driver_id', null)
    .select('id')
  if (claimErr) return { ok: false, reason: 'error' }
  if (!claimed || claimed.length === 0) {
    await (supabase.from('delivery_offers') as any)
      .update({ status: 'expired', responded_at: new Date().toISOString() })
      .eq('id', offerId)
    return { ok: false, reason: 'already_taken' }
  }

  // Marque cette offre acceptée, les autres expirées
  await (supabase.from('delivery_offers') as any)
    .update({ status: 'accepted', responded_at: new Date().toISOString() })
    .eq('id', offerId)
  await (supabase.from('delivery_offers') as any)
    .update({ status: 'expired' })
    .eq('order_id', orderId)
    .eq('status', 'pending')

  return { ok: true }
}

/** Un livreur externe refuse une proposition. */
export async function declineOffer(offerId: string): Promise<void> {
  await (supabase.from('delivery_offers') as any)
    .update({ status: 'declined', responded_at: new Date().toISOString() })
    .eq('id', offerId)
}

/**
 * (Re)calcule la durée estimée de livraison via la fonction edge `estimate-delivery`,
 * qui tient compte de l'état de la commande (prépa restante + trajet avec trafic).
 * Échoue silencieusement si les coordonnées manquent — l'attribution reste valide.
 */
export async function computeDeliveryDuration(orderId: string): Promise<void> {
  try {
    await callEdgeFunction('estimate-delivery', { order_id: orderId })
  } catch {
    /* estimation best-effort */
  }
}

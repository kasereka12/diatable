/**
 * Live arrival time of an order (owner request 2026-12-15): it starts at the
 * time promised when the order was placed, and moves later as soon as a
 * step runs late (the table accepts late, the kitchen overruns, the order
 * waits for its driver, the ride takes longer). It never moves earlier than
 * the promise, so the customer is not told "earlier" and then "later".
 *
 * Steps and their times: created_at → confirmed_at (accepted) → ready_at →
 * picked_up_at → delivered_at (migrations 20261211, 20261219, 20261234).
 */

/** Minutes added each time a step is already over its expected end. */
export const LATE_STEP_MIN = 5
/** Above this many minutes past the promise, the order is shown as late. */
export const LATE_SHOWN_MIN = 5
/** Ride time assumed when the order does not say (older orders). */
const DEFAULT_RIDE_MIN = 15

export interface EtaOrder {
  status: string
  delivery_mode?: string | null
  created_at: string
  scheduled_for?: string | null
  /** Minutes promised at checkout: preparation + ride (preparation only for pick-up). */
  estimated_time?: number | null
  /** Preparation promised at checkout. */
  estimated_prep_min?: number | null
  /** Arrival computed with live traffic (estimate-delivery), when known. */
  estimated_delivery_at?: string | null
  confirmed_at?: string | null
  ready_at?: string | null
  picked_up_at?: string | null
  delivered_at?: string | null
}

export interface LiveEta {
  /** When the order should now arrive (or be ready, for pick-up). */
  at: Date
  /** What was promised. */
  promised: Date
  /** Minutes past the promise (0 when on time). */
  lateMin: number
  /** True when lateMin reaches LATE_SHOWN_MIN. */
  late: boolean
}

const MIN = 60_000
const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : null)

export function liveEta(o: EtaOrder, now: Date = new Date()): LiveEta | null {
  if (o.status === 'delivered' || o.status === 'cancelled') return null
  const pickup = o.delivery_mode === 'pickup'
  const t = now.getTime()
  const created = new Date(o.created_at).getTime()

  const total = o.estimated_time ?? null
  const prep = o.estimated_prep_min ?? (pickup ? total : null)
  const ride = pickup ? 0 : total != null && prep != null ? Math.max(0, total - prep) : DEFAULT_RIDE_MIN

  const scheduled = time(o.scheduled_for)
  const promised = scheduled
    ?? time(o.estimated_delivery_at)
    ?? (total != null ? created + total * MIN : null)
  if (promised == null) return null

  // Earliest arrival given where the order is now.
  let expected: number
  const pickedUp = time(o.picked_up_at)
  const ready = time(o.ready_at) ?? (o.status === 'ready' ? t : null)
  if (pickedUp != null && !pickup) {
    // On its way: the ride from the pick-up; once over, a few more minutes.
    expected = pickedUp + ride * MIN
    if (t >= expected) expected = t + LATE_STEP_MIN * MIN
  } else if (ready != null) {
    // Ready: for delivery, a driver still has to collect it and ride.
    expected = pickup ? ready : Math.max(ready, t) + ride * MIN
  } else {
    // In the kitchen (or not accepted yet).
    const prepMin = prep ?? Math.max(0, (total ?? 0) - ride)
    const start = scheduled != null
      ? Math.max(scheduled - (prepMin + ride) * MIN, time(o.confirmed_at) ?? created)
      : time(o.confirmed_at) ?? Math.max(created, o.status === 'pending' ? t : created)
    let readyBy = start + prepMin * MIN
    if (t >= readyBy) readyBy = t + LATE_STEP_MIN * MIN
    expected = readyBy + ride * MIN
  }

  const at = Math.max(promised, expected)
  const lateMin = Math.max(0, Math.round((at - promised) / MIN))
  return { at: new Date(at), promised: new Date(promised), lateMin, late: lateMin >= LATE_SHOWN_MIN }
}

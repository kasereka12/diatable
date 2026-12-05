import type { Order, OrderStatus } from '@diatable/core'

/** Progress steps shown in the confirmation and the live bar. */
export const ETA_STEPS: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'delivered']

/** How many steps are done (1 = received). */
export function stepsDone(status: OrderStatus): number {
  return Math.max(1, ETA_STEPS.indexOf(status) + 1)
}

/**
 * When the order should arrive: the chosen slot for an order for later, the
 * estimate computed with the driver, or order time + estimated minutes.
 */
export function orderEta(o: Pick<Order, 'scheduled_for' | 'estimated_delivery_at' | 'estimated_time' | 'created_at'>): Date | null {
  if (o.scheduled_for) return new Date(o.scheduled_for)
  if (o.estimated_delivery_at) return new Date(o.estimated_delivery_at)
  if (o.estimated_time) return new Date(new Date(o.created_at).getTime() + o.estimated_time * 60_000)
  return null
}

/** Translation key for the live step label. */
export function stepKey(status: OrderStatus, pickup: boolean): string {
  switch (status) {
    case 'pending': return 'mobile.orders.step_received'
    case 'confirmed': return 'mobile.orders.step_confirmed'
    case 'preparing': return 'mobile.orders.step_preparing'
    case 'ready': return pickup ? 'mobile.orders.step_ready_pickup' : 'mobile.orders.step_ready_delivery'
    default: return 'mobile.orders.step_received'
  }
}

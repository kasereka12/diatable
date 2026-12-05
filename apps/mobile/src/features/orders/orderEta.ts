import { customerStep, customerStepIndex, customerSteps, type Order } from '@diatable/core'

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

type StepOrder = Pick<Order, 'status' | 'delivery_mode'> & { picked_up_at?: string | null }

/** Steps of the order (the progress bars). */
export function orderSteps(o: StepOrder) {
  return customerSteps(o)
}

/** How many steps are done, counting the current one. */
export function stepsDone(o: StepOrder): number {
  return customerStepIndex(o)
}

/** Translation key of the current step ("En attente de récupération", "En route"…). */
export function stepKey(o: StepOrder): string {
  return `mobile.orders.step_${customerStep(o)}`
}

// Steps the customer sees while an order is in progress.
//
// Delivery: Reçue → Confirmée → En préparation → En attente de récupération
//           → En route (driver picked it up) → Livrée.
// Pickup:   Reçue → Confirmée → En préparation → Prête à retirer → Récupérée.

export type CustomerStep = 'received' | 'confirmed' | 'preparing' | 'waiting_pickup' | 'on_the_way' | 'ready_pickup'

interface StepInput {
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled'
  delivery_mode: 'delivery' | 'pickup'
  picked_up_at?: string | null
}

/** Ordered steps of this order (before "delivered"). */
export function customerSteps(o: Pick<StepInput, 'delivery_mode'>): CustomerStep[] {
  return o.delivery_mode === 'pickup'
    ? ['received', 'confirmed', 'preparing', 'ready_pickup']
    : ['received', 'confirmed', 'preparing', 'waiting_pickup', 'on_the_way']
}

/** The step the order is at now. */
export function customerStep(o: StepInput): CustomerStep {
  switch (o.status) {
    case 'pending': return 'received'
    case 'confirmed': return 'confirmed'
    case 'preparing': return 'preparing'
    default:
      if (o.delivery_mode === 'pickup') return 'ready_pickup'
      return o.picked_up_at ? 'on_the_way' : 'waiting_pickup'
  }
}

/** How many steps are done, counting the current one (1 = received). */
export function customerStepIndex(o: StepInput): number {
  return customerSteps(o).indexOf(customerStep(o)) + 1
}

import type { DiaTableClient } from './client'
import type { Order } from '../types/supabase'

export type OrderStatus = Order['status']

/** A customer's order with what the list needs: the table and the dishes. */
export interface MyOrder extends Order {
  restaurants: { name: string; image_url: string | null } | null
  order_items: { name: string; quantity: number }[]
}

/** Still moving: received, confirmed, being prepared, ready / on its way. */
export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

export function isOrderActive(status: OrderStatus): boolean {
  return ACTIVE_ORDER_STATUSES.includes(status)
}

/** The signed-in customer's orders, newest first (RLS: customer_id = auth.uid()). */
export async function fetchMyOrders(client: DiaTableClient, userId: string): Promise<MyOrder[]> {
  const { data, error } = await client
    .from('orders')
    .select('*, restaurants(name, image_url), order_items(name, quantity)')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return (data ?? []) as unknown as MyOrder[]
}

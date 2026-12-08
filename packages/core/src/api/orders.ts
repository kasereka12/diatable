import type { DiaTableClient } from './client'
import type { Order, OrderItemOption } from '../types/supabase'

export type OrderStatus = Order['status']

/** A customer's order with what the list needs: the table and the dishes. */
export interface MyOrder extends Order {
  restaurants: { id?: string; name: string; image_url: string | null; cuisine?: string | null; cuisine_label?: string | null; flag?: string | null } | null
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
    .select('*, restaurants(id, name, image_url, cuisine, cuisine_label, flag), order_items(name, quantity)')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return (data ?? []) as unknown as MyOrder[]
}

/** One order with everything its detail screen shows. */
export interface OrderDetail extends Order {
  restaurants: { id: string; name: string; image_url: string | null; owner_id: string | null } | null
  order_items: { id: string; menu_item_id: string | null; name: string; quantity: number; price: number; options: OrderItemOption[] | null; notes: string | null }[]
}

/** Customer can cancel only before the table starts preparing (RLS policy "Client peut annuler sa commande"). */
export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = ['pending', 'confirmed']

export async function fetchOrder(client: DiaTableClient, orderId: string): Promise<OrderDetail | null> {
  const { data, error } = await client
    .from('orders')
    .select('*, restaurants(id, name, image_url, owner_id), order_items(id, menu_item_id, name, quantity, price, options, notes)')
    .eq('id', orderId)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as OrderDetail | null) ?? null
}

/** Cancels the customer's own order. Fails (no row updated) once preparation started. */
export async function cancelOrder(client: DiaTableClient, orderId: string): Promise<void> {
  const orders = client.from('orders') as unknown as {
    update: (row: { status: 'cancelled' }) => { eq: (c: string, v: string) => { select: (c: string) => PromiseLike<{ data: { id: string }[] | null; error: Error | null }> } }
  }
  const { data, error } = await orders.update({ status: 'cancelled' }).eq('id', orderId).select('id')
  if (error) throw error
  // RLS filters the row out instead of raising when the status no longer allows it.
  if (!data || data.length === 0) throw new Error('not_cancellable')
}

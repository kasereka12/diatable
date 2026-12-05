import type { DiaTableClient } from './client'

// Weekly rendezvous ("Thiéboudienne du vendredi") and limited portions
// (migration 20261215). Portions left are counted server-side for today in
// Casablanca, including orders scheduled for today.

export interface RendezvousDish {
  id: string
  name: string
  price: number
  promo_price: number | null
  image_url: string | null
  weekly_day: number
  daily_portions: number | null
  restaurant: { id: string; name: string; image_url: string | null; is_active: boolean } | null
}

/** Portions left today, by dish id (only dishes with a daily limit appear). */
export async function fetchPortionsLeft(client: DiaTableClient, itemIds: string[]): Promise<Record<string, number>> {
  if (itemIds.length === 0) return {}
  const rpcClient = client as unknown as { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: Error | null }> }
  const { data, error } = await rpcClient.rpc('dish_portions_left', { p_item_ids: itemIds })
  if (error) throw error
  const out: Record<string, number> = {}
  for (const row of (data ?? []) as { menu_item_id: string; portions_left: number }[]) out[row.menu_item_id] = row.portions_left
  return out
}

/** The dishes whose day is today (0 = Sunday), from active tables. */
export async function fetchTodayRendezvous(client: DiaTableClient, weekday: number): Promise<RendezvousDish[]> {
  const { data, error } = await client
    .from('menu_items')
    .select('id, name, price, promo_price, image_url, weekly_day, daily_portions, restaurant:restaurants(id, name, image_url, is_active)')
    .eq('weekly_day' as never, weekday as never)
    .eq('is_available', true)
    .limit(20)
  if (error) throw error
  return ((data ?? []) as unknown as RendezvousDish[]).filter(d => d.restaurant?.is_active)
}

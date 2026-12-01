import type { DiaTableClient } from './client'
import type { RestaurantWithPlan } from '../types/supabase'

// Favourite tables, stored in restaurant_likes (RLS: anyone reads, a user
// inserts / deletes only their own rows). Same table the web's heart uses.

type LikesWrite = {
  insert: (row: { restaurant_id: string; user_id: string }) => PromiseLike<{ error: Error | null }>
  delete: () => { eq: (c: string, v: string) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> } }
}

/** Ids of the tables this user liked. */
export async function fetchFavoriteIds(client: DiaTableClient, userId: string): Promise<string[]> {
  const { data, error } = await client
    .from('restaurant_likes')
    .select('restaurant_id')
    .eq('user_id', userId)
  if (error) throw error
  return ((data ?? []) as { restaurant_id: string | null }[]).map(r => r.restaurant_id).filter((id): id is string => !!id)
}

/** The liked tables as listing rows (rating, plan…), active ones only. */
export async function fetchFavoriteRestaurants(client: DiaTableClient, userId: string): Promise<RestaurantWithPlan[]> {
  const ids = await fetchFavoriteIds(client, userId)
  if (ids.length === 0) return []
  const { data, error } = await client.from('restaurant_listings').select('*').in('id', ids)
  if (error) throw error
  return (data ?? []) as unknown as RestaurantWithPlan[]
}

/** Adds or removes a table from the user's favourites. */
export async function setFavorite(client: DiaTableClient, userId: string, restaurantId: string, liked: boolean): Promise<void> {
  // The hand-written Database type lacks the Relationships newer supabase-js
  // expects, so writes are typed `never`; the web casts the same way.
  const likes = client.from('restaurant_likes') as unknown as LikesWrite
  const { error } = liked
    ? await likes.insert({ restaurant_id: restaurantId, user_id: userId })
    : await likes.delete().eq('user_id', userId).eq('restaurant_id', restaurantId)
  if (error) throw error
}

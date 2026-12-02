import type { DiaTableClient } from './client'
import type { Review } from '../types/supabase'

// A customer's own review of a table, same rules as the web page
// (RLS: anyone reads, the author inserts / updates / deletes their own).
// The vendeurs_stats view recomputes the rating and count.

export const REVIEW_TEXT_MAX = 1000

type ReviewWrites = {
  insert: (row: Record<string, unknown>) => PromiseLike<{ error: Error | null }>
  update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> }
}
const reviews = (client: DiaTableClient) => client.from('reviews') as unknown as ReviewWrites

export async function fetchMyReview(client: DiaTableClient, restaurantId: string, userId: string): Promise<Review | null> {
  const { data, error } = await client
    .from('reviews')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as Review | null) ?? null
}

/** Creates the review, or updates it when `existingId` is given. */
export async function saveReview(
  client: DiaTableClient,
  input: { restaurantId: string; userId: string; rating: number; text: string; existingId?: string | null },
): Promise<void> {
  const rating = Math.round(input.rating)
  if (rating < 1 || rating > 5) throw new Error('rating')
  const text = input.text.trim().slice(0, REVIEW_TEXT_MAX) || null
  const { error } = input.existingId
    ? await reviews(client).update({ rating, text }).eq('id', input.existingId)
    : await reviews(client).insert({ restaurant_id: input.restaurantId, user_id: input.userId, rating, text })
  if (error) throw error
}

export async function deleteReview(client: DiaTableClient, reviewId: string): Promise<void> {
  const { error } = await client.from('reviews').delete().eq('id', reviewId)
  if (error) throw error
}

/** Counts a page view for the vendor's stats (insert-only table, open policy). Best effort. */
export async function logRestaurantView(client: DiaTableClient, restaurantId: string): Promise<void> {
  const views = client.from('restaurant_views') as unknown as ReviewWrites
  await views.insert({ restaurant_id: restaurantId })
}

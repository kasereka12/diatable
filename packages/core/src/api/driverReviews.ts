import type { DiaTableClient } from './client'

// Ratings of the delivery (not of the restaurant): one per delivered order,
// by its customer. Read by the customer, the rated driver and the admins.

export const DRIVER_REVIEW_TAGS = ['on_time', 'friendly', 'careful', 'late', 'damaged', 'rude'] as const
export type DriverReviewTag = (typeof DRIVER_REVIEW_TAGS)[number]
/** Tags that praise (shown first); the others report a problem. */
export const POSITIVE_DRIVER_TAGS: readonly DriverReviewTag[] = ['on_time', 'friendly', 'careful']
export const DRIVER_REVIEW_COMMENT_MAX = 500

export interface DriverReview {
  order_id: string
  driver_id: string
  customer_id: string
  rating: number
  tags: DriverReviewTag[]
  comment: string | null
  created_at: string
}

type Table = {
  select: (c: string) => {
    eq: (c: string, v: string) => {
      maybeSingle: () => PromiseLike<{ data: unknown; error: Error | null }>
      order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => PromiseLike<{ data: unknown; error: Error | null }> }
    }
  }
  upsert: (row: Record<string, unknown>, o: { onConflict: string }) => PromiseLike<{ error: Error | null }>
}
const table = (client: DiaTableClient) => client.from('driver_reviews' as never) as unknown as Table

export async function fetchMyDriverReview(client: DiaTableClient, orderId: string): Promise<DriverReview | null> {
  const { data, error } = await table(client).select('*').eq('order_id', orderId).maybeSingle()
  if (error) throw error
  return (data as DriverReview | null) ?? null
}

export async function saveDriverReview(
  client: DiaTableClient,
  input: { orderId: string; driverId: string; customerId: string; rating: number; tags: DriverReviewTag[]; comment: string },
): Promise<void> {
  const { error } = await table(client).upsert({
    order_id: input.orderId,
    driver_id: input.driverId,
    customer_id: input.customerId,
    rating: input.rating,
    tags: input.tags,
    comment: input.comment.trim().slice(0, DRIVER_REVIEW_COMMENT_MAX) || null,
  }, { onConflict: 'order_id' })
  if (error) throw error
}

export interface DriverRatingSummary {
  count: number
  average: number | null
  /** How many times each tag was given. */
  tags: Partial<Record<DriverReviewTag, number>>
}

/** The driver's own ratings (last 200), summarised. */
export async function fetchDriverRatingSummary(client: DiaTableClient, driverId: string): Promise<DriverRatingSummary> {
  const { data, error } = await table(client).select('rating, tags').eq('driver_id', driverId).order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  const rows = (data ?? []) as { rating: number; tags: DriverReviewTag[] }[]
  const tags: Partial<Record<DriverReviewTag, number>> = {}
  for (const r of rows) for (const t of r.tags ?? []) tags[t] = (tags[t] ?? 0) + 1
  return {
    count: rows.length,
    average: rows.length ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 10) / 10 : null,
    tags,
  }
}

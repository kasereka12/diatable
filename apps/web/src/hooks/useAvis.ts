import { dateLocale } from '../lib/locale'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchAvis, queryKeys, AVIS_PAGE_SIZE, type ReviewWithAuthor } from '@diatable/core'
import { supabase } from '../lib/supabase'

export { AVIS_PAGE_SIZE }

/** A review with its display date, formatted on the web side (core returns the raw ISO date). */
export interface ReviewWithDate extends ReviewWithAuthor {
  date: string
}

/** Same format the reviews have always used on the site: "12 mars 2026". */
export function formatReviewDate(iso: string): string {
  return new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' })
}

export function useAvis(restaurantId: string | null | undefined, page = 0, pageSize = AVIS_PAGE_SIZE) {
  return useQuery({
    queryKey: [...queryKeys.vendeurAvis(restaurantId, page), pageSize],
    queryFn:  async () => {
      const result = await fetchAvis(supabase, restaurantId as string, page, pageSize)
      return {
        ...result,
        data: result.data.map((review): ReviewWithDate => ({ ...review, date: formatReviewDate(review.created_at) })),
      }
    },
    enabled:  !!restaurantId,
    placeholderData: keepPreviousData,
  })
}

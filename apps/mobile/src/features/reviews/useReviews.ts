import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AVIS_PAGE_SIZE, deleteReview, fetchAvis, fetchMyReview, queryKeys, saveReview } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'

/** A table's reviews, newest first, loaded page by page. */
export function useReviews(restaurantId: string) {
  return useInfiniteQuery({
    queryKey: [...queryKeys.vendeurAvisAll(restaurantId), 'infinite'],
    queryFn: ({ pageParam }) => fetchAvis(supabase, restaurantId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (pages.length * AVIS_PAGE_SIZE < last.count ? pages.length : undefined),
    enabled: !!restaurantId,
  })
}

/** The signed-in user's review of this table (if any), plus save / delete. */
export function useMyReview(restaurantId: string) {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id

  const review = useQuery({
    queryKey: queryKeys.myReview(restaurantId, userId),
    queryFn: () => fetchMyReview(supabase, restaurantId, userId as string),
    enabled: !!userId && !!restaurantId,
  })

  // Reviews list, the user's own review, and the rating shown in the header / Home.
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.vendeurAvisAll(restaurantId) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.vendeurListing(restaurantId) }),
    queryClient.invalidateQueries({ queryKey: ['restaurant-listings'] }),
  ])

  const save = useMutation({
    mutationFn: ({ rating, text }: { rating: number; text: string }) =>
      saveReview(supabase, { restaurantId, userId: userId as string, rating, text, existingId: review.data?.id }),
    onSuccess: refresh,
  })

  const remove = useMutation({
    mutationFn: () => deleteReview(supabase, review.data?.id as string),
    onSuccess: refresh,
  })

  return { signedIn: !!userId, userId, review, save, remove }
}

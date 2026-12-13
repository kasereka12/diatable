import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchFavoriteIds, fetchFavoriteRestaurants, queryKeys, setFavorite } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { toastActionFailed } from '@/lib/actionFailed'
import { supabase } from '@/lib/supabase'

/** Key + fetcher, shared with the tab prefetch (client layout). */
export const favoriteIdsQuery = (userId: string | undefined) => ({
  queryKey: queryKeys.favoriteIds(userId),
  queryFn: () => fetchFavoriteIds(supabase, userId as string),
})

/** Liked table ids for the signed-in user, plus a toggle with an optimistic update. */
export function useFavoriteIds() {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id
  const key = queryKeys.favoriteIds(userId)

  const ids = useQuery({
    ...favoriteIdsQuery(userId),
    enabled: !!userId,
  })

  const toggle = useMutation({
    mutationFn: ({ restaurantId, liked }: { restaurantId: string; liked: boolean }) =>
      setFavorite(supabase, userId as string, restaurantId, liked),
    onMutate: async ({ restaurantId, liked }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<string[]>(key)
      queryClient.setQueryData<string[]>(key, (old = []) =>
        liked ? [...new Set([...old, restaurantId])] : old.filter(id => id !== restaurantId))
      return { previous }
    },
    // Put the heart back as it was if the write failed.
    onError: (_e, _v, ctx) => { queryClient.setQueryData(key, ctx?.previous); toastActionFailed() },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.favorites(userId) }),
  })

  return {
    signedIn: !!userId,
    count: ids.data?.length ?? 0,
    isFavorite: (restaurantId: string) => !!ids.data?.includes(restaurantId),
    toggle: (restaurantId: string) =>
      toggle.mutate({ restaurantId, liked: !ids.data?.includes(restaurantId) }),
  }
}

/** The liked tables themselves, for the Favourites screen. */
export function useFavoriteRestaurants() {
  const { session } = useSession()
  const userId = session?.user.id
  return useQuery({
    queryKey: queryKeys.favorites(userId),
    queryFn: () => fetchFavoriteRestaurants(supabase, userId as string),
    enabled: !!userId,
  })
}

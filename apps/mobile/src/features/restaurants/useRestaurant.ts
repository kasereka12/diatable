import { useMemo } from 'react'
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import {
  fetchRestaurantListing,
  fetchVendeurDetail,
  groupMenuByCategory,
  queryKeys,
  type MenuItem,
  type RestaurantWithPlan,
} from '@diatable/core'
import { supabase } from '@/lib/supabase'

type ListingPage = { data: RestaurantWithPlan[]; count: number }

/** The listing row already loaded by Home, if any: the header shows instantly. */
function useCachedListing(id: string): RestaurantWithPlan | undefined {
  const queryClient = useQueryClient()
  return useMemo(() => {
    for (const [, data] of queryClient.getQueriesData<InfiniteData<ListingPage>>({ queryKey: ['restaurant-listings'] })) {
      const hit = data?.pages?.flatMap(p => p.data).find(r => r.id === id)
      if (hit) return hit
    }
    return undefined
  }, [queryClient, id])
}

/**
 * A table's page: restaurant + available menu (core fetchVendeurDetail) and
 * its listing row (rating, reviews, plan from the restaurant_listings view;
 * the restaurants table's own rating columns are legacy and empty).
 */
export function useRestaurant(id: string) {
  const cached = useCachedListing(id)

  const listing = useQuery({
    queryKey: queryKeys.vendeurListing(id),
    queryFn: () => fetchRestaurantListing(supabase, id),
    initialData: cached,
    enabled: !!id,
  })
  const detail = useQuery({
    queryKey: queryKeys.vendeurDetail(id),
    queryFn: () => fetchVendeurDetail(supabase, id),
    enabled: !!id,
  })

  const sections = useMemo(() => {
    const grouped = groupMenuByCategory((detail.data?.menu_items ?? []) as MenuItem[])
    return Object.entries(grouped).map(([title, items]) => ({ title, items }))
  }, [detail.data])

  return {
    /** Header data: listing row first (correct rating), detail as fallback. */
    restaurant: listing.data ?? (detail.data ? { ...detail.data, plan: 'free' as const } : undefined),
    sections,
    isMenuPending: detail.isPending,
    isError: detail.isError && !detail.data,
    refetch: () => Promise.all([listing.refetch(), detail.refetch()]),
    isRefetching: detail.isRefetching,
  }
}

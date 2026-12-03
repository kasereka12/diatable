import { useInfiniteQuery } from '@tanstack/react-query'
import {
  fetchRestaurantListings,
  queryKeys,
  RESTAURANT_LISTINGS_PAGE_SIZE,
  type RestaurantListingsFilters,
  type RestaurantWithPlan,
} from '@diatable/core'
import { supabase } from '../../lib/supabase'

type Page = { data: RestaurantWithPlan[]; count: number }

/** Paged table listings; the hero and the home grid share the unfiltered cache. */
export function useListings(filters: RestaurantListingsFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.restaurantListingsInfinite(filters),
    queryFn: ({ pageParam }) => fetchRestaurantListings(supabase, filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last: Page, all: Page[]) => (all.length * RESTAURANT_LISTINGS_PAGE_SIZE < last.count ? all.length : undefined),
  })
}

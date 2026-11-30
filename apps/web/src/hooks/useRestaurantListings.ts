import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  fetchRestaurantListings,
  queryKeys,
  RESTAURANT_LISTINGS_PAGE_SIZE,
  type RestaurantListingsFilters,
} from '@diatable/core'
import { supabase } from '../lib/supabase'

export const PAGE_SIZE = RESTAURANT_LISTINGS_PAGE_SIZE
export type { RestaurantListingsFilters }

export function useRestaurantListings(filters: RestaurantListingsFilters, page: number) {
  return useQuery({
    queryKey: queryKeys.restaurantListings(filters, page),
    queryFn: () => fetchRestaurantListings(supabase, filters, page),
    // Keeps the previous page's rows on screen while the next page loads,
    // instead of flashing back to a loading skeleton on every click.
    placeholderData: keepPreviousData,
  })
}

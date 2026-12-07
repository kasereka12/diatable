import { useMemo } from 'react'
import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import {
  DEFAULT_CITY,
  fetchRestaurantListings,
  queryKeys,
  RESTAURANT_LISTINGS_PAGE_SIZE,
  type ListingSort,
  type RestaurantListingsFilters,
  type RestaurantWithPlan,
} from '@diatable/core'
import { supabase } from '@/lib/supabase'
import { cleanCuisineLabel } from './format'

type Page = { data: RestaurantWithPlan[]; count: number }
export type TypeFilter = 'all' | 'homecook'

export interface FeedFilters {
  type: TypeFilter
  cuisine: string | null
  search: string
  sort: ListingSort
  promo: boolean
  /** Rated 4.5 or more. */
  topRated: boolean
}

/** "Top rated" chip: tables rated at least this. */
export const TOP_RATED_MIN = 4.5

export interface CuisineOption {
  value: string
  label: string
  /** Photo of a table of this cuisine, for the bubble. */
  image: string | null
}

function useListings(filters: RestaurantListingsFilters, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.restaurantListingsInfinite(filters),
    queryFn: ({ pageParam }) => fetchRestaurantListings(supabase, filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last: Page, all: Page[]) =>
      all.length * RESTAURANT_LISTINGS_PAGE_SIZE < last.count ? all.length : undefined,
    enabled,
  })
}

const flatten = (data: InfiniteData<Page> | undefined) => data?.pages.flatMap(p => p.data) ?? []

/**
 * Home data. Two infinite queries on the restaurant_listings view (core's
 * fetchRestaurantListings, 24 per page):
 * - base: every table, always loaded. It also feeds the cuisine bubbles, so the bar
 *   stays put while a filter is active;
 * - filtered: only while Home Chef, a cuisine or a search is active.
 * With no filter there is a single request.
 */
export function useRestaurantFeed(filters: FeedFilters) {
  const type = filters.type === 'all' ? undefined : filters.type
  // Casablanca only for now (DEFAULT_CITY, core serviceArea).
  const baseFilters: RestaurantListingsFilters = { city: DEFAULT_CITY }
  const search = filters.search.trim()
  const isFiltered = !!type || !!filters.cuisine || search.length > 0 || filters.promo || filters.topRated || filters.sort !== 'recommended'
  const listFilters: RestaurantListingsFilters = {
    city: DEFAULT_CITY,
    type,
    cuisine: filters.cuisine ?? undefined,
    search: search || undefined,
    promo: filters.promo || undefined,
    minRating: filters.topRated ? TOP_RATED_MIN : undefined,
    sort: filters.sort === 'recommended' ? undefined : filters.sort,
  }

  const base = useListings(baseFilters, true)
  const filtered = useListings(listFilters, isFiltered)
  const list = isFiltered ? filtered : base

  const baseItems = useMemo(() => flatten(base.data), [base.data])
  const items = useMemo(() => flatten(list.data), [list.data])

  const cuisines = useMemo<CuisineOption[]>(() => {
    const counts = new Map<string, CuisineOption & { n: number }>()
    for (const r of baseItems) {
      if (!r.cuisine) continue
      const entry = counts.get(r.cuisine) ?? { value: r.cuisine, label: cleanCuisineLabel(r.cuisine_label), image: null, n: 0 }
      entry.n += 1
      entry.image ??= r.image_url
      counts.set(r.cuisine, entry)
    }
    return [...counts.values()].sort((a, b) => b.n - a.n).map(({ value, label, image }) => ({ value, label, image }))
  }, [baseItems])


  return {
    items,
    cuisines,
    isFiltered,
    /** First load of the visible list, nothing to show yet. */
    isPending: list.isPending,
    /** Failed and nothing cached to show. */
    isError: list.isError && items.length === 0,
    /** Failed to refresh, but cached tables are still shown. */
    isStale: list.isError && items.length > 0,
    hasNextPage: list.hasNextPage,
    isFetchingNextPage: list.isFetchingNextPage,
    nextPageError: list.isFetchNextPageError,
    fetchNextPage: () => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage() },
    isRefetching: list.isRefetching && !list.isFetchingNextPage,
    refetch: async () => {
      await Promise.all([base.refetch(), isFiltered ? filtered.refetch() : null])
    },
  }
}

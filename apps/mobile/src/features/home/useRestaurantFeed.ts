import { useMemo } from 'react'
import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import {
  fetchRestaurantListings,
  queryKeys,
  RESTAURANT_LISTINGS_PAGE_SIZE,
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
}

export interface CuisineOption {
  value: string
  label: string
  /** Photo of a table of this cuisine, for the bubble. */
  image: string | null
}

const FEATURED_MAX = 8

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
 * - base: every table, always loaded. It also feeds the cuisine bubbles and
 *   the Popular rail, so they stay put while a filter is active;
 * - filtered: only while Home-made, a cuisine or a search is active.
 * With no filter there is a single request.
 */
export function useRestaurantFeed(filters: FeedFilters) {
  const type = filters.type === 'all' ? undefined : filters.type
  const baseFilters: RestaurantListingsFilters = {}
  const search = filters.search.trim()
  const isFiltered = !!type || !!filters.cuisine || search.length > 0
  const listFilters: RestaurantListingsFilters = {
    type,
    cuisine: filters.cuisine ?? undefined,
    search: search || undefined,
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

  const featured = useMemo(
    () => baseItems.filter(r => r.is_home_featured || r.plan === 'premium').slice(0, FEATURED_MAX),
    [baseItems],
  )

  return {
    items,
    featured: isFiltered ? [] : featured,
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

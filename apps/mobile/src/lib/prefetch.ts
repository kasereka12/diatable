import { useEffect } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { Image } from 'expo-image'
import type { FetchQueryOptions } from '@tanstack/react-query'
import { fetchRestaurantListing, fetchVendeurDetail, queryKeys } from '@diatable/core'
import { queryClient } from './queryClient'
import { supabase } from './supabase'

/**
 * Prefetching: loads what the user will most likely open next, so the screen
 * shows at once. It never competes with what is on screen and stays polite
 * on a weak connection:
 * - nothing offline, on 2G/3G, or when the network is unknown;
 * - only once the current screen has rendered (a pause, then an idle moment);
 * - prefetchQuery skips data that is still fresh in the cache.
 */
async function networkAllowsPrefetch(): Promise<boolean> {
  const state = await NetInfo.fetch()
  if (state.isConnected !== true || state.isInternetReachable === false) return false
  if (state.type === 'cellular') {
    const generation = state.details?.cellularGeneration
    if (generation === '2g' || generation === '3g') return false
  }
  return true
}

const SETTLE_MS = 1500

/**
 * Loads the other tabs' data once the current screen is shown. `queries` is
 * rebuilt on every render: only its keys (joined) restart the effect.
 */
export function usePrefetchQueries(queries: (FetchQueryOptions | false | null | undefined)[]): void {
  const list = queries.filter((q): q is FetchQueryOptions => !!q)
  const signature = JSON.stringify(list.map(q => q.queryKey))

  useEffect(() => {
    if (list.length === 0) return
    let cancelled = false
    const timer = setTimeout(() => {
      requestIdleCallback(async () => {
        if (cancelled || !(await networkAllowsPrefetch())) return
        for (const q of list) {
          if (cancelled) return
          // One at a time: a weak connection is never flooded.
          await queryClient.prefetchQuery(q)
        }
      })
    }, SETTLE_MS)
    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts only when the keys change
  }, [signature])
}

/** Dish photos warmed up when a table is about to open (the first ones of its menu). */
const DISH_PHOTOS = 8
const warming = new Set<string>()

/**
 * Called when a finger touches a table's card: its page (header + menu) starts
 * loading before the tap is released, then the first dish photos.
 */
export function prefetchRestaurant(id: string): void {
  if (!id || warming.has(id)) return
  warming.add(id)
  void (async () => {
    try {
      if (!(await networkAllowsPrefetch())) return
      void queryClient.prefetchQuery({ queryKey: queryKeys.vendeurListing(id), queryFn: () => fetchRestaurantListing(supabase, id) })
      const detail = await queryClient.fetchQuery({ queryKey: queryKeys.vendeurDetail(id), queryFn: () => fetchVendeurDetail(supabase, id) })
      const photos = (detail.menu_items ?? [])
        .filter(m => m.is_available && m.image_url)
        .slice(0, DISH_PHOTOS)
        .map(m => m.image_url as string)
      if (photos.length) void Image.prefetch(photos, 'disk')
    } catch {
      // A prefetch failing changes nothing: the page loads normally.
    } finally {
      // Allowed again later (the cache decides what is still fresh).
      setTimeout(() => warming.delete(id), 60_000)
    }
  })()
}

import { useEffect } from 'react'
import { fetchVendeurDetail, queryKeys } from '@diatable/core'
import { useAuth } from '../context/AuthContext'
import { pageChunks, type PageChunk } from './pageChunks'
import { queryClient } from './queryClient'
import { supabase } from './supabase'

/**
 * Prefetching: loads what the visitor will most likely open next, so the page
 * shows at once. Polite on a weak connection: nothing offline, with "Save
 * data" on, or on 2G/3G (Network Information API, when the browser has it).
 */
type NetworkInformation = { saveData?: boolean; effectiveType?: string }

function networkAllowsPrefetch(): boolean {
  if (typeof navigator === 'undefined' || !navigator.onLine) return false
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
  if (connection?.saveData) return false
  return !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
}

/** Runs once the browser is idle (after the current page has rendered). */
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 4000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(run, 1500)
  return () => window.clearTimeout(id)
}

/** A table's page (restaurant + menu); fresh cache is not fetched again. */
export function prefetchRestaurant(id: string): void {
  if (!id || !networkAllowsPrefetch()) return
  void queryClient.prefetchQuery({
    queryKey: queryKeys.vendeurDetail(id),
    queryFn:  () => fetchVendeurDetail(supabase, id),
  })
}

/**
 * Spread on a link to a table: starts loading its page when the mouse comes
 * over it, a finger touches it (phones) or the keyboard focuses it.
 */
export function restaurantPrefetchProps(id: string) {
  const start = () => prefetchRestaurant(id)
  return { onMouseEnter: start, onTouchStart: start, onFocus: start }
}

/** Pages each kind of account opens next: their code is fetched while idle. */
function nextPages(role: string | undefined, signedIn: boolean): PageChunk[] {
  if (!signedIn) return []
  switch (role) {
    case 'vendor': return ['vendorDashboard', 'messages']
    case 'driver': return ['driverDashboard']
    case 'admin':
    case 'staff':  return ['adminDashboard']
    default:       return ['profile', 'orderTracking', 'messages', 'checkout']
  }
}

/** Mounted once: downloads the code of the signed-in user's next pages. */
export function PrefetchPages() {
  const { user, profile, loading } = useAuth()
  const role = profile?.role
  const signedIn = !!user
  useEffect(() => {
    if (loading) return
    const pages = nextPages(role, signedIn)
    if (pages.length === 0) return
    return whenIdle(() => {
      if (!networkAllowsPrefetch()) return
      // A failed download changes nothing: the page loads normally when opened.
      for (const page of pages) void pageChunks[page]().catch(() => undefined)
    })
  }, [loading, role, signedIn])
  return null
}

import { useEffect } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

/**
 * Keeps the public catalogue fresh (migration 20261226_public_data_version).
 *
 * - On start: reads public_data_version; if it changed since this browser
 *   last saw it, every public query is refreshed (the saved cache may be old).
 * - While the site is open: listens to that one row over Realtime and
 *   refreshes the restaurant concerned (or everything for global settings).
 *
 * Mounted once, in App. Fails silently if the migration is not applied yet.
 */
const SEEN_KEY = 'diatable-data-version'
const LIST_ROOTS = ['restaurant-listings', 'vendeurs', 'home-featured-tables', 'public']

type VersionRow = { changed_at: string; scope: string | null; restaurant_id: string | null; driver_id?: string | null }

/** Fired on window for screens that do not use React Query (admin sections). */
export const DATA_CHANGED_EVENT = 'diatable:data-changed'

function refresh(qc: QueryClient, row: Partial<VersionRow> | null) {
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: row }))
  // A driver rating is not catalogue data: only the views that show ratings refresh.
  if (row?.scope === 'driver_reviews') return
  // Lists and home blocks always; one restaurant's page when we know which.
  for (const root of LIST_ROOTS) void qc.invalidateQueries({ queryKey: [root] })
  if (row?.scope === 'platform_settings' || row?.scope === 'delivery_time_slots') {
    void qc.invalidateQueries({ queryKey: ['delivery-pricing'] })
    void qc.invalidateQueries({ queryKey: ['delivery-time-slots'] })
  }
  if (row?.restaurant_id) void qc.invalidateQueries({ queryKey: ['vendeur', row.restaurant_id] })
  else if (!row?.scope || row.scope === 'restaurants') void qc.invalidateQueries({ queryKey: ['vendeur'] })
}

function remember(changedAt: string | undefined) {
  if (!changedAt) return
  try { localStorage.setItem(SEEN_KEY, changedAt) } catch { /* private mode */ }
}

export function useLiveCatalog() {
  const qc = useQueryClient()

  useEffect(() => {
    let cancelled = false
    const table = () => supabase.from('public_data_version' as never) as unknown as {
      select: (c: string) => { eq: (k: string, v: number) => { maybeSingle: () => Promise<{ data: VersionRow | null }> } }
    }

    // 1. Catch up with what changed while the site was closed.
    void table().select('changed_at, scope, restaurant_id').eq('id', 1).maybeSingle().then(({ data }) => {
      if (cancelled || !data) return
      let seen: string | null = null
      try { seen = localStorage.getItem(SEEN_KEY) } catch { /* private mode */ }
      if (seen && seen !== data.changed_at) refresh(qc, null)
      remember(data.changed_at)
    })

    // 2. Live changes.
    const channel = supabase
      .channel('public-data-version')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'public_data_version' }, (payload: { new?: Partial<VersionRow> }) => {
        refresh(qc, payload.new ?? null)
        remember(payload.new?.changed_at)
      })
      .subscribe()

    return () => { cancelled = true; void supabase.removeChannel(channel) }
  }, [qc])
}

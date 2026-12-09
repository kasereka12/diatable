import { useEffect } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/**
 * Keeps the public catalogue fresh (migration 20261226_public_data_version),
 * same rule as the website:
 * - at launch and each time the app comes back to the foreground, reads
 *   public_data_version; if it changed since this phone last saw it, every
 *   public query is refreshed (the saved cache may be old);
 * - while the app is open, listens to that one row over Realtime and
 *   refreshes the restaurant concerned (or everything for global settings).
 * Mount once, in the root layout. Silent if the migration is not applied.
 */
const SEEN_KEY = 'diatable-data-version'
const LIST_ROOTS = ['restaurant-listings', 'showcase-photo']

type VersionRow = { changed_at: string; scope: string | null; restaurant_id: string | null; driver_id?: string | null }

function refresh(qc: QueryClient, row: Partial<VersionRow> | null) {
  // A driver rating: the driver's rating card (and the rating screens), nothing else.
  if (row?.scope === 'driver_reviews') {
    void qc.invalidateQueries({ queryKey: row.driver_id ? ['driver-rating', row.driver_id] : ['driver-rating'] })
    void qc.invalidateQueries({ queryKey: ['driver-review'] })
    return
  }
  if (!row) void qc.invalidateQueries({ queryKey: ['driver-rating'] })
  for (const root of LIST_ROOTS) void qc.invalidateQueries({ queryKey: [root] })
  if (!row || row.scope === 'platform_settings' || row.scope === 'delivery_time_slots') {
    void qc.invalidateQueries({ queryKey: ['delivery-pricing'] })
  }
  if (row?.restaurant_id) void qc.invalidateQueries({ queryKey: ['vendeur', row.restaurant_id] })
  else if (!row?.scope || row.scope === 'restaurants') void qc.invalidateQueries({ queryKey: ['vendeur'] })
}

type VersionTable = {
  select: (c: string) => { eq: (k: string, v: number) => { maybeSingle: () => Promise<{ data: VersionRow | null }> } }
}

async function catchUp(qc: QueryClient) {
  const table = supabase.from('public_data_version' as never) as unknown as VersionTable
  const { data } = await table.select('changed_at, scope, restaurant_id').eq('id', 1).maybeSingle()
  if (!data) return
  const seen = await AsyncStorage.getItem(SEEN_KEY).catch(() => null)
  if (seen && seen !== data.changed_at) refresh(qc, null)
  await AsyncStorage.setItem(SEEN_KEY, data.changed_at).catch(() => {})
}

export function useLiveCatalog(): void {
  const qc = useQueryClient()

  useEffect(() => {
    void catchUp(qc)
    // The Realtime socket may be dropped in the background: check again on return.
    const appState = AppState.addEventListener('change', status => { if (status === 'active') void catchUp(qc) })

    const channel = supabase
      .channel('public-data-version')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'public_data_version' }, (payload: { new?: Partial<VersionRow> }) => {
        refresh(qc, payload.new ?? null)
        if (payload.new?.changed_at) void AsyncStorage.setItem(SEEN_KEY, payload.new.changed_at).catch(() => {})
      })
      .subscribe()

    return () => { appState.remove(); void supabase.removeChannel(channel) }
  }, [qc])
}

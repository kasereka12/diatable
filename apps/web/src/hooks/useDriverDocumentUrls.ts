import { useEffect, useState } from 'react'
import { signDriverDocuments } from '@diatable/core'
import { supabase } from '../lib/supabase'

/**
 * Display URLs for stored driver documents (private bucket): short-lived
 * signed URLs, in the same order as `values`, null while loading or missing.
 * Pass `enabled = false` to skip signing until the documents are shown.
 */
export function useDriverDocumentUrls(values: readonly (string | null | undefined)[], enabled = true): (string | null)[] {
  const key = values.map(v => v ?? '').join('|')
  const [urls, setUrls] = useState<(string | null)[]>(() => values.map(() => null))

  useEffect(() => {
    if (!enabled || !key.replace(/\|/g, '')) return
    let cancelled = false
    signDriverDocuments(supabase, key.split('|').map(v => v || null))
      .then(signed => { if (!cancelled) setUrls(signed) })
      .catch(err => console.error('driver documents: signing failed', err))
    return () => { cancelled = true }
  }, [key, enabled])

  return urls
}

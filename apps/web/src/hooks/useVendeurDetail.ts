import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchVendeurDetail, groupMenuByCategory, queryKeys, type MenuByCategory } from '@diatable/core'
import { supabase } from '../lib/supabase'

export function useVendeurDetail(id: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.vendeurDetail(id),
    queryFn:  () => fetchVendeurDetail(supabase, id as string),
    enabled:  !!id,
  })

  const menuByCategory = useMemo<MenuByCategory>(
    () => groupMenuByCategory(query.data?.menu_items || []),
    [query.data?.menu_items],
  )

  return { ...query, menuByCategory }
}

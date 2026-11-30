import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchPlats, groupMenuByCategory, queryKeys, type MenuByCategory } from '@diatable/core'
import { supabase } from '../lib/supabase'

export function usePlats(restaurantId: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.vendeurPlats(restaurantId),
    queryFn:  () => fetchPlats(supabase, restaurantId as string),
    enabled:  !!restaurantId,
  })

  const menuByCategory = useMemo<MenuByCategory>(
    () => groupMenuByCategory(query.data || []),
    [query.data],
  )

  return { ...query, menuByCategory }
}

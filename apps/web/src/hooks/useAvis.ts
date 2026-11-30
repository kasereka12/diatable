import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchAvis, queryKeys, AVIS_PAGE_SIZE } from '@diatable/core'
import { supabase } from '../lib/supabase'

export { AVIS_PAGE_SIZE }

export function useAvis(restaurantId: string | null | undefined, page = 0) {
  return useQuery({
    queryKey: queryKeys.vendeurAvis(restaurantId, page),
    queryFn:  () => fetchAvis(supabase, restaurantId as string, page),
    enabled:  !!restaurantId,
    placeholderData: keepPreviousData,
  })
}

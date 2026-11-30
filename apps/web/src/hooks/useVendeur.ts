import { useQuery } from '@tanstack/react-query'
import { fetchVendeur, queryKeys } from '@diatable/core'
import { supabase } from '../lib/supabase'

export function useVendeur(id: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.vendeur(id),
    queryFn:  () => fetchVendeur(supabase, id as string),
    enabled:  !!id,
  })
}

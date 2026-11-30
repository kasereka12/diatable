import { useQuery } from '@tanstack/react-query'
import { fetchVendeurs, queryKeys } from '@diatable/core'
import { supabase } from '../lib/supabase'

interface VendeursFilters { cuisine?: string }

export function useVendeurs(filters: VendeursFilters = {}) {
  const cuisine = filters.cuisine && filters.cuisine !== 'all' ? filters.cuisine : undefined
  return useQuery({
    queryKey: queryKeys.vendeurs(cuisine),
    queryFn:  () => fetchVendeurs(supabase, cuisine),
  })
}

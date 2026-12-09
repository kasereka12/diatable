import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

/** Light list of the active restaurants, shared by About, Cuisines and the home cuisines. */
export interface PublicRestaurant {
  id: string
  name: string
  image_url: string | null
  cuisine: string | null
  cuisine_label: string | null
  flag: string | null
  location: string | null
  rating: number | null
}

/** One request for all these pages, cached (and saved in the browser) for 10 minutes. */
export function usePublicRestaurants() {
  return useQuery({
    queryKey: ['public', 'restaurants-lite'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('restaurants')
        .select('id, name, image_url, cuisine, cuisine_label, flag, location, rating')
        .eq('is_active', true)
      if (error) throw error
      return (data ?? []) as PublicRestaurant[]
    },
    staleTime: 10 * 60 * 1000,
  })
}

export interface TeamMember { id: string; initials: string; name: string; role: string; origin: string; bio?: string; avatar_bg?: string; photo_url?: string | null }

/** The About page team, rarely changed. */
export function usePublicTeam() {
  return useQuery({
    queryKey: ['public', 'team'],
    queryFn: async () => {
      const { data, error } = await supabase.from('team').select('*').eq('is_active', true).order('sort_order')
      if (error) throw error
      return (data ?? []) as TeamMember[]
    },
    staleTime: 30 * 60 * 1000,
  })
}

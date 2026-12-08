import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/**
 * A real dish photo for the sign-in screen: the best rated active table
 * with a photo. Nothing bundled (keeps the app light); null while loading
 * or offline, the screen then shows its plain dark top.
 */
export function useShowcasePhoto(): string | null {
  const query = useQuery({
    queryKey: ['showcase-photo'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('restaurants')
        .select('image_url')
        .eq('is_active', true)
        .not('image_url', 'is', null)
        .order('rating', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      return (data as { image_url: string | null } | null)?.image_url ?? null
    },
    staleTime: 24 * 60 * 60_000,
  })
  return query.data ?? null
}

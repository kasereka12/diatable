import type { DiaTableClient } from './client'
import type { Profile } from '../types/supabase'

/** The signed-in user's profile row (role, status…), or null if it does not exist yet. */
export async function fetchProfile(client: DiaTableClient, userId: string): Promise<Profile | null> {
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

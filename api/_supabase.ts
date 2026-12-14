/**
 * Public read access to Supabase for the Vercel functions in api/.
 * The URL and the publishable key are public: they ship in the site bundle
 * and in the tracked .env. Vercel's VITE_* variables win when they are set.
 */
export const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://bdkvaytsxqjfowqsvvbn.supabase.co'
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_w96FOXS9P6J80fR6R1z1wQ_jtfsXmJP'

export const SITE_ORIGIN = 'https://www.diatable.com'

/** GET on the REST API (PostgREST), as an anonymous visitor (RLS applies). */
export async function rest<T>(pathAndQuery: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    headers: { apikey: SUPABASE_KEY },
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  return res.json() as Promise<T>
}

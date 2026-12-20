import { supabase } from './supabase'

/**
 * Role of the account that just signed in, to choose the page to open.
 * auth-login returns it with the session (one request less); an older
 * deployment of that function does not, so the profile is read then.
 */
export async function roleAfterSignIn(data: unknown): Promise<string | null> {
  const d = data as { role?: string | null; user?: { id?: string } } | undefined
  if (d?.role) return d.role
  if (!d?.user?.id) return null
  const { data: prof } = await supabase.from('profiles').select('role').eq('id', d.user.id).maybeSingle()
  return (prof as { role?: string } | null)?.role ?? null
}

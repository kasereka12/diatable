// Who is calling an Edge Function.
//
// The session token is checked against the project's public signing keys
// (JWKS, ES256 with the new JWT signing keys), so it does not depend on the
// legacy anon / service_role keys. Tokens the JWKS cannot verify (legacy
// HS256) fall back to Auth's /user endpoint. On refusal the reason is logged
// and returned, so a 401 can be diagnosed from the browser or the logs.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const jwks = createRemoteJWKSet(new URL(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`))

export interface Caller {
  id: string
  email: string | null
  /** Assurance level of the session: 'aal2' once confirmed with a 2FA code. */
  aal: string | null
}

function unauthorized(reason: string): Response {
  console.error('auth: 401', reason)
  return new Response(JSON.stringify({ error: 'Unauthorized', reason }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** The signed-in user behind the request, or throws a 401 Response. */
export async function requireCaller(req: Request): Promise<Caller> {
  const header = req.headers.get('Authorization') ?? ''
  const token = header.replace(/^Bearer\s+/i, '').trim()
  if (!token || token === 'undefined' || token === 'null') throw unauthorized('no session token')

  let jwksError = ''
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: `${SUPABASE_URL}/auth/v1` })
    if (payload.role !== 'authenticated' || typeof payload.sub !== 'string') throw new Error(`role ${String(payload.role)}`)
    return { id: payload.sub, email: typeof payload.email === 'string' ? payload.email : null, aal: typeof payload.aal === 'string' ? payload.aal : null }
  } catch (e) {
    jwksError = e instanceof Error ? e.message : String(e)
  }

  // Legacy tokens (HS256) are not in the JWKS: ask Auth with any key available.
  const key = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  try {
    const client = createClient(SUPABASE_URL, key, { auth: { persistSession: false } })
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user) throw new Error(error?.message ?? 'no user')
    return { id: data.user.id, email: data.user.email ?? null, aal: null }
  } catch (e) {
    throw unauthorized(`jwks: ${jwksError}; auth: ${e instanceof Error ? e.message : String(e)}`)
  }
}

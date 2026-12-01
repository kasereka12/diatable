// Rate limiting utility for Supabase Edge Functions, backed by Postgres
// (table rate_limits + function hit_rate_limit, migration 20261203).
// It replaced Upstash Redis, whose database disappeared and took every
// rate-limited function down with it.
//
// Usage:
//   import { checkRateLimit, getClientIP } from '../_shared/ratelimit.ts'
//
//   const ip = getClientIP(req)
//   await checkRateLimit(ip, 'login', 5, 60)   // throws 429 Response if exceeded
//
// checkRateLimit throws a Response (not an Error), so callers must handle it:
//   catch (err) { if (err instanceof Response) return err; throw err }

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

let _admin: SupabaseClient | null = null

function admin(): SupabaseClient {
  return (_admin ??= createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  ))
}

/**
 * Extracts the real client IP from x-forwarded-for (set by Supabase's edge
 * proxy). Falls back to 'unknown' so rate limiting still applies safely.
 */
export function getClientIP(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')
  return forwarded ? forwarded.split(',')[0].trim() : 'unknown'
}

/**
 * Counts one attempt for the identifier + action pair in a fixed window and
 * throws a 429 Response with Retry-After when the limit is exceeded.
 *
 * If the counter itself is unavailable (e.g. migration not applied yet, or
 * a database hiccup), the request is let through and the error logged: a
 * broken limiter must not take sign-in or ordering down again.
 *
 * @param identifier - IP address, user ID, or email — caller decides the scope
 * @param action     - Logical name for the counter, e.g. 'login', 'signup'
 * @param max        - Maximum allowed requests in the window
 * @param windowSec  - Window size in seconds
 */
export async function checkRateLimit(
  identifier: string,
  action: string,
  max: number,
  windowSec: number,
): Promise<void> {
  const key = `rl:${action}:${identifier}`

  const { data, error } = await admin().rpc('hit_rate_limit', { p_key: key, p_window_sec: windowSec })
  if (error || !Array.isArray(data) || data.length === 0) {
    console.error('checkRateLimit: limiter unavailable, request allowed', key, error)
    return
  }

  const { hits, reset_at } = data[0] as { hits: number; reset_at: string }
  if (hits > max) {
    const retryAfter = Math.max(1, Math.ceil((new Date(reset_at).getTime() - Date.now()) / 1000))
    throw new Response(JSON.stringify({ error: 'Too Many Requests' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(retryAfter),
        'X-RateLimit-Limit': String(max),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.floor(Date.now() / 1000) + retryAfter),
      },
    })
  }
}

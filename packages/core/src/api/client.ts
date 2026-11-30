import { createClient, type SupabaseClientOptions } from '@supabase/supabase-js'
import type { Database } from '../types/supabase'

type ClientOptions = SupabaseClientOptions<'public'>

export interface DiaTableSupabaseConfig {
  url: string
  anonKey: string
  /** Underlying fetch implementation. Defaults to the global fetch (resolved at call time). */
  fetch?: typeof fetch
  /** Passed as-is to createClient (e.g. a custom session storage, detectSessionInUrl). */
  auth?: ClientOptions['auth']
  /** Any other createClient options, merged as-is. `global.fetch` is always the wrapped fetch below. */
  options?: Omit<ClientOptions, 'auth'>
}

/**
 * Wraps a fetch implementation so every request carries X-Requested-With.
 * Browsers treat requests with this non-simple header as preflighted, which
 * prevents cross-origin simple-request exploits (e.g. form-based CSRF).
 */
export function withRequestedWith(baseFetch?: typeof fetch): typeof fetch {
  return (url: RequestInfo | URL, options: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(options.headers)
    headers.set('X-Requested-With', 'XMLHttpRequest')
    return (baseFetch ?? fetch)(url, { ...options, headers })
  }
}

/** Typed Supabase client factory shared by every DiaTable app. No env access, no singleton. */
export function createDiaTableSupabaseClient(config: DiaTableSupabaseConfig) {
  const { url, anonKey, fetch: baseFetch, auth, options } = config
  return createClient<Database>(url, anonKey, {
    ...options,
    ...(auth !== undefined ? { auth } : {}),
    global: { ...options?.global, fetch: withRequestedWith(baseFetch) },
  })
}

export type DiaTableClient = ReturnType<typeof createDiaTableSupabaseClient>

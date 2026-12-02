import { createDiaTableSupabaseClient, createEdgeClient } from '@diatable/core'

const required = {
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
}

const missing = Object.entries(required)
  .filter(([, v]) => !v)
  .map(([k]) => k)

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missing.join(', ')}\n` +
    'Copy .env.example to .env and fill in your Supabase project credentials.'
  )
}

const config = {
  url:     import.meta.env.VITE_SUPABASE_URL as string,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
}

// The core factory adds X-Requested-With to every Supabase JS client request (CSRF protection).
export const supabase = createDiaTableSupabaseClient(config)

const edge = createEdgeClient(config)

/**
 * Call a Supabase Edge Function with the required CSRF-safe headers.
 * Always use this instead of a bare fetch() for Edge Function calls.
 *
 * @example
 * const res = await callEdgeFunction('my-function', { data: 1 })
 *
 * Sends the signed-in user's session (functions such as estimate-delivery
 * check who is asking); an explicit Authorization header wins, and without
 * a session the anon key is used.
 */
export async function callEdgeFunction(
  functionName: string,
  body?: unknown,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers)
  if (!headers.has('Authorization')) {
    const { data } = await supabase.auth.getSession()
    if (data.session) headers.set('Authorization', `Bearer ${data.session.access_token}`)
  }
  return edge.call(functionName, body, { ...options, headers })
}

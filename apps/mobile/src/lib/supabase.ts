import { useEffect } from 'react'
import { AppState } from 'react-native'
import { processLock } from '@supabase/supabase-js'
import { createDiaTableSupabaseClient, createEdgeClient } from '@diatable/core'
import { supabaseConfig } from './env'
import { secureSessionStorage } from './secureSessionStorage'

// No URL polyfill: React Native 0.88's URL / URLSearchParams implement
// everything supabase-js uses (searchParams.append/get/set, toString).

export const supabase = createDiaTableSupabaseClient({
  ...supabaseConfig,
  auth: {
    storage: secureSessionStorage,
    persistSession: true,
    autoRefreshToken: true,
    // No browser URL to read a session from: auth deep links are handled
    // explicitly by the (auth)/callback route.
    detectSessionInUrl: false,
    // React Native has no navigator.locks: serialise session refreshes in-process.
    lock: processLock,
  },
})

/**
 * Refresh the session only while the app is in the foreground, as the
 * Supabase React Native guide recommends. Mount once, in the root layout.
 */
export function useSupabaseAutoRefresh(): void {
  useEffect(() => {
    if (AppState.currentState === 'active') supabase.auth.startAutoRefresh()

    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') supabase.auth.startAutoRefresh()
      else supabase.auth.stopAutoRefresh()
    })

    return () => {
      subscription.remove()
      supabase.auth.stopAutoRefresh()
    }
  }, [])
}

const edge = createEdgeClient(supabaseConfig)

/**
 * Call a Supabase Edge Function with the CSRF-safe headers from core.
 * Sends the user's access token when signed in, the anon key otherwise.
 *
 * Note: the auth Edge Functions still reject requests without an Origin
 * header (to be fixed in step 0). Native apps send no Origin, so do not wire
 * sign-in through them until then: see src/auth/signIn.ts.
 */
export async function callEdgeFunction(
  functionName: string,
  body?: unknown,
  options: RequestInit = {},
): Promise<Response> {
  const { data } = await supabase.auth.getSession()
  const headers = new Headers(options.headers)
  if (data.session && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${data.session.access_token}`)
  }
  return edge.call(functionName, body, { ...options, headers })
}

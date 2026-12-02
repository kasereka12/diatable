import { useEffect } from 'react'
import { AppState, LogBox } from 'react-native'
import { processLock } from '@supabase/supabase-js'
import { createDiaTableSupabaseClient, createEdgeClient } from '@diatable/core'
import { supabaseConfig } from './env'
import { secureSessionStorage } from './secureSessionStorage'

// No URL polyfill: React Native 0.88's URL / URLSearchParams implement
// everything supabase-js uses (searchParams.append/get/set, toString).

// A session saved on the phone that the server no longer knows (expired,
// revoked, signed out elsewhere): supabase-js removes it by itself and the
// app is simply signed out, but it logs the error, which in development
// opens the red error overlay. Nothing to fix there: hide that one message.
LogBox.ignoreLogs(['Invalid Refresh Token'])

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
 * Note: Edge Functions that call validateOrigin (auth-login, auth-signup…)
 * reject native requests, which carry no Origin header. Sign-in therefore
 * goes through Supabase Auth directly: see src/auth/signIn.ts.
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

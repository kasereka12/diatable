import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Session } from '@supabase/supabase-js'
import { useIsRestoring, useQuery } from '@tanstack/react-query'
import { fetchProfile, queryKeys, type Profile } from '@diatable/core'
import { clearPrivateCache } from '@/lib/queryClient'
import { secureSessionStorage } from '@/lib/secureSessionStorage'
import { supabase } from '@/lib/supabase'

export type AppRole = Profile['role']

interface SessionState {
  /** False until the persisted session has been read from secure storage. */
  ready: boolean
  session: Session | null
  profile: Profile | null
  /** null when signed out; 'client' while a profile row is missing (same rule as the web). */
  role: AppRole | null
  /** True while a signed-in user's profile (and so their role) is loading. */
  roleLoading: boolean
}

const SessionContext = createContext<SessionState | null>(null)

/** Account whose data is in the saved cache (see lib/queryClient). */
const CACHE_OWNER_KEY = 'diatable-cache-owner'

/**
 * Longest the app waits for supabase-js to hand over the session. With an
 * expired token on a network that does not answer (Wi-Fi without Internet),
 * getSession() waits for the refresh and the app stayed on its logo for
 * minutes. After this delay the session saved on the phone is used as is;
 * supabase-js's answer replaces it as soon as it comes.
 */
const SESSION_WAIT_MS = 5000

/** The session supabase-js saved on the phone, read without the network. */
async function readStoredSession(): Promise<Session | null> {
  try {
    const key = (supabase.auth as unknown as { storageKey: string }).storageKey
    const raw = await secureSessionStorage.getItem(key)
    const stored = raw ? (JSON.parse(raw) as Partial<Session>) : null
    return stored?.user && stored.access_token ? (stored as Session) : null
  } catch {
    return null
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  // undefined while being read; null = no account's data saved.
  const [cacheOwner, setCacheOwner] = useState<string | null | undefined>(undefined)
  const restoring = useIsRestoring()

  useEffect(() => {
    let mounted = true
    let answered = false
    supabase.auth.getSession()
      .then(({ data }) => {
        answered = true
        if (!mounted) return
        setSession(data.session)
        setReady(true)
      })
      .catch(() => {
        answered = true
        if (mounted) setReady(true)
      })
    const fallback = setTimeout(() => {
      if (answered) return
      void readStoredSession().then(stored => {
        if (!mounted || answered) return
        setSession(stored)
        setReady(true)
      })
    }, SESSION_WAIT_MS)
    AsyncStorage.getItem(CACHE_OWNER_KEY)
      .then(owner => { if (mounted) setCacheOwner(owner) })
      .catch(() => { if (mounted) setCacheOwner(null) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      // Signed out: the previous account's data leaves the screen at once.
      if (event === 'SIGNED_OUT') clearPrivateCache()
      setSession(next)
    })
    return () => {
      mounted = false
      clearTimeout(fallback)
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id ?? null

  // Once the session and the saved cache are both known: the saved data of
  // another account (or of a signed-out one) is dropped, then the cache is
  // marked as belonging to the current account.
  const lastOwner = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (!ready || restoring || cacheOwner === undefined) return
    const previous = lastOwner.current === undefined ? cacheOwner : lastOwner.current
    if (previous !== userId) {
      if (previous) clearPrivateCache()
      if (userId) void AsyncStorage.setItem(CACHE_OWNER_KEY, userId).catch(() => {})
      else void AsyncStorage.removeItem(CACHE_OWNER_KEY).catch(() => {})
    }
    lastOwner.current = userId
  }, [ready, restoring, cacheOwner, userId])

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId ?? undefined),
    queryFn: () => fetchProfile(supabase, userId as string),
    enabled: !!userId,
  })
  const profile = profileQuery.data ?? null

  // Same rule as the web AuthContext: a session issued before a suspension
  // or ban is ended client-side.
  useEffect(() => {
    if (profile && profile.status !== 'active') void supabase.auth.signOut()
  }, [profile])

  const value: SessionState = {
    ready,
    session,
    profile,
    role: session ? (profile?.role ?? 'client') : null,
    // A saved profile shows the right space at once; it is refreshed behind.
    roleLoading: !!userId && profileQuery.isPending,
  }

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionState {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside <SessionProvider>')
  return value
}

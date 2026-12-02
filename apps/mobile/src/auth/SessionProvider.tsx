import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { fetchProfile, queryKeys, type Profile } from '@diatable/core'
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

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setReady(true)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id
  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId),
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
    roleLoading: !!userId && profileQuery.isPending,
  }

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionState {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside <SessionProvider>')
  return value
}

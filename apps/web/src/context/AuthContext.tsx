import { setMonitoringUser } from '../lib/monitoring'
import { useTranslation } from 'react-i18next'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, callEdgeFunction } from '../lib/supabase'
import { clearPrivateCache } from '../lib/queryClient'
import { PHONE_OTP_CHANNEL, type Profile } from '@diatable/core'

type AuthResult = { data?: unknown; error: { message: string } | null }

interface AuthContextValue {
  user:              User | null
  profile:           Profile | null
  loading:           boolean
  isVendor:          boolean
  isClient:          boolean
  isAdmin:           boolean
  /** Super admin or staff member: can open /admin (sections depend on the team). */
  canAccessAdmin:    boolean
  signIn:            (email: string, password: string) => Promise<AuthResult>
  signUp:            (email: string, password: string, fullName: string, role?: string) => Promise<AuthResult>
  signOut:           () => Promise<void>
  /** After Google, the browser comes back to this page of the site (default /profil). */
  signInWithGoogle:  (returnPath?: string) => Promise<AuthResult>
  signInWithMagicLink: (email: string) => Promise<AuthResult>
  signInWithPhone:     (phone: string) => Promise<AuthResult>
  verifyPhoneOtp:      (phone: string, token: string) => Promise<AuthResult>
  updatePassword:      (password: string) => Promise<AuthResult>
  refreshProfile:      () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// The profile (and so the role) of the signed-in user, kept for this tab
// (sessionStorage: gone when the tab closes). Protected pages open at once
// on a reload instead of waiting for the profile request, which still runs
// behind and replaces it.
const PROFILE_KEY = 'diatable-profile'

function readCachedProfile(userId: string): Profile | null {
  try {
    const raw = window.sessionStorage.getItem(PROFILE_KEY)
    const cached = raw ? (JSON.parse(raw) as Profile) : null
    return cached && cached.id === userId ? cached : null
  } catch { return null }
}

function writeCachedProfile(profile: Profile | null): void {
  try {
    if (profile) window.sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    else window.sessionStorage.removeItem(PROFILE_KEY)
  } catch { /* storage unavailable: nothing kept */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [user, setUser]       = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null)
      const cached = session?.user ? readCachedProfile(session.user.id) : null
      if (cached) {
        // Known profile: the page shows now, the fresh one follows.
        setProfile(cached)
        setLoading(false)
        void fetchProfile(session!.user.id)
        return
      }
      if (session?.user) await fetchProfile(session.user.id)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Signed out: the previous account's data leaves memory.
      if (event === 'SIGNED_OUT') clearPrivateCache()
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id)
      else { setProfile(null); writeCachedProfile(null) }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function fetchProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    // Network failure: keep the profile already shown (from this tab's cache)
    // rather than dropping the user's role. A missing row (PGRST116) still
    // clears it, as before.
    if (error && error.code !== 'PGRST116' && readCachedProfile(userId)) return

    // Session issued before a suspension/ban (auth-login already blocks new
    // logins) — kill it client-side too rather than leaving a dead profile.
    if (data && (data as Profile).status !== 'active') {
      await supabase.auth.signOut()
      setUser(null)
      setProfile(null)
      writeCachedProfile(null)
      return
    }

    setProfile(data)
    writeCachedProfile(data)
  }

  // Direct sign-in with Supabase Auth, like the app (no Edge Function: no
  // cold start). Supabase Auth limits attempts per IP itself. A suspended or
  // banned profile gets no session: the account is banned in Supabase Auth
  // too (migration 20261242), and checked here for the right message.
  async function signIn(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })

    if (error) {
      const code = (error as { code?: string }).code ?? ''
      if (error.status === 429 || code.startsWith('over_')) return { error: { message: t('w.authContext.k1') } }
      if (code === 'invalid_credentials') return { error: { message: t('w.authContext.k2') } }
      if (code === 'email_not_confirmed') return { error: { message: t('w.authContext.k3') } }
      if (code === 'user_banned') return { error: { message: t('w.authContext.k11') } }
      return { error: { message: t('w.authContext.k4') } }
    }

    const { data: prof } = await supabase
      .from('profiles')
      .select('status, role')
      .eq('id', data.user.id)
      .maybeSingle()
    const row = prof as { status?: string; role?: string } | null
    if (row?.status === 'suspended' || row?.status === 'banned') {
      await supabase.auth.signOut()
      return { error: { message: t(row.status === 'banned' ? 'w.authContext.k11' : 'w.authContext.k10') } }
    }

    return { data: { user: data.user, role: row?.role ?? null }, error: null }
  }

  async function signUp(email: string, password: string, fullName: string, role = 'client'): Promise<AuthResult> {
    const res = await callEdgeFunction('auth-signup', {
      email,
      password,
      data: { full_name: fullName, role },
    })
    const data = await res.json()

    if (!res.ok) {
      if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After')
        return { error: { message: retryAfter
          ? t('w.tpl.too_many', { seconds: retryAfter })
          : t('w.authContext.k1') } }
      }
      if (res.status === 500)
        return { error: { message: t('w.authContext.k5') } }
      const msg = (data.msg || data.error || '').toLowerCase()
      if (msg.includes('already registered') || msg.includes('already been registered'))
        return { error: { message: t('w.authContext.k6') } }
      if (msg.includes('password') && (msg.includes('short') || msg.includes('should') || msg.includes('weak')))
        return { error: { message: t('w.authContext.k7') } }
      if (msg.includes('invalid') && msg.includes('email'))
        return { error: { message: t('w.authContext.k8') } }
      return { error: { message: data.msg || data.error || t('w.authContext.k9') } }
    }

    // If email confirmation is disabled, Supabase returns a session immediately
    if (data.access_token) {
      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      })
    }

    return { data, error: null }
  }

  async function signOut(): Promise<void> {
    setUser(null)
    setProfile(null)
    writeCachedProfile(null)
    await supabase.auth.signOut()
  }

  async function signInWithGoogle(returnPath = '/profil'): Promise<AuthResult> {
    return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${returnPath}` } })
  }

  async function signInWithMagicLink(email: string): Promise<AuthResult> {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/livreur` },
    })
    return { error: error ? { message: error.message } : null }
  }

  async function signInWithPhone(phone: string): Promise<AuthResult> {
    // Code sent on WhatsApp (PHONE_OTP_CHANNEL), checked as type 'sms' all the same.
    const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: PHONE_OTP_CHANNEL } })
    return { error: error ? { message: error.message } : null }
  }

  async function verifyPhoneOtp(phone: string, token: string): Promise<AuthResult> {
    const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' })
    return { data, error: error ? { message: error.message } : null }
  }

  async function updatePassword(password: string): Promise<AuthResult> {
    const { error } = await supabase.auth.updateUser({ password })
    return { error: error ? { message: error.message } : null }
  }

  async function refreshProfile(): Promise<void> {
    if (!user) return
    await fetchProfile(user.id)
  }

  useEffect(() => { setMonitoringUser(user?.id ?? null) }, [user?.id])

  const isVendor = profile?.role === 'vendor'
  const isClient = profile?.role === 'client' || (!profile && !!user)
  const isAdmin  = profile?.role === 'admin'
  const canAccessAdmin = isAdmin || (profile?.role === 'staff' && !!profile?.staff_team)

  return (
    <AuthContext.Provider value={{ user, profile, loading, isVendor, isClient, isAdmin, canAccessAdmin, signIn, signUp, signOut, signInWithGoogle, signInWithMagicLink, signInWithPhone, verifyPhoneOtp, updatePassword, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

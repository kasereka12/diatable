import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import type React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Globe, KeyRound, CheckCircle, ArrowLeft } from 'lucide-react'
import { changePasswordSchema, flattenErrors } from '@diatable/core'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

/**
 * Target of the "forgot password" email (/reinitialiser-mot-de-passe).
 * Supabase signs the user in from the link (tokens in the URL, read by the
 * client), then the new password is saved on that session.
 */
export default function ResetPassword() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { updatePassword } = useAuth()
  const [ready,       setReady]       = useState<'checking' | 'ok' | 'invalid'>('checking')
  const [password,    setPassword]    = useState('')
  const [confirm,     setConfirm]     = useState('')
  const [done,        setDone]        = useState(false)
  const [loading,     setLoading]     = useState(false)
  const [error,       setError]       = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    // An expired or reused link comes back with an error in the URL.
    const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search)
    if (params.get('error') || params.get('error_code')) { setReady('invalid'); return }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady('ok')
    })
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady('ok')
    })
    // Without a session after a short wait, the link was not valid.
    const timer = window.setTimeout(() => setReady(r => (r === 'checking' ? 'invalid' : r)), 4000)
    return () => { sub.subscription.unsubscribe(); window.clearTimeout(timer) }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    const result = changePasswordSchema.safeParse({ password, confirm })
    if (!result.success) { setFieldErrors(flattenErrors(result.error)); return }
    setLoading(true)
    const { error: err } = await updatePassword(password)
    setLoading(false)
    if (err) { setError(err.message || t('w.resetPassword.k1')); return }
    setDone(true)
    window.setTimeout(() => navigate('/', { replace: true }), 2500)
  }

  const inputCls = `w-full bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3
                    text-white text-sm placeholder-muted
                    focus:outline-none focus:border-gold focus:bg-white/[0.08] transition-all`

  return (
    <div className="min-h-screen bg-dark flex flex-col">
      <div className="absolute inset-0 zellige-pattern opacity-40 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-br from-dark via-dark to-dark2 pointer-events-none" />

      <div className="relative flex-1 flex flex-col items-center justify-center px-4 py-20">
        <Link to="/" className="font-serif text-3xl font-bold text-white mb-10 flex items-center gap-1.5">
          Dia<span className="text-gold">Table</span>
          <Globe size={24} className="text-gold" />
        </Link>

        <div className="w-full max-w-md">
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-8 backdrop-blur-sm">
            {done ? (
              <div className="text-center py-4">
                <div className="flex justify-center mb-5">
                  <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center">
                    <CheckCircle size={36} className="text-green-400" />
                  </div>
                </div>
                <h2 className="font-serif text-xl font-bold text-white mb-3">{t('w.resetPassword.k4')}</h2>
                <p className="text-muted text-sm leading-relaxed">{t('w.resetPassword.k5')}</p>
              </div>
            ) : ready === 'checking' ? (
              <p className="text-muted text-sm text-center py-6">{t('w.resetPassword.k6')}</p>
            ) : ready === 'invalid' ? (
              <div className="text-center py-4">
                <h2 className="font-serif text-xl font-bold text-white mb-3">{t('w.resetPassword.k7')}</h2>
                <p className="text-muted text-sm leading-relaxed mb-6">
                  {t('w.resetPassword.k8')}
                </p>
                <Link to="/mot-de-passe-oublie"
                  className="inline-flex items-center gap-2 text-gold text-sm font-semibold hover:text-gold-light transition-colors">
                  {t('w.resetPassword.k9')}
                </Link>
              </div>
            ) : (
              <>
                <div className="flex justify-center mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-gold/10 flex items-center justify-center">
                    <KeyRound size={28} className="text-gold" />
                  </div>
                </div>
                <h1 className="font-serif text-2xl font-bold text-white mb-1 text-center">{t('w.resetPassword.k10')}</h1>
                <p className="text-muted text-sm mb-8 text-center">{t('w.resetPassword.k11')}</p>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-light/70 mb-1.5 tracking-wide uppercase">
                      {t('w.resetPassword.k10')}
                    </label>
                    <input type="password" autoComplete="new-password" value={password}
                      onChange={e => setPassword(e.target.value)} className={inputCls} />
                    {fieldErrors.password && <p className="text-red-400 text-xs mt-1">{fieldErrors.password}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-light/70 mb-1.5 tracking-wide uppercase">
                      {t('w.resetPassword.k12')}
                    </label>
                    <input type="password" autoComplete="new-password" value={confirm}
                      onChange={e => setConfirm(e.target.value)} className={inputCls} />
                    {fieldErrors.confirm && <p className="text-red-400 text-xs mt-1">{fieldErrors.confirm}</p>}
                  </div>

                  {error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm">
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={loading}
                    className="w-full bg-gold hover:bg-gold-light text-dark font-semibold py-3.5 rounded-xl
                               transition-all duration-200 hover:shadow-[0_8px_24px_rgba(244,168,40,0.4)]
                               disabled:opacity-60 disabled:cursor-not-allowed text-sm">
                    {loading ? t('w.resetPassword.k13') : t('w.resetPassword.k14')}
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-center text-muted text-sm mt-6">
            <Link to="/connexion" className="inline-flex items-center gap-1.5 text-muted hover:text-gold transition-colors">
              <ArrowLeft size={14} /> {t('w.resetPassword.k15')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import type React from 'react'
import { Link } from 'react-router-dom'
import { Globe, Mail, CheckCircle, ArrowLeft } from 'lucide-react'
import { callEdgeFunction } from '../lib/supabase'
import { forgotPasswordSchema, flattenErrors } from '@diatable/core'

export default function ForgotPassword() {
  const { t } = useTranslation()
  const [email,       setEmail]       = useState('')
  const [sent,        setSent]        = useState(false)
  const [loading,     setLoading]     = useState(false)
  const [error,       setError]       = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    const result = forgotPasswordSchema.safeParse({ email })
    if (!result.success) { setFieldErrors(flattenErrors(result.error)); return }
    setLoading(true)
    const res = await callEdgeFunction('auth-reset-password', {
      email,
      redirectTo: `${window.location.origin}/reinitialiser-mot-de-passe`,
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After')
        setError(retryAfter
          ? t('w.tpl.too_many', { seconds: retryAfter })
          : t('w.forgotPassword.k1'))
      } else {
        setError(body.error || t('w.forgotPassword.k2'))
      }
      setLoading(false)
      return
    }
    setLoading(false)
    setSent(true)
  }

  return (
    <div className="min-h-screen bg-dark flex flex-col">
      <div className="absolute inset-0 zellige-pattern opacity-40 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-br from-dark via-dark to-dark2 pointer-events-none" />

      <div className="relative flex-1 flex flex-col items-center justify-center px-4 py-20">
        {/* Logo */}
        <Link to="/" className="font-serif text-3xl font-bold text-white mb-10 flex items-center gap-1.5">
          Dia<span className="text-gold">Table</span>
          <Globe size={24} className="text-gold" />
        </Link>

        <div className="w-full max-w-md">
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-8 backdrop-blur-sm">

            {sent ? (
              <div className="text-center py-4">
                <div className="flex justify-center mb-5">
                  <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center">
                    <CheckCircle size={36} className="text-green-400" />
                  </div>
                </div>
                <h2 className="font-serif text-xl font-bold text-white mb-3">{t('w.forgotPassword.k5')}</h2>
                <p className="text-muted text-sm leading-relaxed mb-6">
                  {t('w.forgotPassword.k6')} <span className="text-white font-medium">{email}</span>{t('w.forgotPassword.k7')}
                </p>
                <Link to="/connexion"
                  className="inline-flex items-center gap-2 text-gold text-sm font-semibold hover:text-gold-light transition-colors">
                  <ArrowLeft size={15} /> {t('w.forgotPassword.k8')}
                </Link>
              </div>
            ) : (
              <>
                <div className="flex justify-center mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-gold/10 flex items-center justify-center">
                    <Mail size={28} className="text-gold" />
                  </div>
                </div>
                <h1 className="font-serif text-2xl font-bold text-white mb-1 text-center">{t('w.forgotPassword.k9')}</h1>
                <p className="text-muted text-sm mb-8 text-center">
                  {t('w.forgotPassword.k10')}
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-light/70 mb-1.5 tracking-wide uppercase">
                      {t('w.forgotPassword.k11')}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="vous@exemple.com"
                      className="w-full bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3
                                 text-white text-sm placeholder-muted
                                 focus:outline-none focus:border-gold focus:bg-white/[0.08] transition-all"
                    />
                    {fieldErrors.email && (
                      <p className="text-red-400 text-xs mt-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  {error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gold hover:bg-gold-light text-dark font-semibold py-3.5 rounded-xl
                               transition-all duration-200 hover:shadow-[0_8px_24px_rgba(244,168,40,0.4)]
                               disabled:opacity-60 disabled:cursor-not-allowed text-sm"
                  >
                    {loading ? t('w.forgotPassword.k12') : t('w.forgotPassword.k13')}
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-center text-muted text-sm mt-6">
            <Link to="/connexion" className="inline-flex items-center gap-1.5 text-muted hover:text-gold transition-colors">
              <ArrowLeft size={14} /> {t('w.forgotPassword.k8')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

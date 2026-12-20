import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldCheck, LogOut } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

/**
 * Two-factor check in front of the admin space (admins and staff).
 * The database only grants admin / staff rights to a session confirmed with
 * a code (aal2, migration 20261243): this screen gets that confirmation.
 * First time: the account links an authenticator app (QR code), then types
 * a code. Afterwards: the code only.
 */
type Step =
  | { kind: 'checking' }
  | { kind: 'ok' }
  | { kind: 'enroll'; factorId: string; qr: string; secret: string }
  | { kind: 'verify'; factorId: string }
  | { kind: 'error' }

export default function AdminMfaGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { signOut } = useAuth()
  const [step, setStep] = useState<Step>({ kind: 'checking' })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data: level, error: levelErr } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
        if (levelErr) throw levelErr
        if (level.currentLevel === 'aal2') { if (!cancelled) setStep({ kind: 'ok' }); return }

        const { data: factors, error: listErr } = await supabase.auth.mfa.listFactors()
        if (listErr) throw listErr
        const verified = factors.totp.find(f => f.status === 'verified')
        if (verified) { if (!cancelled) setStep({ kind: 'verify', factorId: verified.id }); return }

        // A setup started earlier and never confirmed: start again.
        for (const f of factors.all) {
          if (f.factor_type === 'totp' && f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id })
        }
        const { data: enrolled, error: enrollErr } = await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: `DiaTable ${new Date().toISOString().slice(0, 16)}`,
        })
        if (enrollErr) throw enrollErr
        if (!cancelled) setStep({ kind: 'enroll', factorId: enrolled.id, qr: enrolled.totp.qr_code, secret: enrolled.totp.secret })
      } catch {
        if (!cancelled) setStep({ kind: 'error' })
      }
    })()
    return () => { cancelled = true }
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (step.kind !== 'enroll' && step.kind !== 'verify') return
    const clean = code.replace(/\D/g, '')
    if (clean.length !== 6) { setError(t('admin_mfa.wrong_code')); return }
    setBusy(true)
    setError('')
    const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: step.factorId, code: clean })
    setBusy(false)
    if (verifyErr) { setError(t('admin_mfa.wrong_code')); setCode(''); return }
    setStep({ kind: 'ok' })
  }

  if (step.kind === 'ok') return <>{children}</>
  if (step.kind === 'checking') return null

  return (
    <div className="min-h-screen bg-[#faf7f2] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-[#e7e5e4] bg-white p-7 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#fbefe6] text-[#a8481c]">
            <ShieldCheck size={22} aria-hidden="true" />
          </span>
          <h1 className="font-serif text-2xl font-black text-[#121212]">{t('admin_mfa.title')}</h1>
        </div>

        {step.kind === 'error' && <p className="mt-5 text-sm text-[#57534e]">{t('admin_mfa.error')}</p>}

        {step.kind === 'enroll' && (
          <>
            <p className="mt-5 text-sm leading-relaxed text-[#57534e]">{t('admin_mfa.setup_intro')}</p>
            <img src={step.qr} alt={t('admin_mfa.qr_alt')} className="mx-auto mt-5 h-48 w-48 rounded-lg border border-[#e7e5e4] bg-white p-2" />
            <p className="mt-4 text-xs text-[#57534e]">{t('admin_mfa.secret_label')}</p>
            <code className="mt-1 block break-all rounded-lg bg-[#faf7f2] px-3 py-2 text-[13px] font-bold tracking-wider text-[#121212]">{step.secret}</code>
          </>
        )}

        {step.kind === 'verify' && <p className="mt-5 text-sm leading-relaxed text-[#57534e]">{t('admin_mfa.verify_intro')}</p>}

        {(step.kind === 'enroll' || step.kind === 'verify') && (
          <form onSubmit={submit} className="mt-6">
            <label htmlFor="mfa-code" className="block text-[13px] font-extrabold text-[#121212]">{t('admin_mfa.code_label')}</label>
            <input
              id="mfa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="mt-2 w-full rounded-[10px] border-[1.5px] border-[#e7e5e4] px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-[#121212] focus:border-[#121212] focus:outline-none"
            />
            {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#b91c1c]">{error}</p>}
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="mt-5 w-full rounded-full bg-[#c5611a] px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#a04d12] disabled:opacity-50"
            >
              {t('admin_mfa.submit')}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => { void signOut() }}
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#57534e] hover:text-[#121212]"
        >
          <LogOut size={16} aria-hidden="true" /> {t('admin_mfa.sign_out')}
        </button>
      </div>
    </div>
  )
}

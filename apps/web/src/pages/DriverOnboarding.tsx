import { isStrongPassword } from '@diatable/core'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import type React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Bike, Check, Eye, EyeOff, MapPin, Minus, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'

const STEPS = [
  { get title() { return i18n.t('w.driverOnboarding.k1') }, get desc() { return i18n.t('w.driverOnboarding.k2') } },
  { get title() { return i18n.t('w.driverOnboarding.k3') }, get desc() { return i18n.t('w.driverOnboarding.k4') } },
  { get title() { return i18n.t('w.driverOnboarding.k5') }, get desc() { return i18n.t('w.driverOnboarding.k6') } },
  { get title() { return i18n.t('w.driverOnboarding.k7') }, get desc() { return i18n.t('w.driverOnboarding.k8') } },
]

const NEEDS = [i18n.t('w.driverOnboarding.k9'), i18n.t('w.driverOnboarding.k10'), i18n.t('w.driverOnboarding.k11'), i18n.t('w.driverOnboarding.k12')]

const FAQ = [
  { get q() { return i18n.t('w.driverOnboarding.k13') }, get a() { return i18n.t('w.driverOnboarding.k14') } },
  { get q() { return i18n.t('w.driverOnboarding.k15') }, get a() { return i18n.t('w.driverOnboarding.k16') } },
  { get q() { return i18n.t('w.driverOnboarding.k17') }, get a() { return i18n.t('w.driverOnboarding.k18') } },
  { get q() { return i18n.t('w.driverOnboarding.k19') }, get a() { return i18n.t('w.driverOnboarding.k20') } },
  { get q() { return i18n.t('w.driverOnboarding.k21') }, get a() { return i18n.t('w.driverOnboarding.k22') } },
  { get q() { return i18n.t('w.driverOnboarding.k23') }, get a() { return i18n.t('w.driverOnboarding.k24') } },
]

/**
 * "Devenir livreur", in the site's layout (navbar, logo, footer) and its
 * editorial look: what the job is, a preview of a run as the driver sees it,
 * the four steps (account, documents, deposit, runs), what is needed, the
 * sign-up form, the questions people actually ask.
 */
export default function DriverOnboarding() {
  const { t } = useTranslation()
  const { user, signUp } = useAuth()
  const navigate = useNavigate()
  // Already signed in: only the delivery profile (phone) is missing.
  const hasAccount = !!user

  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '', confirm: '' })
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const set = (field: keyof typeof form, value: string) => setForm(prev => ({ ...prev, [field]: value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!hasAccount) {
      if (!form.full_name.trim()) return setError(t('w.driverOnboarding.k25'))
      if (!form.email.trim()) return setError(t('w.driverOnboarding.k26'))
      if (!isStrongPassword(form.password)) return setError(t('w.driverOnboarding.k27'))
      if (form.password !== form.confirm) return setError(t('w.driverOnboarding.k28'))
    }
    if (!form.phone.trim()) return setError(t('w.driverOnboarding.k29'))

    setLoading(true)
    let driverId: string
    let driverEmail: string
    if (hasAccount) {
      driverId = user!.id
      driverEmail = user!.email || ''
    } else {
      const { error: signUpErr } = await signUp(form.email.trim(), form.password, form.full_name.trim(), 'driver')
      if (signUpErr) { setLoading(false); return setError(signUpErr.message) }
      const { data: { user: newUser } } = await supabase.auth.getUser()
      if (!newUser) { setLoading(false); return setError(t('w.driverOnboarding.k30')) }
      driverId = newUser.id
      driverEmail = newUser.email || form.email.trim()
    }

    const { error: dbErr } = await (supabase.from('delivery_drivers') as any).insert({ // eslint-disable-line @typescript-eslint/no-explicit-any
      profile_id: driverId,
      full_name: (hasAccount ? user!.user_metadata?.full_name : form.full_name.trim()) || '',
      phone: form.phone.trim(),
      email: driverEmail,
      vehicle_type: 'moto',
      type: 'external',
      is_active: false,
      is_available: true,
    })
    if (dbErr) { setLoading(false); return setError(dbErr.message) }
    const { error: roleErr } = await (supabase.from('profiles') as any).update({ role: 'driver' }).eq('id', driverId) // eslint-disable-line @typescript-eslint/no-explicit-any
    setLoading(false)
    if (roleErr) return setError(roleErr.message)
    navigate('/livreur', { replace: true })
  }

  const field = 'w-full rounded-2xl border-[1.5px] bg-white px-4 py-3.5 text-base outline-none transition-colors focus:border-[#1f1a17]'
  const label = 'flex flex-col gap-2 text-sm font-bold'

  return (
    <div style={{ backgroundColor: PAPER, color: INK }}>
      {/* Intro + a run as the driver sees it */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-36 md:pt-44 pb-20 grid gap-14 lg:grid-cols-2 items-center">
        <div className="flex flex-col gap-6">
          <span className="inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-sm font-bold" style={{ backgroundColor: '#efe4d6', color: TERRA }}>
            <Bike size={16} /> {t('w.driverOnboarding.k31')}
          </span>
          <h1 className="t-display">
            {t('w.driverOnboarding.k32')}
          </h1>
          <p className="text-xl leading-relaxed max-w-xl" style={{ color: '#3a302a' }}>
            {t('w.driverOnboarding.k33')}
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#inscription" className="rounded-full px-6 py-3.5 font-bold text-white transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>{t('w.driverOnboarding.k34')}</a>
            {!hasAccount && <Link to="/connexion-livreur" className="rounded-full px-6 py-3.5 font-bold border-[1.5px] hover:bg-black/5" style={{ borderColor: INK }}>{t('w.driverOnboarding.k35')}</Link>}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[420px]" aria-hidden="true">
          <div className="rounded-[32px] p-6 shadow-[0_30px_60px_-30px_rgba(31,26,23,0.55)]" style={{ backgroundColor: INK, color: '#fff' }}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold" style={{ color: '#f0a37e' }}>{t('w.driverOnboarding.k36')}</span>
              <span className="text-sm" style={{ color: '#d8c9bf' }}>{t('w.driverOnboarding.k37')}</span>
            </div>
            <div className="mt-5 flex gap-4">
              <div className="flex flex-col items-center pt-1.5">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: '#f0a37e' }} />
                <span className="w-0.5 flex-1 my-1 bg-white/20" />
                <MapPin size={16} color="#fff" />
              </div>
              <div className="flex-1 flex flex-col gap-5">
                <div><div className="font-bold">Chez Aminata</div><div className="text-sm" style={{ color: '#d8c9bf' }}>{t('w.driverOnboarding.k39')}</div></div>
                <div><div className="font-bold">{t('w.driverOnboarding.k40')}</div><div className="text-sm" style={{ color: '#d8c9bf' }}>{t('w.driverOnboarding.k41')}</div></div>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between rounded-2xl px-4 py-3 bg-white/[0.07]">
              <span style={{ color: '#d8c9bf' }}>{t('w.driverOnboarding.k42')}</span>
              <span className="font-serif text-2xl font-black">28 MAD</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <span className="col-span-1 rounded-xl py-3 text-center font-bold border border-white/30">{t('w.driverOnboarding.k44')}</span>
              <span className="col-span-2 rounded-xl py-3 text-center font-bold" style={{ backgroundColor: '#f7f2ea', color: INK }}>{t('w.driverOnboarding.k45')}</span>
            </div>
          </div>
          <p className="mt-3 text-center text-sm" style={{ color: '#6b5d54' }}>{t('w.driverOnboarding.k46')}</p>
        </div>
      </section>

      {/* Steps */}
      <section style={{ backgroundColor: '#fffdf9', borderTop: '1px solid #e8dfd2', borderBottom: '1px solid #e8dfd2' }}>
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-20">
          <h2 className="t-h2 mb-10">{t('w.driverOnboarding.k47')}</h2>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-[26px] p-6 border flex flex-col gap-4" style={{ borderColor: '#e8dfd2', backgroundColor: i === STEPS.length - 1 ? INK : PAPER, color: i === STEPS.length - 1 ? '#fff' : INK }}>
                <span className="w-10 h-10 rounded-full flex items-center justify-center font-black" style={{ backgroundColor: i === STEPS.length - 1 ? '#f0a37e' : INK, color: i === STEPS.length - 1 ? INK : '#fff' }}>
                  {i === STEPS.length - 1 ? <Check size={18} /> : i + 1}
                </span>
                <div>
                  <h3 className="t-h3 mb-1">{s.title}</h3>
                  <p className="text-[15px] leading-relaxed" style={{ color: i === STEPS.length - 1 ? '#d8c9bf' : '#4a3f38' }}>{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What you need + the form */}
      <section id="inscription" className="max-w-7xl mx-auto px-6 md:px-12 py-20 flex flex-wrap gap-6 items-start scroll-mt-28">
        <aside className="flex-[1_1_320px] rounded-[32px] p-7 md:p-8" style={{ backgroundColor: INK, color: '#fff' }}>
          <h2 className="t-h2 mb-5">{t('w.driverOnboarding.k48')}</h2>
          <ul className="flex flex-col gap-4">
            {NEEDS.map(n => (
              <li key={n} className="flex items-center gap-3 text-lg">
                <span className="w-7 h-7 rounded-full flex items-center justify-center flex-none" style={{ backgroundColor: TERRA }}><Check size={15} /></span>
                {n}
              </li>
            ))}
          </ul>
          <p className="mt-7 text-[15px] leading-relaxed" style={{ color: '#d8c9bf' }}>
            {t('w.driverOnboarding.k49')}
          </p>
        </aside>

        <div className="flex-[2_1_480px] rounded-[32px] p-7 md:p-9" style={{ backgroundColor: '#fffdf9', border: '1px solid #e8dfd2' }}>
          <h2 className="t-h2">{hasAccount ? t('w.driverOnboarding.k50') : t('w.driverOnboarding.k51')}</h2>
          <p className="mt-2 mb-7" style={{ color: '#4a3f38' }}>
            {hasAccount ? t('w.driverOnboarding.k52') : t('w.driverOnboarding.k53')}
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            {!hasAccount && (
              <label className={label}>{t('w.driverOnboarding.k54')}
                <input value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Youssef Benali" autoComplete="name" className={field} style={{ borderColor: '#d9cfc2' }} />
              </label>
            )}
            <label className={label}>{t('w.driverOnboarding.k56')}
              <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="06 12 34 56 78" autoComplete="tel" className={field} style={{ borderColor: '#d9cfc2' }} />
            </label>
            {!hasAccount && (
              <>
                <label className={label}>{t('w.driverOnboarding.k57')}
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="vous@exemple.com" autoComplete="email" className={field} style={{ borderColor: '#d9cfc2' }} />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className={label}>{t('w.driverOnboarding.k58')}
                    <span className="relative">
                      <input type={showPwd ? 'text' : 'password'} value={form.password} onChange={e => set('password', e.target.value)} autoComplete="new-password" className={`${field} pr-12`} style={{ borderColor: '#d9cfc2' }} />
                      <button type="button" onClick={() => setShowPwd(v => !v)} aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-3 top-1/2 -translate-y-1/2 p-1" style={{ color: '#6b5d54' }}>
                        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </span>
                  </label>
                  <label className={label}>{t('w.driverOnboarding.k59')}
                    <input type="password" value={form.confirm} onChange={e => set('confirm', e.target.value)} autoComplete="new-password" className={field} style={{ borderColor: form.confirm && form.confirm !== form.password ? '#dc2626' : '#d9cfc2' }} />
                  </label>
                </div>
              </>
            )}
            <div className="flex items-center gap-2 text-sm font-bold" style={{ color: '#4a3f38' }}><Bike size={16} /> {t('w.driverOnboarding.k60')}</div>
            {error && (
              <p className="flex items-center gap-2 rounded-2xl px-4 py-3 text-sm" style={{ backgroundColor: '#fdecea', color: '#b42318' }} role="alert">
                <AlertCircle size={16} className="flex-none" /> {error}
              </p>
            )}
            <button type="submit" disabled={loading} className="rounded-full px-7 py-4 text-base font-extrabold text-white disabled:opacity-60 transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>
              {loading ? (hasAccount ? t('w.driverOnboarding.k61') : t('w.driverOnboarding.k62')) : (hasAccount ? t('w.driverOnboarding.k63') : t('w.driverOnboarding.k64'))}
            </button>
          </form>
        </div>
      </section>

      {/* Questions */}
      <section className="max-w-4xl mx-auto px-6 pb-24">
        <h2 className="t-h2 mb-5">{t('w.driverOnboarding.k65')}</h2>
        <div className="rounded-[26px] px-7" style={{ backgroundColor: '#fffdf9', border: '1px solid #e8dfd2' }}>
          {FAQ.map((f, i) => {
            const open = openFaq === i
            return (
              <div key={f.q} className="border-b last:border-b-0" style={{ borderColor: '#ece3d6' }}>
                <button type="button" onClick={() => setOpenFaq(open ? null : i)} aria-expanded={open} className="w-full flex items-start justify-between gap-6 py-5 text-left">
                  <span className="text-lg font-bold leading-snug">{f.q}</span>
                  <span className="mt-0.5 flex-none" style={{ color: TERRA }}>{open ? <Minus size={22} /> : <Plus size={22} />}</span>
                </button>
                {open && <p className="pb-6 -mt-1 text-base leading-[1.7]" style={{ color: '#4a3f38' }}>{f.a}</p>}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

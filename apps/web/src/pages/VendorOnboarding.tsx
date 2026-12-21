import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { TABS } from '../data/restaurants'
import {
  Store, HomeIcon, Zap, Phone, MessageCircle, Instagram, Check, Sparkles, Lock,
  ArrowRight, Users, ShieldCheck, Percent, ChevronDown, LayoutDashboard, Clock,
} from 'lucide-react'
import heroImg from '../assets/top-view-shakh-plov-delicious.jpg'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  vendorStep0Schema, vendorStep1Schema, vendorStep2Schema, vendorStep3Schema,
  flattenErrors,
} from '@diatable/core'

// Brand palette (same values as the rest of the site)
const TERRA = '#c5611a'
const TERRA_DEEP = '#a04d12'
const SOFT = '#fbefe6'
const CREAM = '#f2ebe0'
const INK = '#1f1f1f'

const VALUE_PROPS = [
  { icon: Users,       get title() { return i18n.t('w.vendorOnboarding.k1') }, get desc() { return i18n.t('w.vendorOnboarding.k2') } },
  { icon: Percent,     get title() { return i18n.t('w.vendorOnboarding.k3') }, get desc() { return i18n.t('w.vendorOnboarding.k4') } },
  { icon: ShieldCheck, get title() { return i18n.t('w.vendorOnboarding.k5') }, get desc() { return i18n.t('w.vendorOnboarding.k6') } },
  { icon: LayoutDashboard, get title() { return i18n.t('w.vendorOnboarding.k7') }, get desc() { return i18n.t('w.vendorOnboarding.k8') } },
]

const VENDOR_STEPS = [
  { get title() { return i18n.t('w.vendorOnboarding.k9') },  get desc() { return i18n.t('w.vendorOnboarding.k10') } },
  { get title() { return i18n.t('w.vendorOnboarding.k11') }, get desc() { return i18n.t('w.vendorOnboarding.k12') } },
  { get title() { return i18n.t('w.vendorOnboarding.k13') }, get desc() { return i18n.t('w.vendorOnboarding.k14') } },
  { get title() { return i18n.t('w.vendorOnboarding.k15') }, get desc() { return i18n.t('w.vendorOnboarding.k16') } },
]

const FAQ_ITEMS = [
  { get q() { return i18n.t('w.vendorOnboarding.k17') }, get a() { return i18n.t('w.vendorOnboarding.k18') } },
  { get q() { return i18n.t('w.vendorOnboarding.k19') }, get a() { return i18n.t('w.vendorOnboarding.k20') } },
  { get q() { return i18n.t('w.vendorOnboarding.k21') }, get a() { return i18n.t('w.vendorOnboarding.k22') } },
  { get q() { return i18n.t('w.vendorOnboarding.k23') }, get a() { return i18n.t('w.vendorOnboarding.k24') } },
  { get q() { return i18n.t('w.vendorOnboarding.k25') }, get a() { return i18n.t('w.vendorOnboarding.k26') } },
  { get q() { return i18n.t('w.vendorOnboarding.k27') }, get a() { return i18n.t('w.vendorOnboarding.k28') } },
]

function FaqItem({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  return (
    <div className="border-b border-black/[0.08] last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open}
        className="w-full flex items-center justify-between gap-4 py-5 text-left">
        <span className="font-semibold text-dark text-sm md:text-base">{q}</span>
        <ChevronDown size={18} className={`flex-shrink-0 text-dark/40 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <p className="text-dark/60 text-sm leading-relaxed pb-5 pr-8">{a}</p>
      )}
    </div>
  )
}

const STEPS = [i18n.t('w.vendorOnboarding.k29'), i18n.t('w.vendorOnboarding.k30'), i18n.t('w.vendorOnboarding.k31'), i18n.t('w.vendorOnboarding.k32'), i18n.t('w.vendorOnboarding.k33')]

const VILLES = ['Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Fès', 'Agadir', 'Meknès', 'Autre']

const TYPES = [
  { id: 'restaurant', Icon: Store,    get label() { return i18n.t('w.vendorOnboarding.k42') } },
  { id: 'homecook',   Icon: HomeIcon, get label() { return i18n.t('w.vendorOnboarding.k43') } },
  { id: 'popup',      Icon: Zap,      get label() { return i18n.t('w.vendorOnboarding.k44') } },
]

// Hours presets: jours → string
const JOURS_OPTIONS = [
  'Lundi – Vendredi',
  'Lundi – Samedi',
  'Lundi – Dimanche',
  'Mardi – Dimanche',
  'Mercredi – Dimanche',
  'Sur commande uniquement',
  'Weekends uniquement',
]
const HEURE_OPTIONS = [
  '07h00','08h00','09h00','10h00','11h00','11h30',
  '12h00','12h30','13h00','14h00','15h00','16h00',
  '17h00','18h00','18h30','19h00','19h30','20h00',
  '20h30','21h00','21h30','22h00','22h30','23h00','23h30',
]

// Map cuisine id → { label, flag }
const CUISINE_MAP = Object.fromEntries(
  TABS.filter(t => t.id !== 'all').map(t => {
    return [t.id, { flag: '', label: t.label }]
  })
)

// Light form controls, terracotta focus ring
const INPUT_CLS = `w-full bg-white border border-black/10 rounded-xl px-4 py-3 text-dark text-sm
  placeholder:text-dark/35 focus:outline-none focus:border-[#c5611a] focus:ring-4 focus:ring-[#c5611a]/10 transition-all`
const SELECT_CLS = `${INPUT_CLS} appearance-none pr-10 cursor-pointer`
const LABEL_CLS = 'flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-dark/55 mb-1.5'

function Select({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)} className={SELECT_CLS}>
        {children}
      </select>
      <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-dark/40 pointer-events-none" />
    </div>
  )
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="text-red-600 text-xs mt-1">{msg}</p> : null
}

// Phone helpers
const MAX_LOCAL_DIGITS = 9   // after +212

function formatPhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, MAX_LOCAL_DIGITS)
}

export default function VendorOnboarding() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, refreshProfile } = useAuth()
  const toast = useToast()
  const [step,        setStep]       = useState(0)
  const [submitting,  setSubmitting] = useState(false)
  const [stepErrors,  setStepErrors] = useState<Record<string, string>>({})
  const [openFaq,     setOpenFaq]    = useState<number | null>(0)
  const [form, setForm] = useState({
    name: '', description: '', type: 'restaurant',
    cuisine: '', cuisineCustom: '', city: '', address: '',
    joursOuverture: 'Lundi – Samedi',
    heureOuverture: '11h00',
    heureFermeture: '22h00',
    phone: '', whatsapp: '', instagram: '',
  })

  const set = (key: string, val: string) => setForm(p => ({ ...p, [key]: val }))
  const prev = () => { setStepErrors({}); setStep(s => s - 1) }

  const STEP_SCHEMAS = [vendorStep0Schema, vendorStep1Schema, vendorStep2Schema, vendorStep3Schema]
  const STEP_DATA = [
    { name: form.name, type: form.type },
    { city: form.city },
    { cuisine: form.cuisine },
    { phone: form.phone, whatsapp: form.whatsapp, instagram: form.instagram },
  ]

  function validateAndNext() {
    const schema = STEP_SCHEMAS[step]
    if (!schema) { setStep(s => s + 1); return }
    const result = schema.safeParse(STEP_DATA[step])
    if (!result.success) { setStepErrors(flattenErrors(result.error)); return }
    setStepErrors({})
    setStep(s => s + 1)
  }

  const isHomecook = form.type === 'homecook'

  // Build hours string from structured fields
  const hoursString = form.joursOuverture === 'Sur commande uniquement'
    ? 'Sur commande uniquement'
    : `${form.joursOuverture} · ${form.heureOuverture}–${form.heureFermeture}`

  async function handleSubmit() {
    setStepErrors({})
    const result = vendorStep3Schema.safeParse(STEP_DATA[3])
    if (!result.success) { setStepErrors(flattenErrors(result.error)); return }
    if (!user) { setStep(s => s + 1); return }
    setSubmitting(true)
    const isCustom = form.cuisine === '__custom__'
    const cuisineId = isCustom ? 'internationale' : form.cuisine
    const meta = isCustom
      ? { flag: '', label: form.cuisineCustom || 'Internationale' }
      : (CUISINE_MAP[form.cuisine] || { flag: '', label: form.cuisine })
    const { error: tableError } = await (supabase.from('restaurants') as any).insert({
      owner_id:      user.id,
      type:          form.type,
      name:          form.name,
      cuisine:       cuisineId,
      cuisine_label: meta.label,
      flag:          meta.flag,
      emoji:         meta.flag,
      gradient:      'linear-gradient(135deg,#f4a828,#c8841a)',
      location:      form.city,
      address:       isHomecook ? null : form.address,
      description:   form.description,
      hours:         hoursString,
      phone:         form.phone ? `+212${form.phone}` : null,
      whatsapp:      form.whatsapp ? `+212${form.whatsapp}` : null,
      instagram:     form.instagram || null,
      is_active:     false,
      is_verified:   false,
    })
    const roleResult = tableError ? null : await (supabase.from('profiles') as any).update({ role: 'vendor' }).eq('id', user.id)
    if (tableError || roleResult?.error) {
      setSubmitting(false)
      toast.error(t('common.action_failed'))
      return
    }
    await refreshProfile()
    setSubmitting(false)
    setStep(s => s + 1)
  }

  function handleFinish() {
    navigate('/tableau-de-bord')
  }

  const primaryBtn = 'font-semibold rounded-xl transition-all text-sm text-white disabled:opacity-60 hover:shadow-[0_8px_24px_rgba(197,97,26,0.30)]'

  return (
    <div className="min-h-screen pt-[68px]" style={{ backgroundColor: CREAM }}>

      {/* Hero — split, text left / photo right */}
      <section className="px-6 md:px-12 lg:px-20 pt-12 md:pt-16 pb-16">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] mb-5" style={{ color: TERRA }}>
              <Store size={14} /> {t('w.vendorOnboarding.k57')}
            </p>
            <h1 className="t-display text-dark mb-5">
              {t('w.vendorOnboarding.k58')} {t('w.vendorOnboarding.k59')}{' '}
              <span className="italic" style={{ color: TERRA }}>{t('w.vendorOnboarding.k60')}</span>
            </h1>
            <p className="text-dark/60 text-base md:text-lg max-w-xl mb-8 leading-relaxed">
              {t('w.vendorOnboarding.k61')}
            </p>
            <div className="flex flex-wrap items-center gap-3 mb-9">
              <a href="#inscription"
                className="inline-flex items-center gap-2 text-white font-semibold px-7 py-3.5 rounded-full transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(197,97,26,0.35)]"
                style={{ backgroundColor: TERRA }}>
                {t('w.vendorOnboarding.k62')} <ArrowRight size={18} />
              </a>
              <a href="#comment"
                className="inline-flex items-center gap-2 font-semibold px-7 py-3.5 rounded-full border border-black/15 text-dark hover:bg-white transition-all">
                {t('w.vendorOnboarding.k64')}
              </a>
            </div>
            {/* Who can join */}
            <p className="text-xs font-semibold uppercase tracking-wide text-dark/45 mb-3">{t('w.vendorOnboarding.k65')}</p>
            <div className="flex flex-wrap gap-2">
              {TYPES.map(ty => (
                <span key={ty.id} className="inline-flex items-center gap-2 bg-white rounded-full px-4 py-2 text-sm font-medium text-dark">
                  <ty.Icon size={15} style={{ color: TERRA }} /> {ty.label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative">
            <img src={heroImg} alt="" className="w-full aspect-[4/3] lg:aspect-[5/6] object-cover rounded-[28px]" />
            <div className="absolute left-4 right-4 sm:left-auto sm:right-auto sm:-left-6 bottom-6 sm:max-w-[290px] bg-white rounded-2xl p-4 shadow-[0_18px_40px_rgba(0,0,0,0.14)] flex items-start gap-3">
              <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: SOFT }}>
                <Percent size={18} style={{ color: TERRA }} />
              </span>
              <div>
                <p className="font-semibold text-dark text-sm">{t('w.vendorOnboarding.k3')}</p>
                <p className="text-dark/55 text-xs leading-relaxed mt-0.5">{t('w.vendorOnboarding.k4')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="px-6 md:px-12 lg:px-20 pb-20">
        <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {VALUE_PROPS.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-white rounded-2xl p-4 md:p-6">
              <div className="w-10 h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center mb-3 md:mb-4" style={{ backgroundColor: SOFT }}>
                <Icon size={20} style={{ color: TERRA }} />
              </div>
              <h3 className="font-semibold text-dark text-sm md:text-base mb-1.5 leading-snug">{title}</h3>
              <p className="text-dark/55 text-xs md:text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sign-up — stepper panel + form */}
      <section id="inscription" className="px-4 md:px-12 lg:px-20 pb-24 scroll-mt-24">
        <div className="max-w-6xl mx-auto bg-white rounded-[28px] overflow-hidden grid lg:grid-cols-[340px_1fr] shadow-[0_24px_60px_rgba(0,0,0,0.06)]">

          {/* Left panel */}
          <aside className="text-white p-7 md:p-9" style={{ backgroundColor: INK }}>
            <p className="text-xs font-bold uppercase tracking-[0.18em] mb-3" style={{ color: '#e08a4a' }}>{t('w.vendorOnboarding.k57')}</p>
            <h2 className="font-serif text-2xl md:text-[1.7rem] font-bold leading-tight mb-6">{t('w.vendorOnboarding.k67')}</h2>

            {/* Mobile: compact progress */}
            <div className="lg:hidden">
              <div className="flex justify-between text-xs text-white/60 mb-2">
                <span className="text-white font-semibold">{STEPS[step]}</span>
                <span>{t('w.vendorOnboarding.k66')} {step + 1} / {STEPS.length}</span>
              </div>
              <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%`, backgroundColor: TERRA }} />
              </div>
            </div>

            {/* Desktop: vertical stepper */}
            <ol className="hidden lg:block mb-10">
              {STEPS.map((label, i) => {
                const done = i < step
                const active = i === step
                return (
                  <li key={label} className="relative flex items-center gap-3.5 pb-6 last:pb-0">
                    {i < STEPS.length - 1 && (
                      <span className="absolute left-[15px] top-8 bottom-0 w-px" style={{ backgroundColor: done ? TERRA : 'rgba(255,255,255,0.15)' }} />
                    )}
                    <span className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all"
                      style={done || active
                        ? { backgroundColor: TERRA, color: '#fff' }
                        : { border: '1px solid rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.55)' }}>
                      {done ? <Check size={14} strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={`text-sm ${active ? 'text-white font-semibold' : done ? 'text-white/80' : 'text-white/45'}`}>{label}</span>
                  </li>
                )
              })}
            </ol>

            <ul className="hidden lg:block space-y-3 pt-6 border-t border-white/10">
              {[
                { Icon: Percent, text: t('w.vendorOnboarding.k3') },
                { Icon: Clock, text: t('w.vendorOnboarding.k12') },
                { Icon: ShieldCheck, text: t('w.vendorOnboarding.k5') },
              ].map(({ Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5 text-sm text-white/70">
                  <Icon size={16} className="mt-0.5 flex-shrink-0" style={{ color: '#e08a4a' }} /> {text}
                </li>
              ))}
            </ul>
          </aside>

          {/* Form */}
          <div className="p-6 sm:p-9 md:p-12">
            <div className="max-w-xl">

            {/* Step 0: Type & Nom */}
            {step === 0 && (
              <div>
                <h3 className="font-serif text-2xl font-bold text-dark mb-1">{t('w.vendorOnboarding.k29')}</h3>
                <p className="text-dark/55 text-sm mb-7">{t('w.vendorOnboarding.k68')}</p>

                <div className="grid grid-cols-3 gap-3 mb-7">
                  {TYPES.map(ty => {
                    const on = form.type === ty.id
                    return (
                      <button key={ty.id} type="button" onClick={() => set('type', ty.id)} aria-pressed={on}
                        className="relative p-4 rounded-2xl border-2 text-center transition-all hover:border-black/20"
                        style={on ? { borderColor: TERRA, backgroundColor: SOFT } : { borderColor: 'rgba(0,0,0,0.08)' }}>
                        {on && (
                          <span className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: TERRA }}>
                            <Check size={12} strokeWidth={3} className="text-white" />
                          </span>
                        )}
                        <div className="flex justify-center mb-2">
                          <ty.Icon size={24} style={{ color: on ? TERRA : 'rgba(31,31,31,0.45)' }} />
                        </div>
                        <div className={`text-xs font-semibold ${on ? 'text-dark' : 'text-dark/60'}`}>{ty.label}</div>
                      </button>
                    )
                  })}
                </div>

                <div className="space-y-5">
                  <div>
                    <label className={LABEL_CLS}>{t('w.vendorOnboarding.k69')}</label>
                    <input value={form.name} onChange={e => set('name', e.target.value)}
                      placeholder={t('w.vendorOnboarding.k70')} className={INPUT_CLS} />
                    <FieldError msg={stepErrors.name} />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>{t('w.vendorOnboarding.k71')}</label>
                    <textarea value={form.description} onChange={e => set('description', e.target.value)}
                      rows={3} placeholder={t('w.vendorOnboarding.k72')} className={`${INPUT_CLS} resize-none`} />
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: Localisation */}
            {step === 1 && (
              <div>
                <h3 className="font-serif text-2xl font-bold text-dark mb-1">{t('w.vendorOnboarding.k73')}</h3>
                <p className="text-dark/55 text-sm mb-7">
                  {isHomecook ? t('w.vendorOnboarding.k74') : t('w.vendorOnboarding.k75')}
                </p>
                <div className="space-y-5">
                  <div>
                    <label className={LABEL_CLS}>{t('w.vendorOnboarding.k76')}</label>
                    <Select value={form.city} onChange={v => set('city', v)}>
                      <option value="">{t('w.vendorOnboarding.k77')}</option>
                      {VILLES.map(v => <option key={v} value={v}>{v}</option>)}
                    </Select>
                    <FieldError msg={stepErrors.city} />
                  </div>

                  {isHomecook ? (
                    <div className="flex items-start gap-3 rounded-xl px-4 py-3.5" style={{ backgroundColor: SOFT }}>
                      <Lock size={16} className="mt-0.5 flex-shrink-0" style={{ color: TERRA }} />
                      <p className="text-dark/70 text-sm leading-relaxed">{t('w.vendorOnboarding.k78')}</p>
                    </div>
                  ) : (
                    <div>
                      <label className={LABEL_CLS}>{t('w.vendorOnboarding.k79')}</label>
                      <input value={form.address} onChange={e => set('address', e.target.value)}
                        placeholder={t('w.vendorOnboarding.k80')} className={INPUT_CLS} />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Cuisine & Horaires */}
            {step === 2 && (
              <div>
                <h3 className="font-serif text-2xl font-bold text-dark mb-1">{t('w.vendorOnboarding.k81')}</h3>
                <p className="text-dark/55 text-sm mb-7">{t('w.vendorOnboarding.k82')}</p>
                <div className="space-y-5">
                  <div>
                    <label className={LABEL_CLS}>{t('w.vendorOnboarding.k83')}</label>
                    <Select value={form.cuisine} onChange={v => set('cuisine', v)}>
                      <option value="">{t('w.vendorOnboarding.k84')}</option>
                      {TABS.filter(tab => tab.id !== 'all').map(tab => (
                        <option key={tab.id} value={tab.id}>{tab.label}</option>
                      ))}
                      <option value="__custom__">{t('w.vendorOnboarding.k85')}</option>
                    </Select>
                    <FieldError msg={stepErrors.cuisine} />
                    {form.cuisine === '__custom__' && (
                      <input value={form.cuisineCustom} onChange={e => set('cuisineCustom', e.target.value)}
                        placeholder={t('w.vendorOnboarding.k86')} className={`${INPUT_CLS} mt-2`} />
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLS}>{t('w.vendorOnboarding.k87')}</label>
                    <Select value={form.joursOuverture} onChange={v => set('joursOuverture', v)}>
                      {JOURS_OPTIONS.map(j => <option key={j} value={j}>{j}</option>)}
                    </Select>
                  </div>

                  {form.joursOuverture !== 'Sur commande uniquement' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_CLS}>{t('w.vendorOnboarding.k88')}</label>
                        <Select value={form.heureOuverture} onChange={v => set('heureOuverture', v)}>
                          {HEURE_OPTIONS.map(h => <option key={h} value={h}>{h}</option>)}
                        </Select>
                      </div>
                      <div>
                        <label className={LABEL_CLS}>{t('w.vendorOnboarding.k89')}</label>
                        <Select value={form.heureFermeture} onChange={v => set('heureFermeture', v)}>
                          {HEURE_OPTIONS.map(h => <option key={h} value={h}>{h}</option>)}
                        </Select>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium" style={{ backgroundColor: SOFT, color: TERRA_DEEP }}>
                    <Clock size={15} className="flex-shrink-0" /> {t('w.vendorOnboarding.k90')} {hoursString}
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Contact */}
            {step === 3 && (
              <div>
                <h3 className="font-serif text-2xl font-bold text-dark mb-1">{t('w.vendorOnboarding.k91')}</h3>
                <p className="text-dark/55 text-sm mb-7">{t('w.vendorOnboarding.k92')}</p>
                <div className="space-y-5">
                  {[
                    { key: 'phone',    label: t('w.vendorOnboarding.k93'), Icon: Phone },
                    { key: 'whatsapp', label: 'WhatsApp',  Icon: MessageCircle },
                  ].map(f => {
                    const val = (form as Record<string, string>)[f.key]
                    return (
                      <div key={f.key}>
                        <label className={LABEL_CLS}><f.Icon size={12} /> {f.label}</label>
                        <div className="flex rounded-xl overflow-hidden border border-black/10 bg-white focus-within:border-[#c5611a] focus-within:ring-4 focus-within:ring-[#c5611a]/10 transition-all">
                          <span className="px-4 py-3 text-sm font-semibold flex items-center select-none flex-shrink-0 text-dark/70 border-r border-black/[0.08]" style={{ backgroundColor: CREAM }}>
                            +212
                          </span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            value={val}
                            onChange={e => set(f.key, formatPhone(e.target.value))}
                            maxLength={MAX_LOCAL_DIGITS}
                            placeholder="6 12 34 56 78"
                            className="flex-1 min-w-0 px-4 py-3 text-dark text-sm placeholder:text-dark/35 focus:outline-none"
                          />
                          <span className={`flex items-center pr-3 text-xs font-medium flex-shrink-0 ${val.length === MAX_LOCAL_DIGITS ? 'text-green-600' : 'text-dark/35'}`}>
                            {val.length}/{MAX_LOCAL_DIGITS}
                          </span>
                        </div>
                        <FieldError msg={stepErrors[f.key]} />
                      </div>
                    )
                  })}

                  <div>
                    <label className={LABEL_CLS}><Instagram size={12} /> {t('w.vendorOnboarding.k95')}</label>
                    <div className="flex rounded-xl overflow-hidden border border-black/10 bg-white focus-within:border-[#c5611a] focus-within:ring-4 focus-within:ring-[#c5611a]/10 transition-all">
                      <span className="px-4 py-3 text-dark/50 text-sm flex items-center select-none flex-shrink-0 border-r border-black/[0.08]" style={{ backgroundColor: CREAM }}>@</span>
                      <input
                        value={form.instagram}
                        onChange={e => set('instagram', e.target.value.replace('@', ''))}
                        placeholder="monrestaurant"
                        className="flex-1 min-w-0 px-3 py-3 text-dark text-sm placeholder:text-dark/35 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Confirmation */}
            {step === 4 && (
              <div className="py-2">
                <div className="w-14 h-14 rounded-full flex items-center justify-center mb-5" style={{ backgroundColor: SOFT }}>
                  <Sparkles size={26} style={{ color: TERRA }} />
                </div>
                <h3 className="font-serif text-2xl font-bold text-dark mb-2">{t('w.vendorOnboarding.k96')}</h3>
                <p className="text-dark/60 text-sm mb-7 leading-relaxed">
                  {t('w.vendorOnboarding.k67')} <span className="text-dark font-semibold">"{form.name || t('w.vendorOnboarding.k97')}"</span> {t('w.vendorOnboarding.k98')}
                </p>
                <div className="rounded-2xl border border-black/[0.08] divide-y divide-black/[0.06] mb-2">
                  {[
                    [t('w.vendorOnboarding.k99'),  form.name || '—'],
                    [t('w.vendorOnboarding.k100'), form.city || '—'],
                    [t('w.vendorOnboarding.k101'), form.cuisine === '__custom__' ? (form.cuisineCustom || t('w.vendorOnboarding.k102')) : (CUISINE_MAP[form.cuisine]?.label || form.cuisine || '—')],
                    [t('w.vendorOnboarding.k103'), hoursString],
                    [t('w.vendorOnboarding.k32'),  form.phone ? `+212 ${form.phone}` : form.whatsapp ? `+212 ${form.whatsapp}` : '—'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 text-sm px-4 py-3">
                      <span className="text-dark/50">{k}</span>
                      <span className="text-dark font-medium text-right">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex gap-3 mt-8">
              {step > 0 && step < 4 && (
                <button type="button" onClick={prev}
                  className="flex-1 py-3.5 rounded-xl border border-black/15 text-dark text-sm font-medium hover:bg-black/[0.03] transition-all">
                  {t('w.vendorOnboarding.k104')}
                </button>
              )}
              {step < 3 && (
                <button type="button" onClick={validateAndNext}
                  className={`flex-[2] py-3.5 ${primaryBtn}`} style={{ backgroundColor: TERRA }}>
                  {t('w.vendorOnboarding.k105')}
                </button>
              )}
              {step === 3 && (
                <button type="button" onClick={handleSubmit} disabled={submitting}
                  className={`flex-[2] py-3.5 flex items-center justify-center gap-2 ${primaryBtn}`} style={{ backgroundColor: TERRA }}>
                  {submitting ? t('w.vendorOnboarding.k106') : <><span>{t('w.vendorOnboarding.k107')}</span><Check size={16} /></>}
                </button>
              )}
              {step === 4 && (
                <button type="button" onClick={handleFinish}
                  className={`w-full py-3.5 ${primaryBtn}`} style={{ backgroundColor: TERRA }}>
                  {t('w.vendorOnboarding.k108')}
                </button>
              )}
            </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="comment" className="px-6 md:px-12 lg:px-20 py-20 bg-white scroll-mt-24">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.18em] mb-3" style={{ color: TERRA }}>{t('w.vendorOnboarding.k63')}</p>
          <h2 className="t-h2 text-dark mb-12">{t('w.vendorOnboarding.k64')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {VENDOR_STEPS.map((s, i) => (
              <div key={s.title} className="border-t-2 pt-5" style={{ borderColor: i === 0 ? TERRA : 'rgba(0,0,0,0.08)' }}>
                <p className="font-serif text-3xl font-bold mb-3" style={{ color: TERRA }}>{String(i + 1).padStart(2, '0')}</p>
                <h3 className="font-semibold text-dark mb-1.5">{s.title}</h3>
                <p className="text-dark/55 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 md:px-12 lg:px-20 py-20">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_1.4fr] gap-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] mb-3" style={{ color: TERRA }}>{t('w.vendorOnboarding.k109')}</p>
            <h2 className="t-h2 text-dark">{t('w.vendorOnboarding.k110')}</h2>
          </div>
          <div className="bg-white rounded-2xl px-6">
            {FAQ_ITEMS.map((item, i) => (
              <FaqItem key={item.q} q={item.q} a={item.a} open={openFaq === i} onToggle={() => setOpenFaq(openFaq === i ? null : i)} />
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 md:px-12 lg:px-20 pb-20">
        <div className="max-w-6xl mx-auto rounded-[28px] px-8 py-14 md:px-14 flex flex-col md:flex-row md:items-center md:justify-between gap-6" style={{ backgroundColor: INK }}>
          <div>
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-white mb-2">{t('w.vendorOnboarding.k111')}</h2>
            <p className="text-white/60 text-sm">{t('w.vendorOnboarding.k112')}</p>
          </div>
          <a href="#inscription"
            className="inline-flex items-center justify-center gap-2 text-white font-semibold px-7 py-3.5 rounded-full transition-all hover:-translate-y-0.5 flex-shrink-0"
            style={{ backgroundColor: TERRA }}>
            {t('w.vendorOnboarding.k62')} <ArrowRight size={18} />
          </a>
        </div>
      </section>
    </div>
  )
}

import { useState } from 'react'
import type React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CheckCircle, Clock, Mail, MapPin, MessageCircle } from 'lucide-react'
import { contactSchema, flattenErrors } from '@diatable/core'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import dish from '../assets/top-view-shakh-plov-delicious.jpg'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'
const EMAIL = 'contact@datable.ma'
const WHATSAPP = '+212 76 18 41 41'

const REASON_KEYS = ['reason_order', 'reason_general', 'reason_vendor', 'reason_press', 'reason_other'] as const
type ReasonKey = (typeof REASON_KEYS)[number]

/**
 * Contact, editorial direction: a large title, then a dark panel with the
 * ways to reach us (e-mail and WhatsApp clickable, office, hours, "you
 * cook?") beside a form whose subject is picked with pills, with an
 * optional order number.
 */
export default function Contact() {
  const { t } = useTranslation()
  const ref = useScrollReveal()
  const { profile } = useAuth()
  const isVendor = profile?.role === 'vendor'
  const [reason, setReason] = useState<ReasonKey | null>(null)
  const [form, setForm] = useState({ name: profile?.full_name ?? '', email: '', order: '', message: '' })
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')
  const reasons = REASON_KEYS.filter(k => !(isVendor && k === 'reason_vendor'))
  const set = (k: keyof typeof form, v: string) => setForm(p => ({ ...p, [k]: v }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFieldErrors({})
    setSubmitError('')
    const message = form.order.trim() ? `${t('contact_page.order_prefix', { id: form.order.trim().toUpperCase() })} ${form.message.trim()}` : form.message.trim()
    const payload = { name: form.name, email: form.email, reason: reason ? t(`contact_page.${reason}`) : '', message }
    const result = contactSchema.safeParse(payload)
    if (!result.success) { setFieldErrors(flattenErrors(result.error)); return }
    setLoading(true)
    const { error } = await (supabase.from('contact_messages') as any).insert({ // eslint-disable-line @typescript-eslint/no-explicit-any
      name: payload.name.trim(), email: payload.email.trim(), reason: payload.reason || null, message: payload.message,
    })
    setLoading(false)
    if (error) { setSubmitError(t('common.error')); return }
    setSubmitted(true)
  }

  const field = 'w-full rounded-2xl border-[1.5px] bg-white px-4 py-3.5 text-base outline-none transition-colors focus:border-[#1f1a17]'
  const label = 'flex flex-col gap-2 text-sm font-bold'

  return (
    <div ref={ref} style={{ backgroundColor: PAPER, color: INK }}>
      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-36 md:pt-44 pb-8 flex items-end justify-between gap-10">
        <div data-reveal>
          <h1 className="font-serif font-black leading-none tracking-[-0.02em]" style={{ fontSize: 'clamp(2.6rem, 5vw, 4.2rem)' }}>
            {t('contact_page.big_title_before')}
          </h1>
          <p className="mt-4 max-w-xl text-lg md:text-xl leading-relaxed" style={{ color: '#4a3f38' }}>{t('contact_page.big_subtitle')}</p>
        </div>
        <div className="hidden lg:block relative w-[300px] h-[170px] flex-none" data-reveal data-delay="0.1s" aria-hidden="true">
          <img src={dish} alt="" className="absolute inset-0 w-full h-full object-cover rounded-[999px] shadow-[0_24px_50px_-28px_rgba(31,26,23,0.55)]" style={{ transform: 'rotate(-4deg)' }} />
          <span className="absolute -left-4 -bottom-3 rounded-full px-4 py-2 text-sm font-extrabold text-white" style={{ backgroundColor: TERRA }}>{t('contact_page.hours_value')}</span>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-6 pb-24 flex flex-wrap items-start gap-6">
        {/* Ways to reach us */}
        <aside className="flex-[1_1_340px] rounded-[32px] p-7 md:p-8 flex flex-col" style={{ backgroundColor: INK, color: '#fff' }} data-reveal>
          <a href={`mailto:${EMAIL}`} className="group flex items-center gap-4 py-4 border-b border-white/10">
            <span className="w-12 h-12 rounded-full flex items-center justify-center flex-none" style={{ backgroundColor: TERRA }}><Mail size={20} /></span>
            <span className="flex-1"><span className="block text-[13px]" style={{ color: '#d8c9bf' }}>{t('contact_page.info_email')}</span><span className="text-lg font-bold">{EMAIL}</span></span>
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" style={{ color: '#f0a37e' }} />
          </a>
          <a href={`https://wa.me/${WHATSAPP.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="group flex items-center gap-4 py-4 border-b border-white/10">
            <span className="w-12 h-12 rounded-full flex items-center justify-center flex-none bg-white/10"><MessageCircle size={20} /></span>
            <span className="flex-1"><span className="block text-[13px]" style={{ color: '#d8c9bf' }}>{t('contact_page.info_whatsapp')}</span><span className="text-lg font-bold">{WHATSAPP}</span></span>
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" style={{ color: '#f0a37e' }} />
          </a>
          <div className="flex items-center gap-4 py-4 border-b border-white/10">
            <span className="w-12 h-12 rounded-full flex items-center justify-center flex-none bg-white/10"><MapPin size={20} /></span>
            <span><span className="block text-[13px]" style={{ color: '#d8c9bf' }}>{t('contact_page.info_office')}</span><span className="text-lg font-bold">Casablanca, Maroc</span></span>
          </div>
          <div className="flex items-center gap-4 py-4">
            <span className="w-12 h-12 rounded-full flex items-center justify-center flex-none bg-white/10"><Clock size={20} /></span>
            <span><span className="block text-[13px]" style={{ color: '#d8c9bf' }}>{t('contact_page.info_hours')}</span><span className="text-lg font-bold">{t('contact_page.hours_value')}</span></span>
          </div>
          {!isVendor && (
            <div className="mt-3 rounded-[20px] bg-white/[0.06] p-5">
              <span className="block font-serif text-[22px] font-extrabold">{t('contact_page.cook_title')}</span>
              <span className="block text-[15px] mt-1 mb-4" style={{ color: '#d8c9bf' }}>{t('contact_page.cook_body')}</span>
              <Link to="/devenir-vendeur" className="inline-block rounded-full px-5 py-3 font-extrabold" style={{ backgroundColor: PAPER, color: INK }}>{t('contact_page.cook_cta')}</Link>
            </div>
          )}
        </aside>

        {/* Form */}
        <div className="flex-[2_1_520px] rounded-[32px] p-7 md:p-9" style={{ backgroundColor: '#fffdf9', border: '1px solid #e8dfd2' }} data-reveal data-delay="0.1s">
          {submitted ? (
            <div className="py-10 text-center flex flex-col items-center gap-4">
              <CheckCircle size={56} style={{ color: '#1a8f4c' }} />
              <h2 className="font-serif text-3xl font-black">{t('contact_page.success_title')}</h2>
              <p style={{ color: '#4a3f38' }}>{t('contact_page.success_body')}</p>
              <button onClick={() => { setSubmitted(false); setForm(f => ({ ...f, order: '', message: '' })) }} className="rounded-full px-6 py-3 font-bold text-white" style={{ backgroundColor: TERRA }}>
                {t('contact_page.send_another')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
              <fieldset className="flex flex-col gap-3">
                <legend className="text-[15px] font-bold mb-3">{t('contact_page.about_label')}</legend>
                <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={t('contact_page.about_label')}>
                  {reasons.map(k => {
                    const on = reason === k
                    return (
                      <button
                        key={k}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setReason(k)}
                        className="rounded-full px-[18px] py-[11px] text-[15px] font-bold border-[1.5px] transition-colors"
                        style={on ? { backgroundColor: INK, borderColor: INK, color: '#fff' } : { borderColor: '#d9cfc2', color: INK }}
                      >
                        {t(`contact_page.${k}`)}
                      </button>
                    )
                  })}
                </div>
                {fieldErrors.reason && <p className="text-red-600 text-sm">{fieldErrors.reason}</p>}
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={label}>{t('contact_page.name_label')}
                  <input value={form.name} onChange={e => set('name', e.target.value)} placeholder={t('contact_page.name_placeholder')} autoComplete="name" className={field} style={{ borderColor: fieldErrors.name ? '#dc2626' : '#d9cfc2' }} />
                  {fieldErrors.name && <span className="text-red-600 text-sm font-medium">{fieldErrors.name}</span>}
                </label>
                <label className={label}>{t('contact_page.email_label')}
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder={t('contact_page.email_placeholder')} autoComplete="email" className={field} style={{ borderColor: fieldErrors.email ? '#dc2626' : '#d9cfc2' }} />
                  {fieldErrors.email && <span className="text-red-600 text-sm font-medium">{fieldErrors.email}</span>}
                </label>
              </div>

              {reason === 'reason_order' && (
                <label className={label}>
                  <span>{t('contact_page.order_label')} <span className="font-medium" style={{ color: '#6b5d54' }}>{t('contact_page.order_optional')}</span></span>
                  <input value={form.order} onChange={e => set('order', e.target.value)} placeholder="3F9A21C0" className={field} style={{ borderColor: '#d9cfc2' }} />
                </label>
              )}

              <label className={label}>{t('contact_page.message_label')}
                <textarea value={form.message} onChange={e => set('message', e.target.value)} rows={5} placeholder={t('contact_page.message_placeholder_short')} className={`${field} resize-y`} style={{ borderColor: fieldErrors.message ? '#dc2626' : '#d9cfc2' }} />
                {fieldErrors.message && <span className="text-red-600 text-sm font-medium">{fieldErrors.message}</span>}
              </label>

              {submitError && <p className="text-red-600 text-sm">{submitError}</p>}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span />
                <button type="submit" disabled={loading} className="rounded-full px-7 py-4 text-base font-extrabold text-white disabled:opacity-60 transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>
                  {loading ? t('contact_page.sending') : t('contact_page.send')}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}

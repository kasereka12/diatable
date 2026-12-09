import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { analyticsEnabled } from '../lib/analytics'
import { OPEN_CONSENT_EVENT, readConsent, saveConsent } from '../lib/consent'

const INK = '#1f1a17'
const CARD = '#fffdf9'
const LINE = '#e8dfd2'
const TERRA = '#a8481c'
const MUTED = '#6b5d54'

/** A two-state switch. */
function Toggle({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange?: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      onClick={() => onChange?.(!on)}
      className="relative w-11 h-6 rounded-full flex-none transition-colors disabled:opacity-60"
      style={{ backgroundColor: on ? INK : '#d9cfc2' }}>
      <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: on ? 22 : 2 }} />
    </button>
  )
}

/**
 * Cookie banner. Shown on the first visit (and again after 6 months) only
 * when something actually needs consent (Google Analytics configured);
 * "Accept" and "Refuse" have the same weight, as the CNIL asks. The footer
 * link "Manage cookies" reopens it with the details.
 */
export default function CookieConsent() {
  const { t } = useTranslation()
  const needed = analyticsEnabled()
  const [open, setOpen] = useState(() => needed && !readConsent())
  const [details, setDetails] = useState(false)
  const [analytics, setAnalytics] = useState(() => readConsent()?.analytics ?? false)

  useEffect(() => {
    const reopen = () => { setAnalytics(readConsent()?.analytics ?? false); setDetails(true); setOpen(true) }
    window.addEventListener(OPEN_CONSENT_EVENT, reopen)
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen)
  }, [])

  if (!open) return null

  const decide = (a: boolean) => { saveConsent({ analytics: a, marketing: false }); setOpen(false); setDetails(false) }

  return (
    <div className="fixed inset-x-0 bottom-0 z-[300] p-3 sm:p-5 pointer-events-none" role="dialog" aria-modal="false" aria-label={t('consent.title')}>
      <div className="pointer-events-auto mx-auto max-w-3xl rounded-[24px] p-5 sm:p-6 animate-[fadeIn_.2s_ease-out]"
        style={{ backgroundColor: CARD, color: INK, border: `1px solid ${LINE}`, boxShadow: '0 24px 60px -24px rgba(31,26,23,0.45)' }}>
        <p className="t-h4">{t('consent.title')}</p>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: '#4a3f38' }}>
          {t('consent.body')}{' '}
          <Link to="/confidentialite#cookies" className="font-bold underline underline-offset-4" style={{ color: INK }}>{t('consent.learn_more')}</Link>
        </p>

        {details && (
          <ul className="mt-4 rounded-2xl overflow-hidden" style={{ border: `1px solid ${LINE}` }}>
            <li className="flex items-start gap-4 px-4 py-3.5">
              <div className="flex-1">
                <p className="font-bold text-sm">{t('consent.necessary')}</p>
                <p className="text-sm mt-0.5" style={{ color: MUTED }}>{t('consent.necessary_body')}</p>
              </div>
              <Toggle on disabled label={t('consent.necessary')} />
            </li>
            <li className="flex items-start gap-4 px-4 py-3.5" style={{ borderTop: `1px solid ${LINE}` }}>
              <div className="flex-1">
                <p className="font-bold text-sm">{t('consent.analytics')}</p>
                <p className="text-sm mt-0.5" style={{ color: MUTED }}>{t('consent.analytics_body')}</p>
              </div>
              <Toggle on={analytics} onChange={setAnalytics} label={t('consent.analytics')} />
            </li>
          </ul>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => decide(false)} className="flex-1 sm:flex-none rounded-full px-5 py-3 text-sm font-bold border-[1.5px]" style={{ borderColor: INK }}>
            {t('consent.refuse')}
          </button>
          <button type="button" onClick={() => decide(true)} className="flex-1 sm:flex-none rounded-full px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: INK }}>
            {t('consent.accept')}
          </button>
          {details ? (
            <button type="button" onClick={() => decide(analytics)} className="w-full sm:w-auto sm:ml-auto rounded-full px-5 py-3 text-sm font-bold" style={{ color: TERRA }}>
              {t('consent.save')}
            </button>
          ) : (
            <button type="button" onClick={() => setDetails(true)} className="w-full sm:w-auto sm:ml-auto rounded-full px-5 py-3 text-sm font-bold" style={{ color: TERRA }}>
              {t('consent.customize')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

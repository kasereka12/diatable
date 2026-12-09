import { CONSENT_EVENT, readConsent, type Consent } from './consent'

/**
 * Google Analytics 4, loaded only after the visitor accepts the "audience"
 * cookies. Without VITE_GA_MEASUREMENT_ID (G-XXXXXXX) nothing is loaded.
 * Page views are sent by usePageViews (router), key steps by track().
 * IP and ads signals are off; no personal data (name, email, phone) is sent.
 */
const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Gtag }
}

let loaded = false

function gtag(...args: unknown[]) {
  window.dataLayer = window.dataLayer || []
  // GA expects the arguments object itself.
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments)
  void args
}

function load() {
  if (loaded || !GA_ID || typeof document === 'undefined') return
  loaded = true
  window.gtag = gtag as Gtag
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  gtag('js', new Date())
  gtag('config', GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false })
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
  document.head.appendChild(s)
}

/** Removes the GA cookies after a refusal (they live on this domain). */
function clearGaCookies() {
  const host = window.location.hostname
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`]
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim()
    if (!/^_ga/.test(name)) continue
    for (const d of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`
  }
}

function apply(consent: Consent | null) {
  if (consent?.analytics) { load(); window.gtag?.('consent', 'update', { analytics_storage: 'granted' }) }
  else if (loaded) { window.gtag?.('consent', 'update', { analytics_storage: 'denied' }); clearGaCookies() }
}

/** Call once at start: loads GA if already accepted, and follows later choices. */
export function initAnalytics() {
  if (!GA_ID || typeof window === 'undefined') return
  apply(readConsent())
  window.addEventListener(CONSENT_EVENT, e => apply((e as CustomEvent<Consent>).detail))
}

export const analyticsEnabled = () => !!GA_ID

/** A page view (called on each route change). */
export function trackPage(path: string) {
  if (!loaded || !GA_ID) return
  window.gtag?.('event', 'page_view', { page_path: path, page_location: window.location.href, page_title: document.title })
}

/** A key step: add_to_cart, begin_checkout, purchase, sign_up, login… (no personal data). */
export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (!loaded || !GA_ID) return
  window.gtag?.('event', event, params)
}

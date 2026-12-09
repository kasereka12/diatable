/**
 * Cookie consent: what the visitor accepted, kept in localStorage (no cookie).
 *
 * - necessary: always on (session, cart, language, cache). Not asked.
 * - analytics: Google Analytics. Off until the visitor accepts.
 * - marketing: advertising pixels (Meta, TikTok…). None installed yet; the
 *   category exists so the banner does not change the day one is added.
 *
 * A choice is kept 6 months, then asked again (CNIL guidance: at most 13
 * months for an acceptance, re-ask a refusal after some time).
 */
export interface Consent { analytics: boolean; marketing: boolean; at: string; v: 1 }

const KEY = 'diatable-consent'
const MAX_AGE = 182 * 24 * 60 * 60 * 1000
export const CONSENT_EVENT = 'diatable:consent'
export const OPEN_CONSENT_EVENT = 'diatable:consent-open'

export function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Consent
    if (c.v !== 1 || Date.now() - new Date(c.at).getTime() > MAX_AGE) return null
    return c
  } catch { return null }
}

export function saveConsent(choice: { analytics: boolean; marketing: boolean }): Consent {
  const c: Consent = { ...choice, at: new Date().toISOString(), v: 1 }
  try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* private mode: asked again next time */ }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: c }))
  return c
}

/** Opens the banner again (footer link "Manage cookies"). */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))
}

import { useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { getLocales } from 'expo-localization'
import { i18nResources, PHONE_OTP_CHANNEL_LABEL } from '@diatable/core'

export type AppLanguage = keyof typeof i18nResources

const SUPPORTED = Object.keys(i18nResources) as AppLanguage[]
const FALLBACK: AppLanguage = 'fr'

/** First device language DiaTable supports, French otherwise. */
export function deviceLanguage(): AppLanguage {
  for (const locale of getLocales()) {
    const code = locale.languageCode as AppLanguage | null
    if (code && SUPPORTED.includes(code)) return code
  }
  return FALLBACK
}

const i18n = createInstance()

// Resources are bundled, so init completes synchronously: the first render
// is already translated. initReactI18next makes this instance the one
// useTranslation() reads, without a provider.
void i18n.use(initReactI18next).init({
  resources: i18nResources,
  lng: deviceLanguage(),
  fallbackLng: FALLBACK,
  supportedLngs: SUPPORTED,
  interpolation: { escapeValue: false, defaultVariables: { otpChannel: PHONE_OTP_CHANNEL_LABEL } }, // React already escapes
  returnNull: false,
})

// ─── Language chosen in Settings (overrides the device language) ─────────────

const LANGUAGE_KEY = 'diatable.language'

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (SUPPORTED as string[]).includes(value)
}

/** Switches the app language and remembers it on this device. */
export function setAppLanguage(lang: AppLanguage): void {
  void i18n.changeLanguage(lang)
  AsyncStorage.setItem(LANGUAGE_KEY, lang).catch(() => {})
}

/** Applies the saved language at start-up; true once done (or nothing saved). */
export function useSavedLanguage(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_KEY)
      .then(saved => { if (isAppLanguage(saved) && saved !== i18n.language) return i18n.changeLanguage(saved) })
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])
  return ready
}

export default i18n

import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { getLocales } from 'expo-localization'
import { i18nResources } from '@diatable/core'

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
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
})

export default i18n

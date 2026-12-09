import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { i18nResources, setValidationLanguage } from '@diatable/core'

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: i18nResources,
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'en'],
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'datable_lang',
    },
    interpolation: { escapeValue: false },
  })

// Keep shared validation messages and <html lang> in the current language.
const syncLanguage = (lng: string) => {
  setValidationLanguage(lng)
  if (typeof document !== 'undefined') document.documentElement.lang = lng?.startsWith('en') ? 'en' : 'fr'
}
syncLanguage(i18n.language)
i18n.on('languageChanged', syncLanguage)

export default i18n

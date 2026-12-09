import i18n from 'i18next'

/** Locale for dates, times and numbers, following the interface language. */
export function dateLocale(): string {
  return i18n.language?.startsWith('en') ? 'en-GB' : 'fr-FR'
}

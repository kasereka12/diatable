// Translation resources shared by every DiaTable app.
// The i18next setup itself (language detection, persistence) belongs to each app.
import fr from './locales/fr.json'
import en from './locales/en.json'

export { fr, en }

export const i18nResources = {
  fr: { translation: fr },
  en: { translation: en },
}

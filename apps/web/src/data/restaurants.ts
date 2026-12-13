import i18n from 'i18next'
// Cuisine filters and testimonials of the site (no emoji: icons come from Lucide).
export const TABS = [
  { id: 'all',         get label() { return i18n.t('w.restaurants.k23') } },
  { id: 'senegalaise', get label() { return i18n.t('w.restaurants.k24') } },
  { id: 'chinoise',    get label() { return i18n.t('w.restaurants.k25') } },
  { id: 'libanaise',   get label() { return i18n.t('w.restaurants.k26') } },
  { id: 'syrienne',    get label() { return i18n.t('w.restaurants.k27') } },
  { id: 'francaise',   get label() { return i18n.t('w.restaurants.k28') } },
  { id: 'italienne',   get label() { return i18n.t('w.restaurants.k29') } },
  { id: 'nigeriane',   get label() { return i18n.t('w.restaurants.k30') } },
  { id: 'indienne',    get label() { return i18n.t('w.restaurants.k31') } },
  { id: 'bresilienne', get label() { return i18n.t('w.restaurants.k32') } },
]

export const TESTIMONIALS = [
  {
    id: 1,
    initials: 'AS',
    name: 'Aminata S.',
    get origin() { return i18n.t('w.restaurants.k34') },
    get text() { return i18n.t('w.restaurants.k35') },
    rating: 5,
  },
  {
    id: 2,
    initials: 'KM',
    name: 'Karim M.',
    get origin() { return i18n.t('w.restaurants.k37') },
    get text() { return i18n.t('w.restaurants.k38') },
    rating: 5,
  },
  {
    id: 3,
    initials: 'ZW',
    name: 'Zhang Wei',
    get origin() { return i18n.t('w.restaurants.k40') },
    get text() { return i18n.t('w.restaurants.k41') },
    rating: 5,
  },
]

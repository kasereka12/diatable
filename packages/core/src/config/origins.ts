// "Le goût de chez moi": where the customer comes from, the cuisine that
// matches and the city used in the home greeting ("Ce soir, comme à Dakar").
// Kept on the device only (no account field). Labels are translated under
// mobile.origin.country_<code>.

export interface Origin {
  code: string
  /** restaurants.cuisine value. */
  cuisine: string
  flag: string
  city: string
}

export const ORIGINS: readonly Origin[] = [
  { code: 'SN', cuisine: 'senegalaise', flag: '🇸🇳', city: 'Dakar' },
  { code: 'CI', cuisine: 'ivoirienne', flag: '🇨🇮', city: 'Abidjan' },
  { code: 'CD', cuisine: 'congolaise', flag: '🇨🇩', city: 'Kinshasa' },
  { code: 'CM', cuisine: 'camerounaise', flag: '🇨🇲', city: 'Douala' },
  { code: 'NG', cuisine: 'nigeriane', flag: '🇳🇬', city: 'Lagos' },
  { code: 'GH', cuisine: 'ghaneenne', flag: '🇬🇭', city: 'Accra' },
  { code: 'MA', cuisine: 'marocaine', flag: '🇲🇦', city: 'Fès' },
  { code: 'LB', cuisine: 'libanaise', flag: '🇱🇧', city: 'Beyrouth' },
  { code: 'SY', cuisine: 'syrienne', flag: '🇸🇾', city: 'Damas' },
  { code: 'TR', cuisine: 'turque', flag: '🇹🇷', city: 'Istanbul' },
  { code: 'IN', cuisine: 'indienne', flag: '🇮🇳', city: 'Mumbai' },
  { code: 'CN', cuisine: 'chinoise', flag: '🇨🇳', city: 'Shanghai' },
  { code: 'IT', cuisine: 'italienne', flag: '🇮🇹', city: 'Rome' },
  { code: 'FR', cuisine: 'francaise', flag: '🇫🇷', city: 'Paris' },
  { code: 'BR', cuisine: 'bresilienne', flag: '🇧🇷', city: 'Rio' },
]

export function originByCode(code: string | null | undefined): Origin | null {
  return ORIGINS.find(o => o.code === code) ?? null
}

/** Weekday names for the weekly rendezvous, index 0 = Sunday (French). */
export const WEEKDAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const

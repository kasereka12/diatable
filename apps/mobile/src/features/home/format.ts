import type { RestaurantWithPlan } from '@diatable/core'

// Regional-indicator pairs (flag emoji) and variation selectors. Written with
// explicit surrogate ranges rather than \p{…} so it runs on any Hermes build.
const FLAG_OR_VS = /\uD83C[\uDDE6-\uDDFF]|️/g

/** "🇸🇳 Sénégalaise" → "Sénégalaise": the origin is shown as text, never as an emoji (§2). */
export function cleanCuisineLabel(label: string | null | undefined): string {
  return (label ?? '').replace(FLAG_OR_VS, '').replace(/\s+/g, ' ').trim()
}

/** Origin label: "SÉNÉGALAISE · CASABLANCA" (the overline style uppercases it). */
export function originLabel(r: Pick<RestaurantWithPlan, 'cuisine_label' | 'location'>): string {
  return [cleanCuisineLabel(r.cuisine_label), r.location].filter(Boolean).join(' · ')
}

/** 4.6 → "4,6" in French, "4.6" in English. */
export function formatRating(rating: number, language: string): string {
  const s = rating.toFixed(1)
  return language === 'fr' ? s.replace('.', ',') : s
}

/** Delivery window, same rule as the web listing: prep time to prep time + 10 min. */
export function deliveryWindow(prepTimeMin: number | null | undefined): { min: number; max: number } {
  const min = prepTimeMin ?? 15
  return { min, max: min + 10 }
}

export type GreetingKey = 'greeting_morning' | 'greeting_noon' | 'greeting_evening' | 'greeting_night'

/** The Home title changes with the time of day. */
export function greetingKey(date = new Date()): GreetingKey {
  const h = date.getHours()
  if (h >= 5 && h < 11) return 'greeting_morning'
  if (h >= 11 && h < 16) return 'greeting_noon'
  if (h >= 16 && h < 23) return 'greeting_evening'
  return 'greeting_night'
}

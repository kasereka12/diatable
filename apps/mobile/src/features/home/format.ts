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


/** "25–35", or "5" when both bounds are equal ("5–5 min" read as a glitch). Pass as { range }. */
export function minutesRange(w: { min: number; max: number }): { range: string } {
  return { range: w.min === w.max ? String(w.min) : `${w.min}–${w.max}` }
}

/** Spoken preparation window, same rule as minutesRange. */
export function prepA11y(t: (key: string, vars?: Record<string, unknown>) => string, w: { min: number; max: number }): string {
  return w.min === w.max ? t('mobile.restaurant.prep_a11y_one', { count: w.min }) : t('mobile.restaurant.prep_a11y', w)
}

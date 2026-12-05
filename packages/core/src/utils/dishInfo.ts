// Dish information set by the vendor: diet tags and the main allergens.
// Values match the checks on menu_items (migration 20261213); labels are
// translated under dish_info.* in the locales.

export const DIETARY_TAGS = ['halal', 'vegetarien', 'vegan', 'epice'] as const
export type DietaryTag = (typeof DIETARY_TAGS)[number]

export const ALLERGENS = ['arachide', 'lait', 'gluten', 'oeuf', 'poisson', 'fruits_de_mer', 'soja', 'fruits_a_coque', 'sesame'] as const
export type Allergen = (typeof ALLERGENS)[number]

/** Menu filters for the customer: a diet tag to have, or an allergen to avoid. */
export const DISH_FILTERS = ['halal', 'vegetarien', 'vegan', 'sans_arachide', 'sans_gluten', 'sans_lait'] as const
export type DishFilter = (typeof DISH_FILTERS)[number]

interface HasInfo { dietary_tags?: string[] | null; allergens?: string[] | null }

export function matchesDishFilter(item: HasInfo, filter: DishFilter): boolean {
  const tags = item.dietary_tags ?? []
  const allergens = item.allergens ?? []
  switch (filter) {
    case 'halal': return tags.includes('halal')
    case 'vegetarien': return tags.includes('vegetarien') || tags.includes('vegan')
    case 'vegan': return tags.includes('vegan')
    case 'sans_arachide': return !allergens.includes('arachide')
    case 'sans_gluten': return !allergens.includes('gluten')
    case 'sans_lait': return !allergens.includes('lait')
  }
}

/** True when at least one dish carries information, so the filters are worth showing. */
export function menuHasDishInfo(items: HasInfo[]): boolean {
  return items.some(i => (i.dietary_tags?.length ?? 0) > 0 || (i.allergens?.length ?? 0) > 0)
}

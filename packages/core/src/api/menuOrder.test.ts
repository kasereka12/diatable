import { describe, expect, it } from 'vitest'
import type { MenuItem } from '../types/supabase'
import { groupMenuByCategory, menuCategoryRank } from './restaurants'

const dish = (category: string | null) => ({ category }) as unknown as MenuItem

describe('menu category order', () => {
  it('puts a meal in order: starters, mains, other dishes, sides, desserts, drinks', () => {
    const items = ['Boissons', 'Desserts', 'Entrées', 'Grillades', 'Plats', 'Accompagnements'].map(dish)
    expect(Object.keys(groupMenuByCategory(items))).toEqual(['Entrées', 'Plats', 'Grillades', 'Accompagnements', 'Desserts', 'Boissons'])
  })

  it('reads accents, case and English names', () => {
    expect(menuCategoryRank('ENTRÉES')).toBe(0)
    expect(menuCategoryRank('Main dishes')).toBe(1)
    expect(menuCategoryRank('Drinks')).toBe(5)
  })

  it('treats unknown names and dishes without a category as dishes', () => {
    expect(menuCategoryRank('Sauces')).toBe(2)
    expect(Object.keys(groupMenuByCategory([dish('Boissons'), dish(null)]))).toEqual(['Plats Principaux', 'Boissons'])
  })
})

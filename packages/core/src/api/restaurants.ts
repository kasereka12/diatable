import type { DiaTableClient } from './client'
import type {
  MenuByCategory,
  MenuItem,
  Restaurant,
  RestaurantDetail,
  RestaurantWithPlan,
  Review,
  ReviewWithAuthor,
  VendeurStats,
} from '../types/supabase'
import { orderPrepWindow, type PrepWindow } from '../utils/prepTime'
import { ilikeTerm } from '../utils/searchTerm'

// Data loaders shared by every DiaTable app. Each one takes the Supabase client
// as its first argument (no singleton, no env access in core).

// ─── Restaurant listings ─────────────────────────────────────────────────────

export const RESTAURANT_LISTINGS_PAGE_SIZE = 24

export interface RestaurantListingsFilters {
  cuisine?: string
  /** Any of these cuisines (web sidebar). */
  cuisines?: string[]
  /** Slowest dish ready within this many minutes. */
  maxPrep?: number
  city?: string
  minRating?: number
  search?: string
  type?: 'restaurant' | 'homecook' | 'popup'
  /** Only tables with a dish on promotion. */
  promo?: boolean
  /** recommended (default): plan, then reviews. */
  sort?: ListingSort
}

export type ListingSort = 'recommended' | 'rating' | 'fastest' | 'newest'

// Server-side filtered + paginated restaurant listing, backed by the
// restaurant_listings view (restaurants pre-joined with current plan +
// review stats, see migration 20260806). Replaces the old
// fetch-everything-then-filter-in-JS approach in fetchVendeurs, which doesn't
// scale past a small handful of restaurants.
export async function fetchRestaurantListings(
  client: DiaTableClient,
  filters: RestaurantListingsFilters,
  page: number,
): Promise<{ data: RestaurantWithPlan[]; count: number }> {
  const from = page * RESTAURANT_LISTINGS_PAGE_SIZE
  const to = from + RESTAURANT_LISTINGS_PAGE_SIZE - 1

  let query = client
    .from('restaurant_listings')
    .select('*', { count: 'exact' })

  if (filters.type) query = query.eq('type', filters.type)
  if (filters.cuisine && filters.cuisine !== 'all') query = query.eq('cuisine', filters.cuisine)
  if (filters.cuisines?.length) query = query.in('cuisine', filters.cuisines)
  if (filters.maxPrep) query = query.lte('prep_time_max', filters.maxPrep)
  if (filters.city) query = query.eq('location', filters.city)
  if (filters.minRating) query = query.gte('rating', filters.minRating)
  if (filters.promo) query = query.eq('has_promo', true)
  if (filters.search) {
    const term = ilikeTerm(filters.search)
    if (term) query = query.or(`name.ilike.${term},cuisine_label.ilike.${term}`)
  }

  // Every sort ends on id so pages never overlap.
  switch (filters.sort) {
    case 'rating':
      query = query.order('rating', { ascending: false, nullsFirst: false }).order('reviews', { ascending: false })
      break
    case 'fastest':
      query = query.order('prep_time_max', { ascending: true, nullsFirst: false }).order('prep_time_min', { ascending: true, nullsFirst: false })
      break
    case 'newest':
      query = query.order('created_at', { ascending: false })
      break
    default:
      query = query.order('plan_rank', { ascending: false }).order('reviews', { ascending: false })
  }

  const { data, error, count } = await query
    .order('id')
    .range(from, to)

  if (error) throw error
  return { data: (data || []) as unknown as RestaurantWithPlan[], count: count ?? 0 }
}

/**
 * One restaurant as the listings show it (rating and review count computed by
 * the view, current plan). Use it for headers: restaurants' own rating/reviews
 * columns are legacy and stay empty.
 */
export async function fetchRestaurantListing(client: DiaTableClient, id: string): Promise<RestaurantWithPlan | null> {
  const { data, error } = await client
    .from('restaurant_listings')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as RestaurantWithPlan | null) ?? null
}

// ─── Vendeurs (all active restaurants, plan + stats merged client-side) ──────

type SubRow = { vendor_id: string | null; plan: string }

const PLAN_ORDER: Record<string, number> = { premium: 2, pro: 1, free: 0 }

export async function fetchVendeurs(client: DiaTableClient, cuisine?: string): Promise<RestaurantWithPlan[]> {
  const [restResult, subsResult, statsResult] = await Promise.all([
    (() => {
      let q = client.from('restaurants').select('*').eq('is_active', true)
      if (cuisine) q = q.eq('cuisine', cuisine)
      return q
    })(),
    client.from('subscriptions').select('vendor_id, plan').eq('status', 'active'),
    client.from('vendeurs_stats').select('restaurant_id, review_count, avg_rating'),
  ])

  if (restResult.error) throw restResult.error

  const rests    = (restResult.data  || []) as Restaurant[]
  const planMap  = Object.fromEntries(((subsResult.data  || []) as SubRow[]).map(s => [s.vendor_id, s.plan]))
  const statsMap = Object.fromEntries(((statsResult.data || []) as VendeurStats[]).map(s => [s.restaurant_id, s]))

  return rests
    .map(r => {
      const stats = statsMap[r.id] as { review_count: number; avg_rating: number | null } | undefined
      const plan  = (planMap[r.owner_id ?? ''] as RestaurantWithPlan['plan']) || 'free'
      return { ...r, rating: stats?.avg_rating ?? null, reviews: stats?.review_count ?? 0, plan }
    })
    .sort((a, b) => {
      const planDiff = (PLAN_ORDER[b.plan] || 0) - (PLAN_ORDER[a.plan] || 0)
      return planDiff !== 0 ? planDiff : b.reviews - a.reviews
    })
}

// ─── Single vendeur ──────────────────────────────────────────────────────────

export async function fetchVendeur(client: DiaTableClient, id: string): Promise<Restaurant> {
  const { data, error } = await client
    .from('restaurants')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

// Single round-trip: restaurant (incl. trigger-maintained rating/reviews
// count) + menu items. Review *details* are fetched separately and
// paginated via fetchAvis — embedding them here used to pull every review
// row for the restaurant over the wire just to show the latest 20.
export async function fetchVendeurDetail(client: DiaTableClient, id: string): Promise<RestaurantDetail> {
  const { data, error } = await client
    .from('restaurants')
    .select(`
      *,
      menu_items(id, name, description, price, promo_price, category, is_popular, prep_time_min, prep_time_max, image_url, is_available, dietary_tags, allergens, explanation, eaten_with, weekly_day, daily_portions, menu_option_groups(id, menu_item_id, name, min_select, max_select, position, menu_options(id, group_id, name, price_delta, is_available, position)))
    `)
    .eq('id', id)
    .single()

  if (error) throw error

  const rawMenuItems = (data as unknown as { menu_items: MenuItem[] }).menu_items || []
  const menu_items: MenuItem[] = rawMenuItems
    .filter((m: MenuItem) => m.is_available)
    .sort((a: MenuItem, b: MenuItem) => (a.category || '').localeCompare(b.category || ''))

  return { ...(data as unknown as RestaurantDetail), menu_items }
}

// ─── Menu ────────────────────────────────────────────────────────────────────

export async function fetchPlats(client: DiaTableClient, restaurantId: string): Promise<MenuItem[]> {
  const { data, error } = await client
    .from('menu_items')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_available', true)
    .order('category')
  if (error) throw error
  return data || []
}

/**
 * Where a menu category goes in a meal, from its free-text name (vendors type
 * it): starters, then mains, other dishes (grills, sauces…), sides, desserts,
 * drinks. Unknown names count as dishes. A sort by name put "Boissons"
 * first and "Plats" last.
 */
export function menuCategoryRank(category: string): number {
  const c = category.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (/\b(entree|starter|aperitif|apero|mezze|amuse)/.test(c)) return 0
  if (/\b(plat|principa|main|specialit)/.test(c)) return 1
  if (/\b(accompagnement|garniture|side|extra|supplement)/.test(c)) return 3
  if (/\b(dessert|sucre|patisserie|gateau|sweet)/.test(c)) return 4
  if (/\b(boisson|drink|jus|juice|soda|the\b|cafe|bissap)/.test(c)) return 5
  return 2
}

/** Groups menu items by category (items without a category go to 'Plats Principaux'), categories in meal order. */
export function groupMenuByCategory(items: MenuItem[]): MenuByCategory {
  const grouped = items.reduce<MenuByCategory>((acc, item) => {
    const cat = item.category || 'Plats Principaux'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(item)
    return acc
  }, {})
  // Same rank: the order of the query (by name) is kept.
  const names = Object.keys(grouped)
  names.sort((a, b) => menuCategoryRank(a) - menuCategoryRank(b))
  return Object.fromEntries(names.map(n => [n, grouped[n]]))
}

// ─── Avis (reviews) ──────────────────────────────────────────────────────────

type ReviewWithProfile = Review & { profiles?: { full_name: string | null } | null }

export const AVIS_PAGE_SIZE = 10

export async function fetchAvis(
  client: DiaTableClient,
  restaurantId: string,
  page = 0,
  pageSize = AVIS_PAGE_SIZE,
): Promise<{ data: ReviewWithAuthor[]; count: number }> {
  const from = page * pageSize
  const to = from + pageSize - 1
  const { data, error, count } = await client
    .from('reviews')
    .select('*, profiles(full_name)', { count: 'exact' })
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
    .range(from, to)
  if (error) throw error

  return {
    data: ((data || []) as ReviewWithProfile[]).map(review => ({
      ...review,
      initials: (review.profiles?.full_name || 'U')
        .split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2),
      name: review.profiles?.full_name || 'Utilisateur',
      // created_at stays the raw ISO timestamp: each app formats dates in its own locale.
    })),
    count: count ?? 0,
  }
}

/**
 * Preparation window of a cart (see orderPrepWindow): the dishes' own
 * times, read fresh so checkout shows what the vendor entered.
 */
export async function fetchCartPrepWindow(client: DiaTableClient, menuItemIds: string[]): Promise<PrepWindow | null> {
  if (menuItemIds.length === 0) return null
  const { data, error } = await client
    .from('menu_items')
    .select('prep_time_min, prep_time_max')
    .in('id', menuItemIds)
  if (error) throw error
  return orderPrepWindow((data ?? []) as { prep_time_min: number | null; prep_time_max: number | null }[])
}

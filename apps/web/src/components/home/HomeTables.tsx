import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import type { ListingSort } from '@diatable/core'
import { supabase } from '../../lib/supabase'
import TableCard from './TableCard'
import FeaturedTables, { type FeaturedTable } from './FeaturedTables'
import { useListings } from './useListings'
import { plainCuisineLabel } from '../../lib/cuisineLabel'
import Flag, { flagForCuisine } from '../ui/Flag'

/** Tables shown on the home page; the rest is on /restaurants. */
const HOME_LIMIT = 6
const SORTS: ListingSort[] = ['recommended', 'rating', 'fastest', 'newest']
const PREPS = [20, 40, 0] as const
type TypeFilter = 'all' | 'restaurant' | 'homecook'

export function useFeatured() {
  return useQuery({
    queryKey: ['home-featured-tables'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('restaurants')
        .select('id, name, image_url, gradient, cuisine, cuisine_label, location, description, rating, reviews')
        .eq('is_home_featured', true)
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return ((data ?? []) as FeaturedTable[]).map(r => ({ ...r, featured: true }))
    },
  })
}

/**
 * Under the hero, laid out for a desktop: "À la une" (only the tables the
 * admin put forward, one at a time; hidden when there are none), then "Toutes les
 * tables" with a filter sidebar on the left (search, cuisines, type,
 * promotions, 4.5+, preparation time) and a grid of fiches on the right.
 * Only the first 6 fiches are shown, each fading in after the
 * previous one, then a "Voir plus" link to /restaurants.
 * Below lg the sidebar folds behind a "Filtres" button. `pick` comes from the
 * hero: a cuisine to filter on (or none), and the page scrolls to the tables.
 */
/** What the hero asks for: a cuisine to filter on, or words to search, then the page scrolls to the tables. */
export type HomePick = { cuisine: string | null; search?: string; at: number }

export default function HomeTables({ pick }: { pick: HomePick | null }) {
  const { t } = useTranslation()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const [cuisines, setCuisines] = useState<string[]>([])
  const [sort, setSort] = useState<ListingSort>('recommended')
  const [promo, setPromo] = useState(false)
  const [topRated, setTopRated] = useState(false)
  const [maxPrep, setMaxPrep] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)
  const allRef = useRef<HTMLElement>(null)
  const featured = useFeatured()

  useEffect(() => {
    if (!pick) return
    if (pick.cuisine) {
      setCuisines([pick.cuisine])
      allRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else if (pick.search) {
      setSearchInput(pick.search)
      setSearch(pick.search)
      allRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [pick])

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => clearTimeout(id)
  }, [searchInput])

  const filtered = !!search || type !== 'all' || cuisines.length > 0 || promo || topRated || maxPrep > 0
  const base = useListings({})
  const list = useListings({
    search: search || undefined,
    type: type === 'all' ? undefined : type,
    cuisines: cuisines.length ? cuisines : undefined,
    promo: promo || undefined,
    minRating: topRated ? 4.5 : undefined,
    maxPrep: maxPrep || undefined,
    sort: sort === 'recommended' ? undefined : sort,
  })

  const baseItems = useMemo(() => base.data?.pages.flatMap(p => p.data) ?? [], [base.data])
  const items = useMemo(() => list.data?.pages.flatMap(p => p.data) ?? [], [list.data])
  const count = list.data?.pages[0]?.count ?? 0
  // Counts beside each cuisine are only exact when every table is loaded.
  const exactCounts = base.isSuccess && !base.hasNextPage

  const cuisineOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; n: number }>()
    for (const r of baseItems) {
      if (!r.cuisine) continue
      const e = map.get(r.cuisine) ?? { value: r.cuisine, label: plainCuisineLabel(r.cuisine_label) || r.cuisine, n: 0 }
      e.n += 1
      map.set(r.cuisine, e)
    }
    // A cuisine picked from the hero stays listed even if not loaded yet.
    for (const c of cuisines) if (!map.has(c)) map.set(c, { value: c, label: c, n: 0 })
    return [...map.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
  }, [baseItems, cuisines])

  const clear = () => {
    setSearchInput(''); setSearch(''); setType('all'); setCuisines([]); setPromo(false); setTopRated(false); setMaxPrep(0)
  }
  const toggleCuisine = (c: string) => setCuisines(cs => (cs.includes(c) ? cs.filter(x => x !== c) : [...cs, c]))

  const heading = (text: string) => <h3 className="mb-2 mt-5 text-sm font-extrabold text-[#121212] first:mt-0">{text}</h3>
  const check = (id: string, label: string, checked: boolean, onChange: () => void, n?: number, flag?: string | null) => (
    <label key={id} htmlFor={id} className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-[#121212]">
      <input id={id} type="checkbox" checked={checked} onChange={onChange} className="h-[17px] w-[17px] flex-none accent-[#c5611a]" />
      {flag && <Flag code={flag} size={18} />}
      <span className="flex-1 truncate">{label}</span>
      {n != null && <span className="text-[13px] text-[#5b5b60] tabular-nums">{n}</span>}
    </label>
  )
  const segment = <T extends string | number>(name: string, options: { value: T; label: string }[], value: T, onChange: (v: T) => void) => (
    <div role="radiogroup" aria-label={name} className="flex overflow-hidden rounded-[10px] border-[1.5px] border-[#e7e5e4] text-[13px] font-bold">
      {options.map(o => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`flex-1 px-1.5 py-2 transition-colors ${value === o.value ? 'bg-[#121212] text-white' : 'text-[#121212] hover:bg-[#f4f4f5]'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )

  const sidebar = (
    <div className="rounded-[14px] border border-[#e7e5e4] p-[18px]">
      {heading(t('home_page.search_label'))}
      <label className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[#e7e5e4] px-3 py-2.5 focus-within:border-[#121212]">
        <Search size={16} className="flex-none text-[#71717a]" />
        <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder={t('home_page.search_placeholder')}
          aria-label={t('home_page.search_placeholder')} className="w-full bg-transparent text-sm text-[#121212] placeholder:text-[#71717a] outline-none" />
        {searchInput && (
          <button type="button" onClick={() => setSearchInput('')} aria-label={t('mobile.home.clear_search')} className="text-[#52525b]"><X size={16} /></button>
        )}
      </label>

      {cuisineOptions.length > 0 && (
        <>
          {heading(t('home_page.cuisine_label'))}
          {cuisineOptions.map(c => check(`cuisine-${c.value}`, c.label, cuisines.includes(c.value), () => toggleCuisine(c.value), exactCounts ? c.n : undefined, flagForCuisine(c.value)))}
        </>
      )}

      {heading(t('home_page.type_label'))}
      {segment<TypeFilter>(t('home_page.type_label'), [
        { value: 'all', label: t('home_page.type_all') },
        { value: 'restaurant', label: t('home_page.type_restaurants') },
        { value: 'homecook', label: t('home_page.type_homecooks') },
      ], type, setType)}

      {heading(t('home_page.filters'))}
      {check('filter-promo', t('mobile.home.promo_filter'), promo, () => setPromo(v => !v))}
      {check('filter-top', t('mobile.home.top_rated_filter'), topRated, () => setTopRated(v => !v))}

      {heading(t('home_page.prep_label'))}
      {segment<number>(t('home_page.prep_label'), PREPS.map(p => ({ value: p, label: p ? t(`home_page.prep_${p}`) : t('home_page.prep_any') })), maxPrep, setMaxPrep)}

      {filtered && (
        <button type="button" onClick={clear} className="mt-5 text-sm font-bold text-[#c5611a] hover:underline">{t('home_page.clear_filters')}</button>
      )}
    </div>
  )

  return (
    <div className="bg-white">
      <div ref={topRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-16 pt-6 sm:px-6 md:px-12">
        {!filtered && !!featured.data?.length && <FeaturedTables tables={featured.data} />}

        <section ref={allRef} aria-labelledby="all-title" className="mt-12 scroll-mt-24">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="all-title" className="font-serif text-[28px] font-black leading-tight text-[#121212]">{t('home_page.all_title')}</h2>
            <div className="flex flex-wrap items-center gap-3 text-sm text-[#5b5b60]">
              {list.data && <span className="font-semibold">{t('home_page.count', { count })}</span>}
              <label className="flex items-center gap-2">
                {t('home_page.sort_by')}
                <select value={sort} onChange={e => setSort(e.target.value as ListingSort)}
                  className="rounded-[10px] border-[1.5px] border-[#e7e5e4] bg-white px-3 py-2 font-bold text-[#121212] outline-none focus:border-[#121212]">
                  {SORTS.map(s => <option key={s} value={s}>{t(`mobile.home.sort_${s}`)}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => setFiltersOpen(o => !o)} aria-expanded={filtersOpen}
                className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[#e7e5e4] px-3 py-2 font-bold text-[#121212] lg:hidden">
                <SlidersHorizontal size={15} /> {t('home_page.filters')}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 items-start gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
            <aside className={`${filtersOpen ? 'block' : 'hidden'} lg:sticky lg:top-28 lg:block`}>{sidebar}</aside>

            <div>
              {list.isPending ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="overflow-hidden rounded-[14px] border border-[#e7e5e4]">
                      <div className="aspect-[4/3] animate-pulse bg-[#f4f4f5]" />
                      <div className="m-4 h-4 w-2/3 animate-pulse rounded bg-[#f4f4f5]" />
                    </div>
                  ))}
                </div>
              ) : list.isError && items.length === 0 ? (
                <div className="rounded-[14px] border border-[#e7e5e4] p-10 text-center">
                  <p className="font-bold text-[#121212]">{t('home_page.error')}</p>
                  <button type="button" onClick={() => void list.refetch()} className="mt-3 rounded-[10px] border-[1.5px] border-[#121212] px-4 py-2.5 text-sm font-bold">{t('home_page.retry')}</button>
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-[14px] border border-[#e7e5e4] p-10 text-center">
                  <p className="text-lg font-extrabold text-[#121212]">{t('home_page.empty_title')}</p>
                  <p className="mt-1 text-[#5b5b60]">{t('home_page.empty_body')}</p>
                  <button type="button" onClick={clear} className="mt-4 rounded-[10px] bg-[#121212] px-4 py-2.5 text-sm font-bold text-white">{t('home_page.clear_filters')}</button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {items.slice(0, HOME_LIMIT).map((r, i) => (
                      <div key={r.id} className="card-in" style={{ animationDelay: `${i * 90}ms` }}>
                        <TableCard restaurant={r} />
                      </div>
                    ))}
                  </div>
                  {count > HOME_LIMIT && (
                    <div className="mt-8 flex justify-center">
                      <Link to="/restaurants"
                        className="rounded-[10px] border-[1.5px] border-[#121212] px-5 py-3 text-[15px] font-extrabold text-[#121212] hover:bg-[#f4f4f5]">
                        {t('home_page.see_more')}
                      </Link>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

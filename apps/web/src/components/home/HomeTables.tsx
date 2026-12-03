import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpDown, Check, ChevronDown, Home as HomeIcon, LayoutGrid, Search, Star, Tag, X } from 'lucide-react'
import type { ListingSort } from '@diatable/core'
import { supabase } from '../../lib/supabase'
import TableCard from './TableCard'
import FeaturedTables, { type FeaturedTable } from './FeaturedTables'
import { useListings } from './useListings'
import { plainCuisineLabel } from '../../lib/cuisineLabel'

const SHOWCASE_MAX = 6

const SORTS: ListingSort[] = ['recommended', 'rating', 'fastest', 'newest']

function useFeatured() {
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
 * Under the hero, as on the mobile app: the search field, the tables the
 * admin put forward ("À la une", one at a time; the best rated table when
 * there are none), then every table with cuisine bubbles and filters (sort,
 * promotions, 4.5+). While searching or filtering, the featured block steps
 * aside. `pick` comes from the hero: a cuisine to filter on (or none), and
 * the page scrolls to the tables.
 */
export default function HomeTables({ pick }: { pick: { cuisine: string | null; at: number } | null }) {
  const { t } = useTranslation()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | 'homecook'>('all')
  const [cuisine, setCuisine] = useState<string | null>(null)
  const [sort, setSort] = useState<ListingSort>('recommended')
  const [promo, setPromo] = useState(false)
  const [topRated, setTopRated] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const allRef = useRef<HTMLElement>(null)
  const featured = useFeatured()

  useEffect(() => {
    if (!pick) return
    if (pick.cuisine) {
      setType('all'); setCuisine(pick.cuisine)
      allRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [pick])

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => clearTimeout(id)
  }, [searchInput])

  useEffect(() => {
    if (!sortOpen) return
    const close = (e: MouseEvent) => { if (!sortRef.current?.contains(e.target as Node)) setSortOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setSortOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [sortOpen])

  const filtered = !!search || type !== 'all' || !!cuisine || promo || topRated || sort !== 'recommended'
  const base = useListings({})
  const best = useListings({ sort: 'rating' })
  const list = useListings({
    search: search || undefined,
    type: type === 'homecook' ? 'homecook' : undefined,
    cuisine: cuisine ?? undefined,
    promo: promo || undefined,
    minRating: topRated ? 4.5 : undefined,
    sort: sort === 'recommended' ? undefined : sort,
  })

  const baseItems = useMemo(() => base.data?.pages.flatMap(p => p.data) ?? [], [base.data])
  const items = useMemo(() => list.data?.pages.flatMap(p => p.data) ?? [], [list.data])
  const count = list.data?.pages[0]?.count ?? 0

  // Cuisine bubbles: the most common first, each with the photo of one of its tables.
  const cuisines = useMemo(() => {
    const map = new Map<string, { value: string; label: string; image: string | null; n: number }>()
    for (const r of baseItems) {
      if (!r.cuisine) continue
      const e = map.get(r.cuisine) ?? { value: r.cuisine, label: plainCuisineLabel(r.cuisine_label) || r.cuisine, image: null, n: 0 }
      e.n += 1
      e.image ??= r.image_url
      map.set(r.cuisine, e)
    }
    return [...map.values()].sort((a, b) => b.n - a.n)
  }, [baseItems])

  // "À la une": the tables the admin put forward first, then the best rated
  // others (those with a photo first), so there is always something to turn.
  const showcase = useMemo<FeaturedTable[]>(() => {
    const picked = featured.data ?? []
    const ids = new Set(picked.map(r => r.id))
    const others = (best.data?.pages[0]?.data ?? [])
      .filter(r => !ids.has(r.id))
      .sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url))
    return [...picked, ...others].slice(0, Math.max(SHOWCASE_MAX, picked.length))
  }, [featured.data, best.data])

  const clear = () => { setSearchInput(''); setSearch(''); setType('all'); setCuisine(null); setSort('recommended'); setPromo(false); setTopRated(false) }

  const bubble = (key: string, label: string, active: boolean, onClick: () => void, image: string | null, Icon?: typeof LayoutGrid) => (
    <button key={key} type="button" onClick={onClick} aria-pressed={active}
      className={`flex flex-none flex-col items-center gap-1.5 w-[72px] text-[13px] ${active ? 'font-extrabold text-[#121212]' : 'font-semibold text-[#3f3f46]'}`}>
      <span className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[#f4f4f5] ${active ? 'ring-[2.5px] ring-[#121212]' : ''}`}>
        {image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" /> : Icon ? <Icon size={22} className="text-[#121212]" /> : null}
      </span>
      <span className="w-full truncate text-center">{label}</span>
    </button>
  )

  const chip = (label: string, active: boolean, onClick: () => void, Icon: typeof Tag) => (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors ${active ? 'bg-[#121212] text-white' : 'bg-[#f4f4f5] text-[#121212] hover:bg-[#e9e9ec]'}`}>
      <Icon size={15} /> {label}
    </button>
  )

  return (
    <div className="home-net bg-white">
      <div ref={topRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 sm:px-6 md:px-12 pt-8 pb-16">
        <label className="flex max-w-2xl items-center gap-2.5 rounded-[14px] border-[1.5px] border-transparent bg-[#f4f4f5] px-4 py-3.5 focus-within:border-[#121212] focus-within:bg-white">
          <Search size={18} className="flex-none text-[#71717a]" />
          <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder={t('home_page.search_placeholder')}
            aria-label={t('home_page.search_placeholder')} className="w-full bg-transparent text-base font-semibold text-[#121212] placeholder:text-[#71717a] outline-none" />
          {searchInput && (
            <button type="button" onClick={() => setSearchInput('')} aria-label={t('mobile.home.clear_search')} className="text-[#52525b]"><X size={18} /></button>
          )}
        </label>

        {!filtered && featured.isFetched && best.isFetched && showcase.length > 0 && <FeaturedTables tables={showcase} />}

        <section ref={allRef} aria-labelledby="all-title" className="mt-12 scroll-mt-24">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="all-title" className="text-2xl font-extrabold tracking-[-0.02em] text-[#121212]">{t('home_page.all_title')}</h2>
            {list.data && <span className="text-sm font-semibold text-[#5b5b60]">{t('home_page.count', { count })}</span>}
          </div>

          <div className="mt-4 flex gap-4 overflow-x-auto scrollbar-hide pb-1">
            {bubble('all', t('mobile.home.all_filter'), type === 'all' && !cuisine, () => { setType('all'); setCuisine(null) }, null, LayoutGrid)}
            {bubble('homecook', t('mobile.home.homecook_filter'), type === 'homecook', () => { setType('homecook'); setCuisine(null) }, null, HomeIcon)}
            {cuisines.map(c => bubble(c.value, c.label, cuisine === c.value, () => { setType('all'); setCuisine(c.value) }, c.image))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative" ref={sortRef}>
              <button type="button" onClick={() => setSortOpen(o => !o)} aria-haspopup="listbox" aria-expanded={sortOpen}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors ${sort !== 'recommended' ? 'bg-[#121212] text-white' : 'bg-[#f4f4f5] text-[#121212] hover:bg-[#e9e9ec]'}`}>
                <ArrowUpDown size={15} /> {sort === 'recommended' ? t('mobile.home.sort') : t(`mobile.home.sort_${sort}`)} <ChevronDown size={14} />
              </button>
              {sortOpen && (
                <ul role="listbox" aria-label={t('mobile.home.sort_title')} className="absolute left-0 top-11 z-20 w-64 rounded-2xl bg-white p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.14)] ring-1 ring-black/5">
                  {SORTS.map(s => (
                    <li key={s}>
                      <button type="button" role="option" aria-selected={sort === s} onClick={() => { setSort(s); setSortOpen(false) }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#f4f4f5]">
                        <span className="flex-1">
                          <span className="block text-[15px] font-bold text-[#121212]">{t(`mobile.home.sort_${s}`)}</span>
                          <span className="block text-[13px] text-[#71717a]">{t(`mobile.home.sort_${s}_hint`)}</span>
                        </span>
                        {sort === s && <Check size={18} className="text-[#c8481a]" />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {chip(t('mobile.home.promo_filter'), promo, () => setPromo(v => !v), Tag)}
            {chip(t('mobile.home.top_rated_filter'), topRated, () => setTopRated(v => !v), Star)}
          </div>

          {list.isPending ? (
            <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i}><div className="aspect-video animate-pulse rounded-2xl bg-[#f4f4f5]" /><div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-[#f4f4f5]" /></div>
              ))}
            </div>
          ) : list.isError && items.length === 0 ? (
            <div className="mt-10 text-center">
              <p className="font-bold text-[#121212]">{t('home_page.error')}</p>
              <button type="button" onClick={() => void list.refetch()} className="mt-3 rounded-xl bg-[#f4f4f5] px-4 py-2.5 text-sm font-bold">{t('home_page.retry')}</button>
            </div>
          ) : items.length === 0 ? (
            <div className="mt-10 text-center">
              <p className="text-lg font-extrabold text-[#121212]">{t('home_page.empty_title')}</p>
              <p className="mt-1 text-[#5b5b60]">{t('home_page.empty_body')}</p>
              <button type="button" onClick={clear} className="mt-4 rounded-xl bg-[#121212] px-4 py-2.5 text-sm font-bold text-white">{t('home_page.clear_filters')}</button>
            </div>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(r => <TableCard key={r.id} restaurant={r} />)}
              </div>
              {list.hasNextPage && (
                <div className="mt-10 flex justify-center">
                  <button type="button" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}
                    className="rounded-xl bg-[#f4f4f5] px-5 py-3 text-[15px] font-bold text-[#121212] hover:bg-[#e9e9ec] disabled:opacity-60">
                    {list.isFetchingNextPage ? '…' : t('home_page.load_more')}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}

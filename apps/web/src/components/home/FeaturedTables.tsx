import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Star } from 'lucide-react'
import type { Restaurant } from '@diatable/core'
import { getGradient } from '../../lib/gradients'
import { getCuisineIcon } from '../../lib/cuisineIcons'
import { plainCuisineLabel } from '../../lib/cuisineLabel'
import Flag, { flagForCuisine } from '../ui/Flag'

export type FeaturedTable = Pick<Restaurant,
  'id' | 'name' | 'image_url' | 'gradient' | 'cuisine' | 'cuisine_label' | 'location' | 'description' | 'rating' | 'reviews'> & {
  /** Put forward by the admin (is_home_featured); the others fill in. */
  featured?: boolean
}

const SLIDE_MS = 6000

/**
 * "À la une": the tables the admin put forward, one at a time. Arrows and an
 * "i / n" counter; a bar fills for 6 s then moves on, and stops while the
 * pointer or the keyboard focus is inside. No auto-advance with reduced motion.
 */
export default function FeaturedTables({ tables }: { tables: FeaturedTable[] }) {
  const { t } = useTranslation()
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const n = tables.length
  const index = i % n
  const r = tables[index]
  const CuisineIcon = getCuisineIcon(r.cuisine)
  const flag = flagForCuisine(r.cuisine)
  const go = (k: number) => setI(((k % n) + n) % n)
  const auto = n > 1 && !reduced

  return (
    <section
      aria-labelledby="featured-title"
      aria-roledescription="carousel"
      className="mt-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false) }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-extrabold uppercase tracking-[0.12em] text-[#c5611a]">{t('home_page.featured_title')}</p>
          <h2 id="featured-title" className="mt-1 font-serif text-[clamp(1.75rem,3vw,2.25rem)] font-black leading-tight text-[#121212]">{t('home_page.featured_heading')}</h2>
        </div>
        {n > 1 && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => go(index - 1)} aria-label={t('home_page.featured_prev')}
              className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#e4e4e7] bg-white text-[#121212] hover:bg-[#f4f4f5]">
              <ChevronLeft size={18} />
            </button>
            <span className="min-w-[44px] text-center text-sm font-bold tabular-nums text-[#5b5b60]" aria-live="polite">
              {t('home_page.featured_count', { index: index + 1, total: n })}
            </span>
            <button type="button" onClick={() => go(index + 1)} aria-label={t('home_page.featured_next')}
              className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#e4e4e7] bg-white text-[#121212] hover:bg-[#f4f4f5]">
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      <div key={r.id} className="feat-in mt-4 grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-10">
        <Link to={`/restaurants/${r.id}`} tabIndex={-1} aria-hidden="true"
          className="relative block aspect-[4/3] overflow-hidden rounded-[20px] bg-[#f4f4f5]"
          style={!r.image_url ? { background: getGradient(r.gradient) } : undefined}>
          {r.image_url
            ? <img loading="lazy" decoding="async" src={r.image_url} alt="" className="h-full w-full object-cover" />
            : <span className="absolute inset-0 flex items-center justify-center"><CuisineIcon size={64} className="text-white/90" /></span>}
        </Link>
        <div>
          <p className="flex items-center gap-3 text-sm font-extrabold text-[#c8481a]">
            {flag && <Flag code={flag} size={44} ring={3} />}
            {[plainCuisineLabel(r.cuisine_label), r.location].filter(Boolean).join(' · ')}
          </p>
          <h3 className="mt-1.5 text-[clamp(1.75rem,3vw,2.25rem)] font-extrabold leading-[1.05] tracking-[-0.02em] text-[#121212]">{r.name}</h3>
          {/* The vendor's own words: their table's story. */}
          {r.description && (
            <blockquote className="mt-4 line-clamp-4 border-l-[3px] border-[#c5611a] pl-4 font-serif text-lg font-extrabold italic leading-snug text-[#3f3a36]">
              « {r.description} »
            </blockquote>
          )}
          {r.reviews > 0 && r.rating != null && (
            <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[#121212]">
              <Star size={15} className="fill-[#f4a828] text-[#f4a828]" />
              {t('home_page.week_rating', { rating: Number(r.rating).toFixed(1).replace('.', ','), count: r.reviews })}
            </p>
          )}
          <Link to={`/restaurants/${r.id}`} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#c8481a] px-5 py-3 text-[15px] font-extrabold text-white transition-colors hover:bg-[#b5431a]">
            {t('home_page.see_menu')} <ArrowRight size={16} />
          </Link>
          {r.description && (
            <Link to={`/restaurants/${r.id}`} className="ml-2.5 mt-5 inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#121212] px-[18px] py-[10.5px] text-[15px] font-extrabold text-[#121212] transition-colors hover:bg-[#f4f4f5]">
              <BookOpen size={16} aria-hidden="true" /> {t('home_page.read_story')}
            </Link>
          )}
        </div>
      </div>

      {auto && (
        <div className="mt-6 h-[3px] overflow-hidden rounded-full bg-[#f4f4f5]">
          <div
            key={`${r.id}-${index}`}
            className="feat-progress h-full bg-[#c8481a]"
            style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }}
            onAnimationEnd={() => go(index + 1)}
          />
        </div>
      )}
    </section>
  )
}

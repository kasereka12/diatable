import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { RestaurantWithPlan } from '@diatable/core'
import RestaurantTile from './RestaurantTile'

interface Props {
  id: string
  label: string
  title: string
  subtitle?: string
  restaurants: RestaurantWithPlan[]
  loading?: boolean
  seeAllTo: string
}

/** A titled horizontal row of tables, scrolled with the arrows, a swipe or the trackpad. */
export default function RestaurantRail({ id, label, title, subtitle, restaurants, loading, seeAllTo }: Props) {
  const { t } = useTranslation()
  const track = useRef<HTMLDivElement>(null)
  if (!loading && restaurants.length === 0) return null

  const scroll = (dir: 1 | -1) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.8), behavior: 'smooth' })
  }

  return (
    <section className="py-12 md:py-14" aria-labelledby={`${id}-title`}>
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[0.7rem] font-semibold tracking-[0.18em] uppercase mb-2" style={{ color: '#c5611a' }}>{label}</p>
            <h2 id={`${id}-title`} className="font-serif font-black leading-tight" style={{ color: '#1f1f1f', fontSize: 'clamp(1.5rem, 2.6vw, 2rem)' }}>{title}</h2>
            {subtitle && <p className="text-sm mt-1.5" style={{ color: '#80716a' }}>{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Link to={seeAllTo} className="inline-flex items-center gap-1.5 text-sm font-semibold mr-2 hover:gap-2.5 transition-all" style={{ color: '#a04d12' }}>
              {t('home_page.see_all')} <ArrowRight size={15} />
            </Link>
            <button onClick={() => scroll(-1)} aria-label={t('home_page.previous')}
              className="hidden md:flex w-10 h-10 rounded-full items-center justify-center border transition-colors hover:bg-black/[0.04]" style={{ borderColor: 'rgba(80,70,64,0.15)', color: '#1f1f1f' }}>
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => scroll(1)} aria-label={t('home_page.next')}
              className="hidden md:flex w-10 h-10 rounded-full items-center justify-center border transition-colors hover:bg-black/[0.04]" style={{ borderColor: 'rgba(80,70,64,0.15)', color: '#1f1f1f' }}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div ref={track} className="flex gap-5 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2 -mx-6 px-6 md:mx-0 md:px-0">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex-shrink-0 rounded-2xl animate-pulse" style={{ width: 280, height: 250, backgroundColor: 'rgba(80,70,64,0.07)' }} />
              ))
            : restaurants.map(r => <div key={r.id} className="snap-start"><RestaurantTile restaurant={r} /></div>)}
        </div>
      </div>
    </section>
  )
}

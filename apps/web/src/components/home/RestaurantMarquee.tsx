import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { RestaurantWithPlan } from '@diatable/core'
import RestaurantTile from './RestaurantTile'

/**
 * "Les tables du moment": a row of tables that scrolls by on its own,
 * looping (the list is shown twice). Pauses on hover and keyboard focus;
 * with reduced motion it becomes a plain scrollable row.
 */
export default function RestaurantMarquee({ restaurants }: { restaurants: RestaurantWithPlan[] }) {
  const { t } = useTranslation()
  if (restaurants.length === 0) return null
  // Enough cards to fill wide screens before the loop restarts.
  const base = restaurants.length < 6 ? [...restaurants, ...restaurants, ...restaurants].slice(0, Math.max(6, restaurants.length)) : restaurants
  const seconds = Math.max(30, base.length * 6)

  return (
    <section className="py-16 md:py-20 overflow-hidden" style={{ backgroundColor: '#f6f3ee' }} aria-labelledby="marquee-title">
      <div className="max-w-7xl mx-auto px-6 md:px-12 flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-[0.7rem] font-semibold tracking-[0.18em] uppercase mb-2" style={{ color: '#c5611a' }}>{t('home_page.marquee_label')}</p>
          <h2 id="marquee-title" className="font-serif font-black leading-tight" style={{ color: '#1f1f1f', fontSize: 'clamp(1.7rem, 3vw, 2.4rem)' }}>
            {t('home_page.marquee_title')}
          </h2>
        </div>
        <Link to="/restaurants" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:gap-2.5 transition-all" style={{ color: '#a04d12' }}>
          {t('home_page.see_all')} <ArrowRight size={15} />
        </Link>
      </div>

      <div className="marquee group relative">
        <div className="marquee-track flex gap-5 w-max" style={{ animationDuration: `${seconds}s` }}>
          {[...base, ...base].map((r, i) => (
            // The second copy is only for the loop: hidden from screen readers and the tab order.
            <div key={`${r.id}-${i}`} aria-hidden={i >= base.length || undefined}>
              <RestaurantTile restaurant={r} focusable={i < base.length} />
            </div>
          ))}
        </div>
        {/* Soft fade on both edges */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 md:w-32" style={{ background: 'linear-gradient(to right, #f6f3ee, rgba(246,243,238,0))' }} />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 md:w-32" style={{ background: 'linear-gradient(to left, #f6f3ee, rgba(246,243,238,0))' }} />
      </div>
    </section>
  )
}

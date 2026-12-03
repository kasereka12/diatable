import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Star } from 'lucide-react'
import type { RestaurantWithPlan } from '@diatable/core'
import { getGradient } from '../../lib/gradients'

/**
 * "Table de la semaine": one table shown large, photo beside its name,
 * description and rating. Picked by the caller (best rated with a photo).
 */
export default function WeekTable({ restaurant: r }: { restaurant: RestaurantWithPlan }) {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="week-title" className="mt-10">
      <h2 id="week-title" className="text-2xl font-extrabold tracking-[-0.02em] text-[#121212]">{t('home_page.week_title')}</h2>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6 md:gap-10 items-center">
        <Link to={`/restaurants/${r.id}`} className="block aspect-[4/3] rounded-[20px] overflow-hidden bg-[#f4f4f5]" style={!r.image_url ? { background: getGradient(r.gradient) } : undefined} tabIndex={-1} aria-hidden="true">
          {r.image_url && <img src={r.image_url} alt="" className="w-full h-full object-cover" />}
        </Link>
        <div>
          <p className="text-sm font-extrabold text-[#c8481a]">{[r.cuisine_label, r.location].filter(Boolean).join(' · ')}</p>
          <h3 className="mt-1.5 text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.05] font-extrabold tracking-[-0.02em] text-[#121212]">{r.name}</h3>
          {r.description && <p className="mt-3 text-base leading-relaxed text-[#5b5b60] line-clamp-3">{r.description}</p>}
          {r.reviews > 0 && r.rating != null && (
            <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[#121212]">
              <Star size={15} className="fill-[#f4a828] text-[#f4a828]" />
              {t('home_page.week_rating', { rating: Number(r.rating).toFixed(1).replace('.', ','), count: r.reviews })}
            </p>
          )}
          <Link to={`/restaurants/${r.id}`} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#c8481a] px-5 py-3 text-[15px] font-extrabold text-white transition-colors hover:bg-[#b5431a]">
            {t('home_page.see_menu')} <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  )
}

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Clock, Star } from 'lucide-react'
import { getEffectivelyOpen, prepWindow, type RestaurantWithPlan } from '@diatable/core'
import { getGradient } from '../../lib/gradients'
import { getCuisineIcon } from '../../lib/cuisineIcons'
import { plainCuisineLabel } from '../../lib/cuisineLabel'
import { restaurantPrefetchProps } from '../../lib/prefetch'
import Flag, { flagForCuisine } from '../ui/Flag'

/**
 * A table as a desktop "fiche": a framed card with a 4:3 photo and its badge,
 * then name, "cuisine · area", rating with review count and preparation
 * time, and a footer with the opening state and "Voir la carte". The whole
 * card opens the table.
 */
export default function TableCard({ restaurant: r }: { restaurant: RestaurantWithPlan }) {
  const { t } = useTranslation()
  const open = getEffectivelyOpen(r) !== false
  const prep = prepWindow(r.prep_time_min, r.prep_time_max)
  const CuisineIcon = getCuisineIcon(r.cuisine)
  const rated = r.reviews > 0 && r.rating != null
  const flag = flagForCuisine(r.cuisine)

  return (
    <Link
      to={`/restaurants/${r.id}`}
      {...restaurantPrefetchProps(r.id)}
      className="group flex flex-col overflow-hidden rounded-[14px] border border-[#e7e5e4] bg-white transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5611a]"
    >
      <div className="relative">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#f4f4f5]" style={!r.image_url ? { background: getGradient(r.gradient) } : undefined}>
        {r.image_url ? (
          <img src={r.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center"><CuisineIcon size={48} className="text-white/90" /></div>
        )}
        {r.has_promo ? (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-[#c5611a] px-2 py-1 text-[11px] font-extrabold text-white">{t('mobile.home.badge_promo')}</span>
        ) : r.type === 'homecook' ? (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-[#121212] px-2 py-1 text-[11px] font-extrabold text-white">{t('home_page.badge_homecook')}</span>
        ) : null}
      </div>
      {/* The country of the cuisine, over the bottom edge of the photo. */}
      {flag && <Flag code={flag} size={38} ring={3} className="absolute -bottom-[18px] left-3.5" />}
      </div>

      <div className={`flex-1 px-4 ${flag ? 'pt-6' : 'pt-3.5'}`}>
        <p className="truncate text-[19px] font-extrabold leading-tight tracking-[-0.01em] text-[#121212]">{r.name}</p>
        <p className="mt-0.5 truncate text-sm text-[#5b5b60]">{[plainCuisineLabel(r.cuisine_label), r.location].filter(Boolean).join(' · ')}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
          {rated ? (
            <span className="flex items-center gap-1 text-[#b45309]">
              <Star size={14} className="fill-[#f4a828] text-[#f4a828]" />
              {Number(r.rating).toFixed(1).replace('.', ',')}
              <span className="font-medium text-[#5b5b60]">{t('home_page.reviews_count', { count: r.reviews })}</span>
            </span>
          ) : (
            <span className="text-[#c5611a]">{t('mobile.home.new')}</span>
          )}
          {prep && (
            <span className="flex items-center gap-1 tabular-nums text-[#121212]">
              <Clock size={14} className="text-[#5b5b60]" /> {t('rd.prep_value', { min: prep.min, max: prep.max })}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#e7e5e4] px-4 py-3 text-sm font-extrabold">
        <span className={open ? 'text-[#15803d]' : 'text-[#b91c1c]'}>{open ? t('home_page.open') : t('mobile.home.closed')}</span>
        <span className="flex items-center gap-1 text-[#c5611a]">{t('home_page.see_menu')} <ArrowRight size={15} /></span>
      </div>
    </Link>
  )
}

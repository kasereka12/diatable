import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'
import { getEffectivelyOpen, prepWindow, type RestaurantWithPlan } from '@diatable/core'
import { getGradient } from '../../lib/gradients'
import { getCuisineIcon } from '../../lib/cuisineIcons'
import { plainCuisineLabel } from '../../lib/cuisineLabel'

/**
 * A table, as the mobile app shows it: 16:9 photo with its badges and
 * preparation time, then the name with its rating and "cuisine · area".
 * The whole card opens the table.
 */
export default function TableCard({ restaurant: r }: { restaurant: RestaurantWithPlan }) {
  const { t } = useTranslation()
  const open = getEffectivelyOpen(r) !== false
  const prep = prepWindow(r.prep_time_min, r.prep_time_max)
  const CuisineIcon = getCuisineIcon(r.cuisine)

  return (
    <Link to={`/restaurants/${r.id}`} className="net-card group block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c8481a]">
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#f4f4f5]" style={!r.image_url ? { background: getGradient(r.gradient) } : undefined}>
        {r.image_url ? (
          <img src={r.image_url} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center"><CuisineIcon size={44} className="text-white/90" /></div>
        )}
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          {r.has_promo && <span className="net-pill bg-[#c8481a] text-white">{t('mobile.home.badge_promo')}</span>}
          {r.type === 'homecook' && <span className="net-pill bg-white text-[#121212]">{t('mobile.home.badge_homecook')}</span>}
        </div>
        {prep && <span className="net-pill absolute bottom-2.5 right-2.5 bg-white text-[#121212] tabular-nums">{t('rd.prep_value', { min: prep.min, max: prep.max })}</span>}
        {!open && (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
            <span className="net-pill bg-black/60 text-white">{t('mobile.home.closed')}</span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 mt-2.5">
        <span className="flex-1 truncate font-extrabold text-[17px] tracking-[-0.01em] text-[#121212]">{r.name}</span>
        {r.reviews > 0 && r.rating != null ? (
          <span className="flex items-center gap-1 rounded-full bg-[#f4f4f5] px-2.5 py-0.5 text-sm font-extrabold tabular-nums text-[#121212]">
            <Star size={13} className="fill-[#f4a828] text-[#f4a828]" /> {Number(r.rating).toFixed(1).replace('.', ',')}
          </span>
        ) : (
          <span className="text-[13px] font-extrabold text-[#c8481a]">{t('mobile.home.new')}</span>
        )}
      </div>
      <p className="mt-0.5 truncate text-sm text-[#5b5b60]">{[plainCuisineLabel(r.cuisine_label), r.location].filter(Boolean).join(' · ')}</p>
    </Link>
  )
}

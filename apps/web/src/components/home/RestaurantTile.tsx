import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Clock, Star } from 'lucide-react'
import { getEffectivelyOpen, prepWindow, type RestaurantWithPlan } from '@diatable/core'
import { getGradient } from '../../lib/gradients'
import { getCuisineIcon } from '../../lib/cuisineIcons'

/**
 * A table on the home page: photo, name, cuisine, rating and preparation
 * time. "Promo" and "Fait maison" badges; closed tables are dimmed.
 * The whole card opens the table.
 */
export default function RestaurantTile({ restaurant: r, width = 280, focusable = true }: { restaurant: RestaurantWithPlan; width?: number; focusable?: boolean }) {
  const { t } = useTranslation()
  const open = getEffectivelyOpen(r) !== false
  const prep = prepWindow(r.prep_time_min, r.prep_time_max)
  const CuisineIcon = getCuisineIcon(r.cuisine)

  return (
    <Link
      to={`/restaurants/${r.id}`}
      tabIndex={focusable ? undefined : -1}
      className="group block flex-shrink-0 rounded-2xl overflow-hidden bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_36px_rgba(0,0,0,0.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a04d12]"
      style={{ width, border: '1px solid rgba(80,70,64,0.08)' }}
    >
      <div className="relative aspect-[16/10] overflow-hidden" style={!r.image_url ? { background: getGradient(r.gradient) } : undefined}>
        {r.image_url ? (
          <img src={r.image_url} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center"><CuisineIcon size={40} className="text-white/90" /></div>
        )}
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          {r.has_promo && (
            <span className="text-[0.68rem] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: '#c5611a', color: '#fff' }}>
              {t('home_page.badge_promo')}
            </span>
          )}
          {r.type === 'homecook' && (
            <span className="text-[0.68rem] font-bold px-2 py-1 rounded-full bg-white/95" style={{ color: '#1f1f1f' }}>
              {t('home_page.badge_homecook')}
            </span>
          )}
        </div>
        {!open && (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
            <span className="text-white text-xs font-bold px-3 py-1 rounded-full bg-black/50">{t('hero.closed')}</span>
          </div>
        )}
      </div>
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-[0.95rem] leading-snug truncate" style={{ color: '#1f1f1f' }}>{r.name}</h3>
          {r.reviews > 0 && r.rating != null ? (
            <span className="flex items-center gap-1 text-xs font-bold flex-shrink-0 tabular-nums" style={{ color: '#1f1f1f' }}>
              <Star size={12} className="fill-[#f4a828] text-[#f4a828]" /> {Number(r.rating).toFixed(1)}
            </span>
          ) : (
            <span className="text-[0.7rem] font-semibold flex-shrink-0" style={{ color: '#a04d12' }}>{t('home_page.new')}</span>
          )}
        </div>
        <p className="text-xs mt-1 truncate" style={{ color: '#80716a' }}>
          {r.cuisine_label}{r.location ? ` · ${r.location}` : ''}
        </p>
        {prep && (
          <p className="text-xs mt-1.5 flex items-center gap-1 tabular-nums" style={{ color: '#80716a' }}>
            <Clock size={11} /> {t('rd.prep_value', { min: prep.min, max: prep.max })}
          </p>
        )}
      </div>
    </Link>
  )
}

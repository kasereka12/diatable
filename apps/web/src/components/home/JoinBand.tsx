import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Bike, ChefHat } from 'lucide-react'

/** Two cards at the end of the home page: open a table, deliver with DiaTable. */
export default function JoinBand() {
  const { t } = useTranslation()
  const cards = [
    { to: '/devenir-vendeur', Icon: ChefHat, title: t('home_page.join_vendor_title'), body: t('home_page.join_vendor_body'), cta: t('home_page.join_vendor_cta'), dark: true },
    { to: '/devenir-livreur', Icon: Bike, title: t('home_page.join_driver_title'), body: t('home_page.join_driver_body'), cta: t('home_page.join_driver_cta'), dark: false },
  ]
  return (
    <section className="py-14 md:py-20" aria-label={t('home_page.join_label')}>
      <div className="max-w-7xl mx-auto px-6 md:px-12 grid grid-cols-1 md:grid-cols-2 gap-5">
        {cards.map(c => (
          <Link key={c.to} to={c.to}
            className="group relative overflow-hidden rounded-3xl p-8 md:p-10 flex flex-col gap-4 transition-transform duration-300 hover:-translate-y-1"
            style={c.dark ? { backgroundColor: '#1f1f1f', color: '#f8f8f8' } : { backgroundColor: '#c5611a', color: '#fff' }}>
            <span className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: c.dark ? 'rgba(197,97,26,0.25)' : 'rgba(255,255,255,0.18)' }}>
              <c.Icon size={24} style={{ color: c.dark ? '#f4a828' : '#fff' }} />
            </span>
            <h3 className="font-serif font-black text-2xl md:text-3xl leading-tight">{c.title}</h3>
            <p className="text-sm md:text-base leading-relaxed max-w-md" style={{ opacity: 0.85 }}>{c.body}</p>
            <span className="inline-flex items-center gap-2 font-semibold text-sm mt-2 group-hover:gap-3 transition-all">
              {c.cta} <ArrowRight size={16} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

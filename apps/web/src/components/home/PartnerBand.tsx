import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Bike, ChefHat } from 'lucide-react'

/**
 * Bottom of the home page: two invitations, to open a table (restaurant or
 * home cook) and to deliver. They lead to the existing sign-up pages.
 */
export default function PartnerBand() {
  const { t } = useTranslation()
  return (
    <section aria-label={t('home_page.partner_label')} className="bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 pb-20 sm:px-6 md:grid-cols-2 md:px-12">
        <div className="rounded-[20px] p-8 text-white md:p-10" style={{ background: 'linear-gradient(135deg, #6b2a12 0%, #a8481c 100%)' }}>
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.12]">
            <ChefHat size={24} className="text-[#ffd28a]" aria-hidden="true" />
          </span>
          <h2 className="mt-5 font-serif text-[clamp(1.6rem,2.5vw,1.9rem)] font-black leading-tight">{t('home_page.partner_vendor_title')}</h2>
          <p className="mt-2.5 max-w-md leading-relaxed text-white/85">{t('home_page.partner_vendor_body')}</p>
          <Link to="/devenir-vendeur" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-extrabold text-[#c5611a] transition-transform hover:-translate-y-0.5">
            {t('footer.become_vendor')} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="rounded-[20px] bg-[#1f1f1f] p-8 text-white md:p-10">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.08]">
            <Bike size={24} className="text-[#ffd28a]" aria-hidden="true" />
          </span>
          <h2 className="mt-5 font-serif text-[clamp(1.6rem,2.5vw,1.9rem)] font-black leading-tight">{t('home_page.partner_driver_title')}</h2>
          <p className="mt-2.5 max-w-md leading-relaxed text-white/75">{t('home_page.partner_driver_body')}</p>
          <Link to="/devenir-livreur" className="mt-6 inline-flex items-center gap-2 rounded-xl border-[1.5px] border-white/50 px-5 py-3 font-extrabold text-white transition-colors hover:bg-white/10">
            {t('footer.become_driver')} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useScrollReveal } from '../hooks/useScrollReveal'
import SectionHeader from '../components/ui/SectionHeader'
import { Link } from 'react-router-dom'
import { Search, MapPin, Utensils, ChefHat, Star, ShieldCheck, Bell, CreditCard, MessageCircle, ArrowRight, Compass } from 'lucide-react'
import HowItWorksHighlights from '../components/HowItWorks'
import VendorCTA from '../components/VendorCTA'
import PageHero from '../components/ui/PageHero'

const STEPS_BUYER = [
  {
    n: '01',
    Icon: Search,
    get title() { return i18n.t('w.howItWorks.k1') },
    get desc() { return i18n.t('w.howItWorks.k2') },
  },
  {
    n: '02',
    Icon: MapPin,
    get title() { return i18n.t('w.howItWorks.k3') },
    get desc() { return i18n.t('w.howItWorks.k4') },
  },
  {
    n: '03',
    Icon: Utensils,
    get title() { return i18n.t('w.howItWorks.k5') },
    get desc() { return i18n.t('w.howItWorks.k6') },
  },
]

const STEPS_VENDOR = [
  {
    n: '01',
    Icon: ChefHat,
    get title() { return i18n.t('w.howItWorks.k7') },
    get desc() { return i18n.t('w.howItWorks.k8') },
  },
  {
    n: '02',
    Icon: Bell,
    get title() { return i18n.t('w.howItWorks.k9') },
    get desc() { return i18n.t('w.howItWorks.k10') },
  },
  {
    n: '03',
    Icon: Star,
    get title() { return i18n.t('w.howItWorks.k11') },
    get desc() { return i18n.t('w.howItWorks.k12') },
  },
]

const FAQS = [
  { get q() { return i18n.t('w.howItWorks.k13') }, get a() { return i18n.t('w.howItWorks.k14') } },
  { get q() { return i18n.t('w.howItWorks.k15') }, get a() { return i18n.t('w.howItWorks.k16') } },
  { get q() { return i18n.t('w.howItWorks.k17') }, get a() { return i18n.t('w.howItWorks.k18') } },
  { get q() { return i18n.t('w.howItWorks.k19') }, get a() { return i18n.t('w.howItWorks.k20') } },
  { get q() { return i18n.t('w.howItWorks.k21') }, get a() { return i18n.t('w.howItWorks.k22') } },
]

export default function HowItWorks() {
  const { t } = useTranslation()
  const ref = useScrollReveal()

  return (
    <div ref={ref}>
      <PageHero variant="tall" icon={Compass} eyebrow={t('w.howItWorks.k23')}
        title={<>{t('w.howItWorks.k24')} <em style={{ color: '#f4a828', fontStyle: 'italic' }}>{t('w.howItWorks.k25')}</em></>}
        subtitle={t('w.howItWorks.k26')} />

      <HowItWorksHighlights />

      {/* Pour les acheteurs */}
      <section className="bg-cream py-24">
        <div className="max-w-5xl mx-auto px-6">
          <SectionHeader label={t('w.howItWorks.k27')} title={t('w.howItWorks.k28')} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {STEPS_BUYER.map((s, i) => (
              <div key={s.n} data-reveal data-delay={`${i * 0.1}s`}
                className="bg-white rounded-2xl p-8 shadow-sm border border-black/[0.05] relative overflow-hidden group hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                <div className="absolute top-4 right-5 font-serif text-6xl font-black text-black/[0.04] select-none leading-none">{s.n}</div>
                <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center mb-5">
                  <s.Icon size={24} className="text-gold" />
                </div>
                <h3 className="t-h3 text-dark mb-3">{s.title}</h3>
                <p className="text-dark/60 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-10" data-reveal>
            <Link to="/cuisines" className="btn btn-gold">{t('w.howItWorks.k29')} <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      {/* Pour les vendeurs */}
      <section className="bg-dark2 py-24">
        <div className="max-w-5xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label={t('w.howItWorks.k30')} title={t('w.howItWorks.k31')} light />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {STEPS_VENDOR.map((s, i) => (
              <div key={s.n} data-reveal data-delay={`${i * 0.1}s`}
                className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-8 relative overflow-hidden group hover:bg-gold/[0.05] hover:border-gold/20 transition-all duration-300">
                <div className="absolute top-4 right-5 font-serif text-6xl font-black text-white/[0.03] select-none leading-none">{s.n}</div>
                <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center mb-5">
                  <s.Icon size={24} className="text-gold" />
                </div>
                <h3 className="t-h3 text-white mb-3">{s.title}</h3>
                <p className="text-muted text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-10" data-reveal>
            <Link to="/inscription?role=vendor" className="btn btn-gold">{t('w.howItWorks.k32')} <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      {/* Avantages */}
      <section className="bg-cream py-24">
        <div className="max-w-5xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label={t('w.howItWorks.k33')} title={t('w.howItWorks.k34')} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { Icon: ShieldCheck, title: t('w.howItWorks.k35'), desc: t('w.howItWorks.k36') },
              { Icon: CreditCard, title: t('w.howItWorks.k37'), desc: t('w.howItWorks.k38') },
              { Icon: MessageCircle, title: t('w.howItWorks.k39'), desc: t('w.howItWorks.k40') },
            ].map((f, i) => (
              <div key={f.title} data-reveal data-delay={`${i * 0.1}s`}
                className="bg-white rounded-2xl p-7 shadow-sm border border-black/[0.05] text-center hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                <div className="w-14 h-14 rounded-2xl bg-gold/10 flex items-center justify-center mx-auto mb-4">
                  <f.Icon size={28} className="text-gold" />
                </div>
                <h3 className="t-h4 text-dark mb-2">{f.title}</h3>
                <p className="text-muted text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-dark py-24">
        <div className="max-w-3xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label="FAQ" title={t('w.howItWorks.k41')} light />
          <div className="space-y-4">
            {FAQS.map((faq, i) => (
              <div key={faq.q} data-reveal data-delay={`${i * 0.07}s`}
                className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-6 hover:border-gold/20 transition-all duration-300">
                <h4 className="font-serif font-bold text-white text-base mb-2">{faq.q}</h4>
                <p className="text-muted text-sm leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <VendorCTA />

      {/* CTA */}
      <section className="bg-gold py-20 text-center" ref={useScrollReveal()}>
        <div className="max-w-2xl mx-auto px-6" data-reveal>
          <h2 className="t-h2 text-dark mb-4">{t('w.howItWorks.k42')}</h2>
          <p className="text-dark/70 mb-8">{t('w.howItWorks.k43')}</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/restaurants" className="btn bg-dark text-white hover:bg-dark/90">{t('w.howItWorks.k44')}</Link>
            <Link to="/inscription?role=vendor" className="btn bg-white text-dark hover:bg-white/90">{t('w.howItWorks.k32')}</Link>
          </div>
        </div>
      </section>
    </div>
  )
}

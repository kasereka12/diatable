import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useScrollReveal } from '../hooks/useScrollReveal'
import SectionHeader from '../components/ui/SectionHeader'
import { Link } from 'react-router-dom'
import { Download, ExternalLink, Mail, ArrowRight, Newspaper } from 'lucide-react'
import PageHero from '../components/ui/PageHero'

const PRESS_ARTICLES = [
  {
    source: 'TelQuel',
    get date() { return i18n.t('w.presse.k2') },
    get title() { return i18n.t('w.presse.k3') },
    get excerpt() { return i18n.t('w.presse.k4') },
    url: '#',
    logo: 'TQ',
    color: 'linear-gradient(135deg, #1a1a2e, #2d2d4e)',
  },
  {
    source: 'Médias24',
    get date() { return i18n.t('w.presse.k6') },
    get title() { return i18n.t('w.presse.k7') },
    get excerpt() { return i18n.t('w.presse.k8') },
    url: '#',
    logo: 'M24',
    color: 'linear-gradient(135deg, #b71c1c, #e53935)',
  },
  {
    source: 'Jeune Afrique',
    get date() { return i18n.t('w.presse.k10') },
    get title() { return i18n.t('w.presse.k11') },
    get excerpt() { return i18n.t('w.presse.k12') },
    url: '#',
    logo: 'JA',
    color: 'linear-gradient(135deg, #e65100, #f4a828)',
  },
  {
    source: 'L\'Économiste',
    get date() { return i18n.t('w.presse.k14') },
    get title() { return i18n.t('w.presse.k15') },
    get excerpt() { return i18n.t('w.presse.k16') },
    url: '#',
    logo: 'ÉCO',
    color: 'linear-gradient(135deg, #0d47a1, #1565c0)',
  },
]

const ASSETS = [
  { get label() { return i18n.t('w.presse.k18') }, size: '2.4 MB' },
  { get label() { return i18n.t('w.presse.k20') }, size: '8.1 MB' },
  { get label() { return i18n.t('w.presse.k22') }, size: '5.6 MB' },
  { get label() { return i18n.t('w.presse.k24') }, size: '3.2 MB' },
  { get label() { return i18n.t('w.presse.k26') }, size: '18 MB' },
]

const KEY_FIGURES = [
  { n: '200+', get l() { return i18n.t('w.presse.k28') } },
  { n: '30+', get l() { return i18n.t('w.presse.k29') } },
  { n: '8', get l() { return i18n.t('w.presse.k30') } },
  { n: '5K+', get l() { return i18n.t('w.presse.k31') } },
]

export default function Presse() {
  const { t } = useTranslation()
  const ref = useScrollReveal()

  return (
    <div ref={ref}>
      <PageHero variant="tall" icon={Newspaper} eyebrow={t('w.presse.k32')}
        title={<>{t('w.presse.k33')} <em style={{ color: '#f4a828', fontStyle: 'italic' }}>{t('w.presse.k34')}</em></>}
        subtitle={t('w.presse.k35')} />

      {/* Key figures */}
      <section className="bg-gold py-14">
        <div className="max-w-4xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {KEY_FIGURES.map((s, i) => (
              <div key={s.l} data-reveal data-delay={`${i * 0.08}s`} className="text-center">
                <div className="font-serif text-4xl font-black text-dark">{s.n}</div>
                <div className="text-dark/70 text-sm mt-1 font-medium">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Articles */}
      <section className="bg-cream py-24">
        <div className="max-w-5xl mx-auto px-6">
          <SectionHeader label={t('w.presse.k36')} title={t('w.presse.k37')} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PRESS_ARTICLES.map((a, i) => (
              <a key={a.source} href={a.url}
                data-reveal data-delay={`${(i % 2) * 0.1}s`}
                className="bg-white rounded-2xl overflow-hidden shadow-sm border border-black/[0.05]
                           hover:-translate-y-1 hover:shadow-md transition-all duration-300 group flex flex-col">
                <div className="h-24 flex items-center px-8 relative" style={{ background: a.color }}>
                  <span className="font-serif text-2xl font-black text-white/90">{a.logo}</span>
                  <span className="ml-auto text-white/50 text-xs">{a.date}</span>
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <h3 className="t-h4 text-dark mb-2">{a.title}</h3>
                  <p className="text-muted text-sm leading-relaxed flex-1">{a.excerpt}</p>
                  <div className="flex items-center gap-1.5 mt-4 text-gold text-xs font-semibold group-hover:gap-2.5 transition-all">
                    {t('w.presse.k38')} <ExternalLink size={13} />
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Press kit */}
      <section className="bg-dark2 py-24">
        <div className="max-w-4xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label={t('w.presse.k39')} title={t('w.presse.k40')} light />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {ASSETS.map((a, i) => (
              <div key={a.label} data-reveal data-delay={`${i * 0.08}s`}
                className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-5 flex items-center justify-between
                           hover:bg-gold/[0.05] hover:border-gold/20 transition-all duration-300 group cursor-pointer">
                <div>
                  <div className="text-white text-sm font-medium">{a.label}</div>
                  <div className="text-muted text-xs mt-0.5">{a.size}</div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-gold/10 flex items-center justify-center group-hover:bg-gold/20 transition-colors">
                  <Download size={16} className="text-gold" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Press contact */}
      <section className="bg-cream py-24">
        <div className="max-w-3xl mx-auto px-6 text-center" ref={useScrollReveal()}>
          <div data-reveal>
            <div className="w-16 h-16 rounded-2xl bg-gold/10 flex items-center justify-center mx-auto mb-6">
              <Mail size={32} className="text-gold" />
            </div>
            <h2 className="t-h2 text-dark mb-4">{t('w.presse.k41')}</h2>
            <p className="text-dark/60 mb-6">
              {t('w.presse.k42')}
            </p>
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-black/[0.05] inline-block text-left min-w-[280px]">
              <div className="text-sm text-muted mb-1">{t('w.presse.k43')}</div>
              <div className="font-serif font-bold text-dark text-lg mb-3">Aminata Sow</div>
              <a href="mailto:marketing@diatable.com" className="text-gold font-semibold text-sm hover:underline flex items-center gap-1.5">
                <Mail size={14} /> marketing@diatable.com
              </a>
            </div>
            <div className="mt-8">
              <Link to="/contact" className="btn btn-gold">
                {t('w.presse.k46')} <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { useAuth } from '../context/AuthContext'
import SectionHeader from '../components/ui/SectionHeader'
import { supabase } from '../lib/supabase'
import { Globe, Users, ShieldCheck, Heart, Store, MapPin } from 'lucide-react'
import WhyDiaTable from '../components/WhyDiaTable'
import Testimonials from '../components/Testimonials'
import PageHero from '../components/ui/PageHero'

export default function About() {
  const { t } = useTranslation()
  const ref = useScrollReveal()
  const { profile } = useAuth()
  const isVendor = profile?.role === 'vendor'
  interface TeamMember { id: string; initials: string; name: string; role: string; origin: string; bio?: string; avatar_bg?: string }
  const [team, setTeam]             = useState<TeamMember[]>([])
  const [teamLoading, setTeamLoading] = useState(true)

  const VALUES = [
    { Icon: Globe,       title: t('about_page.val1_title'), desc: t('about_page.val1_desc') },
    { Icon: Users,       title: t('about_page.val2_title'), desc: t('about_page.val2_desc') },
    { Icon: ShieldCheck, title: t('about_page.val3_title'), desc: t('about_page.val3_desc') },
    { Icon: Heart,       title: t('about_page.val4_title'), desc: t('about_page.val4_desc') },
  ]

  useEffect(() => {
    supabase
      .from('team')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => {
        if (data?.length) setTeam(data)
        setTeamLoading(false)
      })
  }, [])

  return (
    <div ref={ref}>
      <PageHero variant="tall" icon={Heart} eyebrow={t('about_page.hero_label')}
        title={<>{t('about_page.hero_title_before')} <em style={{ color: '#f4a828', fontStyle: 'italic' }}>{t('about_page.hero_title_em')}</em></>}
        subtitle={<>
          {t('about_page.hero_desc_before')}{' '}
          <em style={{ color: '#f4a828' }}>{t('about_page.hero_quote')}</em><br />
          {t('about_page.hero_desc_after')}
        </>} />

      {/* Story */}
      <section className="py-20" style={{ backgroundColor: '#eae5d9' }}>
        <div className="max-w-2xl mx-auto px-6 text-center" data-reveal>
          <h2 className="section-title">
            {t('about_page.mission_title_before')}{' '}
            <em>{t('about_page.mission_title_em')}</em>
          </h2>
          <div className="flex items-center justify-center gap-3 mt-5 mb-8">
            <span className="h-px w-10" style={{ backgroundColor: '#a04d12' }} aria-hidden="true" />
            <span className="section-label">{t('about_page.mission_label')}</span>
            <span className="h-px w-10" style={{ backgroundColor: '#a04d12' }} aria-hidden="true" />
          </div>
          <p className="leading-relaxed mb-4" style={{ color: 'rgba(31,31,31,0.70)' }}>
            {t('about_page.mission_p1')}
          </p>
          <p className="leading-relaxed" style={{ color: 'rgba(31,31,31,0.70)' }}>
            {t('about_page.mission_p2')}
          </p>
        </div>
      </section>

      {/* Impact band — bold full-width scale metrics */}
      <section className="py-16" style={{ backgroundColor: '#1f1f1f' }}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { Icon: Globe, n: '30+',  l: t('about_page.stat_countries') },
              { Icon: Store, n: '200+', l: t('about_page.stat_vendors') },
              { Icon: MapPin, n: '8',    l: t('about_page.stat_cities') },
              { Icon: Users, n: '5K+',  l: t('about_page.stat_expats') },
            ].map((s, i) => (
              <div key={s.l} data-reveal data-delay={`${i * 0.08}s`} className="text-center">
                <div className="flex justify-center mb-3">
                  <s.Icon size={22} style={{ color: '#c5611a' }} />
                </div>
                <div className="font-serif text-4xl md:text-5xl font-black" style={{ color: '#f8f8f8' }}>{s.n}</div>
                <div className="text-xs mt-2 uppercase tracking-wide" style={{ color: '#bd9f87' }}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-24" style={{ backgroundColor: '#504640' }}>
        <div className="max-w-6xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label={t('about_page.values_label')} title={t('about_page.values_title')} light />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {VALUES.map((v, i) => (
              <div key={v.title} data-reveal data-delay={`${i * 0.1}s`}
                className="rounded-2xl p-6 text-center transition-all duration-300"
                style={{ backgroundColor: 'rgba(248,248,248,0.04)', border: '1px solid rgba(248,248,248,0.08)' }}
                onMouseEnter={e => {
                  e.currentTarget.style.backgroundColor = 'rgba(197,97,26,0.08)'
                  e.currentTarget.style.borderColor = 'rgba(197,97,26,0.25)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.backgroundColor = 'rgba(248,248,248,0.04)'
                  e.currentTarget.style.borderColor = 'rgba(248,248,248,0.08)'
                }}
              >
                <div className="flex justify-center mb-4">
                  <v.Icon size={44} style={{ color: '#c5611a' }} />
                </div>
                <h3 className="font-serif font-bold text-base mb-2" style={{ color: '#f8f8f8' }}>{v.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: '#bd9f87' }}>{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="py-24" style={{ backgroundColor: '#eae5d9' }}>
        <div className="max-w-5xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label={t('about_page.team_label')} title={t('about_page.team_title')} />
          {teamLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-10 h-10 rounded-full animate-spin"
                style={{ border: '4px solid rgba(197,97,26,0.25)', borderTopColor: '#c5611a' }} />
            </div>
          ) : team.length === 0 ? (
            <p className="text-center py-12" style={{ color: '#80716a' }}>{t('about_page.team_none')}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {team.map((m, i) => (
                <div key={m.id} data-reveal data-delay={`${i * 0.12}s`}
                  className="rounded-2xl p-7 text-center transition-all duration-300 hover:-translate-y-1"
                  style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.06)', boxShadow: '0 2px 12px rgba(80,70,64,0.08)' }}
                  onMouseEnter={e => e.currentTarget.style.boxShadow = '0 8px 28px rgba(80,70,64,0.14)'}
                  onMouseLeave={e => e.currentTarget.style.boxShadow = '0 2px 12px rgba(80,70,64,0.08)'}
                >
                  <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center font-serif text-xl font-black"
                    style={{ background: m.avatar_bg || 'linear-gradient(135deg,#c5611a,#a04d12)', color: '#f8f8f8' }}>
                    {m.initials}
                  </div>
                  <h3 className="font-serif font-bold text-lg" style={{ color: '#1f1f1f' }}>{m.name}</h3>
                  <p className="text-xs font-semibold mt-1" style={{ color: '#c5611a' }}>{m.role}</p>
                  <p className="text-xs mt-2" style={{ color: '#80716a' }}>{m.origin}</p>
                  {m.bio && <p className="text-xs mt-3 leading-relaxed" style={{ color: 'rgba(31,31,31,0.60)' }}>{m.bio}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <WhyDiaTable />
      <Testimonials />

      {/* CTA */}
      <section className="py-20 text-center" style={{ backgroundColor: '#1f1f1f' }} ref={useScrollReveal()}>
        <div className="max-w-2xl mx-auto px-6" data-reveal>
          <h2 className="font-serif text-3xl font-bold mb-4" style={{ color: '#f8f8f8' }}>
            {t('about_page.cta_title_before')}{' '}
            <em style={{ color: '#c5611a', fontStyle: 'italic' }}>{t('about_page.cta_title_em')}</em>
          </h2>
          <p className="mb-8" style={{ color: '#80716a' }}>
            {t('about_page.cta_desc')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a href="/restaurants" className="btn btn-gold">{t('about_page.explore_btn')}</a>
            {!isVendor && (
              <a href="/inscription?role=vendor" className="btn btn-outline">{t('about_page.vendor_btn')}</a>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

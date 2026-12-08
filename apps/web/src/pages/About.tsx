import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import dish from '../assets/top-view-shakh-plov-delicious.jpg'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'

interface TeamMember { id: string; initials: string; name: string; role: string; origin: string; bio?: string; avatar_bg?: string; photo_url?: string | null }

/**
 * "À propos", editorial direction: warm paper, a very large Playfair title,
 * the founding question as a pull quote, a photo collage; the mission on two
 * magazine columns with a drop cap; the four values as large numbered cards;
 * the team (from the admin); a dark closing block.
 */
export default function About() {
  const { t } = useTranslation()
  const ref = useScrollReveal()
  const { profile } = useAuth()
  const isVendor = profile?.role === 'vendor'
  const [team, setTeam] = useState<TeamMember[]>([])
  const [teamLoading, setTeamLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('team')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
      .then(({ data }) => {
        if (data?.length) setTeam(data as TeamMember[])
        setTeamLoading(false)
      })
  }, [])

  const values = [
    { title: t('about_page.val1_title'), desc: t('about_page.val1_desc'), tone: 'terra' },
    { title: t('about_page.val2_title'), desc: t('about_page.val2_desc'), tone: 'paper' },
    { title: t('about_page.val3_title'), desc: t('about_page.val3_desc'), tone: 'ink' },
    { title: t('about_page.val4_title'), desc: t('about_page.val4_desc'), tone: 'paper' },
  ] as const

  return (
    <div ref={ref} style={{ backgroundColor: PAPER, color: INK }}>
      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-36 md:pt-44 pb-20 grid gap-14 lg:grid-cols-2 items-center">
        <div className="flex flex-col gap-7" data-reveal>
          <h1 className="font-serif font-black leading-[0.98] tracking-[-0.02em]" style={{ fontSize: 'clamp(3rem, 6vw, 5.4rem)' }}>
            {t('about_page.hero_title_before')} <em className="italic font-extrabold" style={{ color: TERRA }}>{t('about_page.hero_title_em')}</em>.
          </h1>
          <p className="font-serif italic text-2xl md:text-[1.7rem] leading-snug" style={{ color: '#4a3f38' }}>{t('about_page.hero_quote')}</p>
          <p className="text-lg leading-relaxed max-w-xl" style={{ color: '#4a3f38' }}>
            {t('about_page.hero_desc_before')} {t('about_page.hero_desc_after')}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/restaurants" className="rounded-full px-6 py-3.5 font-bold text-white transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>{t('about_page.explore_btn')}</Link>
            {!isVendor && (
              <Link to="/devenir-vendeur" className="rounded-full px-6 py-3.5 font-bold border-[1.5px] transition-colors hover:bg-black/5" style={{ borderColor: INK, color: INK }}>{t('about_page.vendor_btn')}</Link>
            )}
          </div>
        </div>
        <div className="relative min-h-[420px] md:min-h-[520px]" data-reveal data-delay="0.1s">
          <img src={dish} alt="" className="absolute right-0 top-0 w-[74%] h-[320px] md:h-[400px] object-cover rounded-[28px]" />
          <img src={dish} alt="" className="absolute left-0 bottom-0 w-[50%] h-[200px] md:h-[260px] object-cover rounded-[28px] border-8" style={{ borderColor: PAPER, objectPosition: '80% 70%' }} />
          <div className="absolute right-4 bottom-8 md:right-6 md:bottom-10 max-w-[220px] rounded-[20px] px-5 py-4" style={{ backgroundColor: INK, color: '#fff' }}>
            <span className="block font-serif text-[22px] font-extrabold">Casablanca</span>
            <span className="text-sm" style={{ color: '#d8c9bf' }}>{t('about_page.collage_caption')}</span>
          </div>
        </div>
      </section>

      {/* Mission */}
      <section style={{ backgroundColor: '#fffdf9', borderTop: '1px solid #e8dfd2', borderBottom: '1px solid #e8dfd2' }}>
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-20 md:py-24 grid gap-12 lg:grid-cols-3">
          <h2 className="font-serif font-black text-4xl md:text-[2.9rem] leading-[1.05]" data-reveal>
            {t('about_page.mission_title_before')} <em className="italic" style={{ color: TERRA }}>{t('about_page.mission_title_em')}</em>.
          </h2>
          <p className="text-lg leading-[1.75]" style={{ color: '#4a3f38' }} data-reveal data-delay="0.05s">
            <span className="float-left font-serif font-black text-[4.5rem] leading-[0.8] pr-3 pt-1.5" style={{ color: TERRA }}>{t('about_page.mission_p1').charAt(0)}</span>
            {t('about_page.mission_p1').slice(1)}
          </p>
          <p className="text-lg leading-[1.75]" style={{ color: '#4a3f38' }} data-reveal data-delay="0.1s">{t('about_page.mission_p2')}</p>
        </div>
      </section>

      {/* Values */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 py-20 md:py-24">
        <h2 className="font-serif font-black text-4xl md:text-[2.9rem] mb-10" data-reveal>{t('about_page.values_heading')}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((v, i) => {
            const terra = v.tone === 'terra'
            const ink = v.tone === 'ink'
            return (
              <div
                key={v.title}
                data-reveal data-delay={`${i * 0.08}s`}
                className="rounded-[28px] p-7 min-h-[240px] flex flex-col justify-between transition-transform hover:-translate-y-1"
                style={{
                  backgroundColor: terra ? TERRA : ink ? INK : '#fffdf9',
                  color: terra || ink ? '#fff' : INK,
                  border: terra || ink ? 'none' : '1px solid #e8dfd2',
                }}
              >
                <span className="font-serif font-black text-[3.4rem] leading-none" style={{ color: terra ? '#fff' : ink ? '#f0a37e' : TERRA }}>{i + 1}</span>
                <div>
                  <h3 className="text-xl font-bold mb-2">{v.title}</h3>
                  <p className="text-[15px] leading-relaxed" style={{ color: terra ? '#fbe3d6' : ink ? '#d8c9bf' : '#4a3f38' }}>{v.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Team */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pb-20 md:pb-24">
        <h2 className="font-serif font-black text-4xl md:text-[2.9rem] mb-10" data-reveal>{t('about_page.team_heading')}</h2>
        {teamLoading ? (
          <div className="grid gap-6 grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map(i => <div key={i} className="aspect-[4/5] rounded-3xl animate-pulse" style={{ backgroundColor: '#ece3d6' }} />)}
          </div>
        ) : team.length === 0 ? (
          <p style={{ color: '#6b5d54' }}>{t('about_page.team_none')}</p>
        ) : (
          <div className="grid gap-6 grid-cols-2 lg:grid-cols-4">
            {team.map((m, i) => (
              <div key={m.id} data-reveal data-delay={`${i * 0.08}s`}>
                {m.photo_url ? (
                  <img src={m.photo_url} alt={m.name} className="w-full aspect-[4/5] object-cover rounded-3xl" />
                ) : (
                  <div className="w-full aspect-[4/5] rounded-3xl flex items-center justify-center font-serif font-black text-5xl text-white" style={{ background: m.avatar_bg || TERRA }}>
                    {m.initials}
                  </div>
                )}
                <p className="mt-4 text-lg font-bold">{m.name}</p>
                <p className="text-sm" style={{ color: TERRA }}>{m.role}</p>
                {m.origin ? <p className="text-sm" style={{ color: '#6b5d54' }}>{m.origin}</p> : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Closing */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pb-24">
        <div className="rounded-[36px] px-8 py-12 md:px-14 md:py-16 grid gap-8 lg:grid-cols-2 items-center" style={{ backgroundColor: INK, color: '#fff' }} data-reveal>
          <h2 className="font-serif font-black text-4xl md:text-5xl leading-[1.05]">
            {t('about_page.closing_before')} <em className="italic" style={{ color: '#f0a37e' }}>{t('about_page.closing_em')}</em>.
          </h2>
          <div className="flex flex-col gap-5">
            <p className="text-lg leading-relaxed" style={{ color: '#d8c9bf' }}>{t('about_page.cta_desc')}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/restaurants" className="rounded-full px-6 py-3.5 font-extrabold transition-transform hover:-translate-y-0.5" style={{ backgroundColor: PAPER, color: INK }}>{t('about_page.explore_btn')}</Link>
              {!isVendor && <Link to="/devenir-vendeur" className="rounded-full px-6 py-3.5 font-extrabold border-[1.5px] border-white/50 text-white hover:bg-white/10">{t('about_page.closing_cook')}</Link>}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { ChefHat, HandHeart, MapPin, ShieldCheck, ArrowUpRight } from 'lucide-react'
import dish from '../assets/top-view-shakh-plov-delicious.jpg'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'

interface Table { id: string; name: string; image_url: string | null; cuisine_label: string | null; cuisine: string | null; location: string | null }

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
  const [tables, setTables] = useState<Table[]>([])
  const [stats, setStats] = useState<{ tables: number; cuisines: number } | null>(null)

  // Real tables for the collage and the strip; live figures (no invented numbers).
  useEffect(() => {
    supabase
      .from('restaurants')
      .select('id, name, image_url, cuisine, cuisine_label, location')
      .eq('is_active', true)
      .then(({ data }) => {
        const rows = (data ?? []) as Table[]
        const withPhoto = rows.filter(r => r.image_url)
        setTables(withPhoto.slice(0, 4))
        const cuisines = new Set(rows.map(r => (r.cuisine_label || r.cuisine || '').trim().toLowerCase()).filter(Boolean))
        if (rows.length) setStats({ tables: rows.length, cuisines: cuisines.size })
      })
  }, [])
  const main = tables[0]
  const second = tables[1]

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
    { title: t('about_page.c1_title'), desc: t('about_page.c1_desc'), tone: 'terra', Icon: ChefHat },
    { title: t('about_page.c2_title'), desc: t('about_page.c2_desc'), tone: 'paper', Icon: ShieldCheck },
    { title: t('about_page.c3_title'), desc: t('about_page.c3_desc'), tone: 'ink', Icon: HandHeart },
    { title: t('about_page.c4_title'), desc: t('about_page.c4_desc'), tone: 'paper', Icon: MapPin },
  ] as const

  return (
    <div ref={ref} style={{ backgroundColor: PAPER, color: INK }}>
      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-36 md:pt-44 pb-20 grid gap-14 lg:grid-cols-2 items-center">
        <div className="flex flex-col gap-7" data-reveal>
          <h1 className="font-serif font-black leading-[1.02] tracking-[-0.02em]" style={{ fontSize: 'clamp(2.6rem, 5vw, 4.4rem)' }}>
            {t('about_page.hero_title_before')}
          </h1>
          <p className="text-xl leading-relaxed max-w-xl" style={{ color: '#3a302a' }}>{t('about_page.hero_lead')}</p>
          <p className="text-base leading-relaxed max-w-xl" style={{ color: '#6b5d54' }}>{t('about_page.hero_origin')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/restaurants" className="rounded-full px-6 py-3.5 font-bold text-white transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>{t('about_page.explore_btn')}</Link>
            {!isVendor && (
              <Link to="/devenir-vendeur" className="rounded-full px-6 py-3.5 font-bold border-[1.5px] transition-colors hover:bg-black/5" style={{ borderColor: INK, color: INK }}>{t('about_page.vendor_btn')}</Link>
            )}
          </div>
        </div>
        <div className="relative min-h-[420px] md:min-h-[520px]" data-reveal data-delay="0.1s">
          <div className="absolute right-0 top-0 w-[74%] h-[320px] md:h-[400px] rounded-[28px] overflow-hidden shadow-[0_30px_60px_-30px_rgba(31,26,23,0.45)]" style={{ transform: 'rotate(1.2deg)' }}>
            <img src={main?.image_url || dish} alt={main?.name ?? ''} className="w-full h-full object-cover" />
          </div>
          <div className="absolute left-0 bottom-0 w-[50%] h-[200px] md:h-[260px] rounded-[28px] overflow-hidden border-8 shadow-[0_24px_50px_-28px_rgba(31,26,23,0.5)]" style={{ borderColor: PAPER, transform: 'rotate(-2deg)' }}>
            <img src={second?.image_url || dish} alt={second?.name ?? ''} className="w-full h-full object-cover" style={second ? undefined : { objectPosition: '80% 70%' }} />
          </div>
          {main ? (
            <Link to={`/restaurants/${main.id}`} className="group absolute right-4 bottom-8 md:right-6 md:bottom-10 max-w-[240px] rounded-[20px] px-5 py-4 transition-transform hover:-translate-y-0.5" style={{ backgroundColor: INK, color: '#fff' }}>
              <span className="flex items-center justify-between gap-3 font-serif text-[20px] font-extrabold leading-tight">{main.name}<ArrowUpRight size={18} className="flex-none transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style={{ color: '#f0a37e' }} /></span>
              <span className="text-sm" style={{ color: '#d8c9bf' }}>{[main.cuisine_label || main.cuisine, main.location].filter(Boolean).join(' · ')}</span>
            </Link>
          ) : (
            <div className="absolute right-4 bottom-8 md:right-6 md:bottom-10 max-w-[220px] rounded-[20px] px-5 py-4" style={{ backgroundColor: INK, color: '#fff' }}>
              <span className="block font-serif text-[22px] font-extrabold">Casablanca</span>
              <span className="text-sm" style={{ color: '#d8c9bf' }}>{t('about_page.collage_caption')}</span>
            </div>
          )}
        </div>
      </section>

      {/* Live figures */}
      {stats && (
        <section className="max-w-7xl mx-auto px-6 md:px-12 pb-16">
          <div className="grid grid-cols-3 rounded-[28px] overflow-hidden" style={{ border: '1px solid #e8dfd2', backgroundColor: '#fffdf9' }} data-reveal>
            {[
              { n: String(stats.tables), l: t('about_page.stat_tables') },
              { n: String(stats.cuisines), l: t('about_page.stat_cuisines') },
              { n: '1', l: t('about_page.stat_city') },
            ].map((f, i) => (
              <div key={f.l} className="px-5 py-7 md:px-9 md:py-9" style={{ borderLeft: i ? '1px solid #e8dfd2' : 'none' }}>
                <span className="block font-serif font-black leading-none" style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.6rem)', color: i === 0 ? TERRA : INK }}>{f.n}</span>
                <span className="mt-2 block text-[15px]" style={{ color: '#6b5d54' }}>{f.l}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mission */}
      <section style={{ backgroundColor: '#fffdf9', borderTop: '1px solid #e8dfd2', borderBottom: '1px solid #e8dfd2' }}>
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-20 md:py-24 grid gap-12 lg:grid-cols-3">
          <h2 className="font-serif font-black text-4xl md:text-[2.6rem] leading-[1.1]" data-reveal>{t('about_page.why_title')}</h2>
          <p className="text-lg leading-[1.75]" style={{ color: '#4a3f38' }} data-reveal data-delay="0.05s">{t('about_page.why_p1')}</p>
          <p className="text-lg leading-[1.75]" style={{ color: '#4a3f38' }} data-reveal data-delay="0.1s">{t('about_page.why_p2')}</p>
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
                <div className="flex items-start justify-between">
                  <span className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ backgroundColor: terra ? 'rgba(255,255,255,0.16)' : ink ? 'rgba(240,163,126,0.14)' : '#f6e6da', color: terra ? '#fff' : ink ? '#f0a37e' : TERRA }}>
                    <v.Icon size={26} strokeWidth={1.8} />
                  </span>
                  <span className="font-serif font-black text-2xl leading-none" style={{ color: terra ? 'rgba(255,255,255,0.55)' : ink ? 'rgba(240,163,126,0.6)' : '#d9c6b4' }}>0{i + 1}</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold mb-2">{v.title}</h3>
                  <p className="text-[15px] leading-relaxed" style={{ color: terra ? '#fbe3d6' : ink ? '#d8c9bf' : '#4a3f38' }}>{v.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* A few tables */}
      {tables.length >= 3 && (
        <section style={{ backgroundColor: '#efe6d8' }}>
          <div className="max-w-7xl mx-auto px-6 md:px-12 py-20 md:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10" data-reveal>
              <h2 className="font-serif font-black text-4xl md:text-[2.9rem] leading-[1.1]">{t('about_page.tables_heading')}</h2>
              <Link to="/restaurants" className="font-bold underline underline-offset-4 decoration-2" style={{ color: TERRA }}>{t('about_page.tables_all')}</Link>
            </div>
            <div className="grid gap-5 grid-cols-2 lg:grid-cols-4">
              {tables.map((r, i) => (
                <Link key={r.id} to={`/restaurants/${r.id}`} className="group block" data-reveal data-delay={`${i * 0.07}s`}>
                  <div className="aspect-[4/5] rounded-[24px] overflow-hidden">
                    <img src={r.image_url ?? dish} alt={r.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  </div>
                  <p className="mt-3 text-lg font-bold leading-snug">{r.name}</p>
                  <p className="text-sm" style={{ color: '#6b5d54' }}>{[r.cuisine_label || r.cuisine, r.location].filter(Boolean).join(' · ')}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Team */}
      <div className="h-20 md:h-24" />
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
          <h2 className="font-serif font-black text-4xl md:text-[2.8rem] leading-[1.1]">{t('about_page.closing_before')}</h2>
          <div className="flex flex-col gap-5">
            <p className="text-lg leading-relaxed" style={{ color: '#d8c9bf' }}>{t('about_page.closing_desc')}</p>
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

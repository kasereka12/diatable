import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useScrollReveal } from '../hooks/useScrollReveal'
import SectionHeader from '../components/ui/SectionHeader'
import { Link } from 'react-router-dom'
import { MapPin, Clock, Briefcase, Heart, Users, Zap, Globe, ChevronDown, ChevronUp, ArrowRight, Mail } from 'lucide-react'
import PageHero from '../components/ui/PageHero'

const PERKS = [
  { Icon: Heart,   get title() { return i18n.t('w.carrieres.k1') },  get desc() { return i18n.t('w.carrieres.k2') } },
  { Icon: Globe,   get title() { return i18n.t('w.carrieres.k3') }, get desc() { return i18n.t('w.carrieres.k4') } },
  { Icon: Zap,     get title() { return i18n.t('w.carrieres.k5') },  get desc() { return i18n.t('w.carrieres.k6') } },
  { Icon: Users,   get title() { return i18n.t('w.carrieres.k7') },  get desc() { return i18n.t('w.carrieres.k8') } },
]

const JOBS = [
  {
    id: 1,
    get title() { return i18n.t('w.carrieres.k9') },
    type: 'CDI',
    location: 'Casablanca',
    get dept() { return i18n.t('w.carrieres.k11') },
    get remote() { return i18n.t('w.carrieres.k12') },
    get desc() { return i18n.t('w.carrieres.k13') },
    skills: [i18n.t('w.carrieres.k14'), 'SEO/SEA', i18n.t('w.carrieres.k15'), i18n.t('w.carrieres.k16')],
  },
  {
    id: 2,
    get title() { return i18n.t('w.carrieres.k17') },
    type: 'CDI',
    location: 'Casablanca',
    get dept() { return i18n.t('w.carrieres.k18') },
    get remote() { return i18n.t('w.carrieres.k19') },
    get desc() { return i18n.t('w.carrieres.k20') },
    skills: ['React', 'Node.js', 'Supabase', 'PostgreSQL', 'TypeScript'],
  },
  {
    id: 3,
    get title() { return i18n.t('w.carrieres.k26') },
    type: 'CDI',
    get location() { return i18n.t('w.carrieres.k27') },
    get dept() { return i18n.t('w.carrieres.k28') },
    get remote() { return i18n.t('w.carrieres.k29') },
    get desc() { return i18n.t('w.carrieres.k30') },
    skills: [i18n.t('w.carrieres.k31'), i18n.t('w.carrieres.k32'), i18n.t('w.carrieres.k33'), i18n.t('w.carrieres.k34')],
  },
  {
    id: 4,
    get title() { return i18n.t('w.carrieres.k35') },
    type: 'CDD 6 mois',
    location: 'Marrakech',
    get dept() { return i18n.t('w.carrieres.k37') },
    get remote() { return i18n.t('w.carrieres.k29') },
    get desc() { return i18n.t('w.carrieres.k38') },
    skills: [i18n.t('w.carrieres.k39'), i18n.t('w.carrieres.k40'), i18n.t('w.carrieres.k41'), i18n.t('w.carrieres.k42')],
  },
  {
    id: 5,
    get title() { return i18n.t('w.carrieres.k43') },
    type: 'Stage 4-6 mois',
    location: 'Casablanca',
    get dept() { return i18n.t('w.carrieres.k44') },
    get remote() { return i18n.t('w.carrieres.k12') },
    get desc() { return i18n.t('w.carrieres.k45') },
    skills: ['Figma', i18n.t('w.carrieres.k47'), i18n.t('w.carrieres.k48'), i18n.t('w.carrieres.k49')],
  },
]

const DEPT_COLORS: Record<string, string> = {
  Marketing: 'bg-purple-100 text-purple-700',
  Tech: 'bg-blue-100 text-blue-700',
  Communauté: 'bg-green-100 text-green-700',
  Commercial: 'bg-orange-100 text-orange-700',
  Design: 'bg-pink-100 text-pink-700',
}

interface Job {
  id: number
  title: string
  type: string
  location: string
  dept: string
  remote: string
  desc: string
  skills: string[]
}

function JobCard({ job }: { job: Job }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-black/[0.05] overflow-hidden transition-all duration-300 hover:shadow-md">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left p-6 flex items-start justify-between gap-4"
      >
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={`text-[0.65rem] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full ${DEPT_COLORS[job.dept]}`}>
              {job.dept}
            </span>
            <span className="text-[0.65rem] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-gold/10 text-gold-dark">
              {job.type}
            </span>
          </div>
          <h3 className="t-h3 text-dark">{job.title}</h3>
          <div className="flex flex-wrap gap-4 mt-2">
            <span className="flex items-center gap-1 text-muted text-xs"><MapPin size={12} />{job.location}</span>
            <span className="flex items-center gap-1 text-muted text-xs"><Clock size={12} />{job.remote}</span>
          </div>
        </div>
        <div className="w-8 h-8 rounded-lg bg-cream flex items-center justify-center flex-shrink-0 mt-1">
          {open ? <ChevronUp size={16} className="text-muted" /> : <ChevronDown size={16} className="text-muted" />}
        </div>
      </button>

      {open && (
        <div className="px-6 pb-6 border-t border-black/[0.05] pt-5">
          <p className="text-dark/70 text-sm leading-relaxed mb-4">{job.desc}</p>
          <div className="flex flex-wrap gap-2 mb-5">
            {job.skills.map(s => (
              <span key={s} className="text-xs bg-cream text-dark/70 font-medium px-3 py-1 rounded-full">{s}</span>
            ))}
          </div>
          <Link to={`/contact`}
            className="btn btn-gold text-sm">
            {t('w.carrieres.k50')} <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </div>
  )
}

export default function Carrieres() {
  const { t } = useTranslation()
  const ref = useScrollReveal()

  return (
    <div ref={ref}>
      {/* Header */}
      <PageHero variant="tall" icon={Briefcase} eyebrow={t('w.carrieres.k51')}
        title={<>{t('w.carrieres.k52')} <em style={{ color: '#f4a828', fontStyle: 'italic' }}>DiaTable</em></>}
        subtitle={t('w.carrieres.k54')} />

      {/* Perks */}
      <section className="bg-cream py-24">
        <div className="max-w-5xl mx-auto px-6">
          <SectionHeader label={t('w.carrieres.k55')} title={t('w.carrieres.k56')} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PERKS.map((p, i) => (
              <div key={p.title} data-reveal data-delay={`${i * 0.1}s`}
                className="bg-white rounded-2xl p-7 shadow-sm border border-black/[0.05] hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center mb-4">
                  <p.Icon size={24} className="text-gold" />
                </div>
                <h3 className="t-h4 text-dark mb-2">{p.title}</h3>
                <p className="text-muted text-sm leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Jobs */}
      <section className="bg-dark2 py-24">
        <div className="max-w-4xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label={t('w.carrieres.k57')} title={t('w.carrieres.k58')} light />
          <div className="space-y-4">
            {JOBS.map((job, i) => (
              <div key={job.id} data-reveal data-delay={`${i * 0.07}s`}>
                <JobCard job={job} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Candidature spontanée */}
      <section className="bg-cream py-24">
        <div className="max-w-3xl mx-auto px-6 text-center" ref={useScrollReveal()}>
          <div data-reveal>
            <div className="w-16 h-16 rounded-2xl bg-gold/10 flex items-center justify-center mx-auto mb-6">
              <Briefcase size={32} className="text-gold" />
            </div>
            <h2 className="t-h2 text-dark mb-4">{t('w.carrieres.k59')}</h2>
            <p className="text-dark/60 mb-8 max-w-md mx-auto">
              {t('w.carrieres.k60')}
            </p>
            <a href="mailto:contact@diatable.com" className="btn btn-gold">
              <Mail size={16} /> contact@diatable.com
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}

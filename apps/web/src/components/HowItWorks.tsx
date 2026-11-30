import { useTranslation } from 'react-i18next'
import { useScrollReveal } from '../hooks/useScrollReveal'
import SectionHeader from './ui/SectionHeader'

export default function HowItWorks() {
  const { t } = useTranslation()
  const ref = useScrollReveal()

  const STEPS = [
    { num: '01', title: t('how.step1_title'), desc: t('how.step1_desc') },
    { num: '02', title: t('how.step2_title'), desc: t('how.step2_desc') },
    { num: '03', title: t('how.step3_title'), desc: t('how.step3_desc') },
  ]

  return (
    <section id="about" className="py-24 md:py-32 relative overflow-hidden" style={{ backgroundColor: '#1f1f1f' }} ref={ref}>
      <div className="max-w-6xl mx-auto px-6 relative">
        <SectionHeader label={t('how.label')} title={t('how.title')} light />

        <div className="relative">
        {/* Ligne de connexion desktop, à mi-hauteur des numéros */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute top-[3rem] h-px"
          style={{ left: '16.66%', right: '16.66%', backgroundColor: 'rgba(217,114,42,0.45)' }}
        />
        <ol className="relative grid grid-cols-1 md:grid-cols-3 gap-y-14 md:gap-y-0">

          {STEPS.map((s, i) => (
            <li
              key={s.num}
              data-reveal
              data-delay={`${i * 0.15}s`}
              className="text-center px-8 relative list-none"
            >
              {/* Le numéro porte la séquence : c'est l'ancre visuelle de l'étape */}
              <div className="flex justify-center">
                <span
                  className="relative font-serif font-black leading-none px-5 lining-nums tabular-nums"
                  style={{ fontSize: 'clamp(4.5rem, 8vw, 6rem)', color: '#d9722a', backgroundColor: '#1f1f1f' }}
                >
                  <span className="sr-only">{t('how.step')} </span>{s.num}
                </span>
              </div>

              <h3
                className="font-serif font-black text-[1.6rem] leading-[1.15] mt-6 mb-4 text-balance"
                style={{ color: '#f8f8f8' }}
              >
                {s.title}
              </h3>
              <p className="text-[0.95rem] leading-[1.75] max-w-[260px] mx-auto" style={{ color: '#bd9f87' }}>
                {s.desc}
              </p>
            </li>
          ))}
        </ol>
        </div>
      </div>
    </section>
  )
}

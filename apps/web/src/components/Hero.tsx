import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { useListings } from './home/useListings'
import heroBg from '../assets/top-view-shakh-plov-delicious.jpg'
import { plainCuisineLabel } from '../lib/cuisineLabel'

const WORD_MS = 3000
const MAX_CUISINES = 6

type HeroCuisine = { value: string; label: string; image: string }

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * "Ce soir, cuisine sénégalaise": the headline cycles through the cuisines
 * that really have tables online, every 3 s, and the plate beside it changes
 * with it. Clicking the cuisine filters the tables below. Without tables yet,
 * the original headline and plate stay.
 */
export default function Hero({ onPickCuisine, onFind }: { onPickCuisine: (cuisine: string) => void; onFind: () => void }) {
  const { t, i18n } = useTranslation()
  const listings = useListings({})
  const [idx, setIdx] = useState(0)
  const [out, setOut] = useState(false)

  // The most common cuisines first, each shown with the photo of its best
  // rated table (the house plate when none of its tables has a photo).
  const cuisines = useMemo<HeroCuisine[]>(() => {
    const rows = listings.data?.pages.flatMap(p => p.data) ?? []
    const map = new Map<string, HeroCuisine & { n: number; score: number }>()
    for (const r of rows) {
      if (!r.cuisine) continue
      const score = !r.image_url ? -2 : r.reviews > 0 ? Number(r.rating ?? 0) : -1
      const e = map.get(r.cuisine)
      if (!e) {
        const label = plainCuisineLabel(r.cuisine_label) || r.cuisine
        map.set(r.cuisine, { value: r.cuisine, label, image: r.image_url ?? heroBg, n: 1, score })
      } else {
        e.n += 1
        if (score > e.score) { e.image = r.image_url ?? heroBg; e.score = score }
      }
    }
    return [...map.values()].sort((a, b) => b.n - a.n).slice(0, MAX_CUISINES)
  }, [listings.data])

  useEffect(() => {
    if (cuisines.length < 2 || reducedMotion()) return
    let swap: ReturnType<typeof setTimeout> | undefined
    const id = setInterval(() => {
      setOut(true)
      swap = setTimeout(() => { setIdx(i => (i + 1) % cuisines.length); setOut(false) }, 350)
    }, WORD_MS)
    return () => { clearInterval(id); clearTimeout(swap) }
  }, [cuisines.length])

  const current = cuisines.length ? cuisines[idx % cuisines.length] : null
  const word = current ? (i18n.language.startsWith('fr') ? current.label.toLocaleLowerCase('fr') : current.label) : ''
  const titleStyle = { fontSize: 'clamp(2.2rem, 5vw, 4rem)', textShadow: '0 4px 24px rgba(0,0,0,0.25)' }

  return (
    <section id="home" className="relative w-full overflow-hidden" style={{ backgroundColor: '#c5611a' }}>
      {/* A fine grain, as in the mockup, and a soft light behind the plate. */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(100deg, rgba(0,0,0,0.35) 0 2px, transparent 2px 9px), repeating-linear-gradient(97deg, rgba(0,0,0,0.18) 0 1px, transparent 1px 23px)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 55% 70% at 72% 55%, rgba(255,214,150,0.22), transparent 70%)' }}
      />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 pb-14 pt-28 sm:px-6 md:grid-cols-2 md:gap-12 md:px-12 md:pb-20 md:pt-36">
        <div className="relative z-10 text-white">
          {current ? (
            <h1 className="font-serif font-black leading-[1.04] tracking-tight" style={titleStyle}>
              {t('hero.tonight')}{' '}
              <button
                type="button"
                onClick={() => onPickCuisine(current.value)}
                aria-label={t('hero.see_cuisine', { cuisine: current.label })}
                className={`inline-block italic text-[#f4a828] underline decoration-[#f4a828]/40 decoration-2 underline-offset-[0.18em] transition-[opacity,transform] duration-500 hover:decoration-[#f4a828] ${out ? 'translate-y-3 opacity-0' : 'translate-y-0 opacity-100'}`}
              >
                {word}
              </button>
            </h1>
          ) : (
            <h1 className="font-serif font-black leading-[1.04] tracking-tight" style={titleStyle}>
              {t('hero.headline1')} <em className="italic text-[#f4a828]">{t('hero.headline_shimmer')}</em> {t('hero.headline2')}
            </h1>
          )}
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 md:text-lg">
            {current ? t('hero.tonight_sub') : t('hero.subtext')}
          </p>
          <button
            type="button"
            onClick={onFind}
            className="mt-7 inline-flex items-center gap-2.5 rounded-full bg-[#1f1f1f] px-6 py-3.5 font-semibold text-white transition-transform hover:-translate-y-0.5"
          >
            {t('hero.find_food')} <ChevronDown size={18} strokeWidth={2.5} />
          </button>
        </div>

        {/* The plate: a round photo with a white rim; photos crossfade with the word. */}
        <div className="relative order-first mx-auto aspect-square w-[min(78vw,300px)] md:order-none md:w-full md:max-w-[440px]">
          <div className="absolute inset-0 translate-x-2 translate-y-3 rounded-full bg-black/20 blur-md" />
          <div className="absolute inset-0 overflow-hidden rounded-full border-[10px] border-[#fbfaf7] bg-[#f1eee8] md:border-[14px]">
            {cuisines.length === 0 ? (
              <img src={heroBg} alt="" className="h-full w-full object-cover" />
            ) : cuisines.map((c, i) => (
              <img
                key={c.value}
                src={c.image}
                alt=""
                loading={i === 0 ? 'eager' : 'lazy'}
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
                style={{ opacity: i === idx % cuisines.length ? 1 : 0 }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

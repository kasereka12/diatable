import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { useListings } from './home/useListings'
import heroBg from '../assets/top-view-shakh-plov-delicious.jpg'
import { plainCuisineLabel } from '../lib/cuisineLabel'

const WORD_MS = 3000
/**
 * Looping video behind the hero on phones: a free Pexels clip (rice cooking
 * in an iron pot) stored in Supabase until DiaTable's own video; VITE_HERO_VIDEO_URL
 * replaces it. Visitors saving data or reducing motion get the drifting photos.
 */
const HERO_VIDEO: string | undefined = import.meta.env.VITE_HERO_VIDEO_URL
  || 'https://bdkvaytsxqjfowqsvvbn.supabase.co/storage/v1/object/public/menuimages/3209243-hd_1280_720_25fps.mp4'
const MAX_CUISINES = 6

type HeroCuisine = { value: string; label: string; image: string }

/** Part of the day for the headline: "Ce matin", "Ce midi", "Cet après-midi", "Ce soir", "Cette nuit". */
function dayPeriod(hour: number): 'morning' | 'noon' | 'afternoon' | 'evening' | 'night' {
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 15) return 'noon'
  if (hour >= 15 && hour < 18) return 'afternoon'
  if (hour >= 18 && hour < 23) return 'evening'
  return 'night'
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** No video for visitors asking to save data or to reduce motion (the photo stays). */
const videoAllowed = () =>
  !!HERO_VIDEO && !reducedMotion() &&
  !(typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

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
  const [period, setPeriod] = useState(() => dayPeriod(new Date().getHours()))

  // The page may stay open across a change of period (lunch to afternoon…).
  useEffect(() => {
    const id = setInterval(() => setPeriod(dayPeriod(new Date().getHours())), 60_000)
    return () => clearInterval(id)
  }, [])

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
  const [withVideo] = useState(videoAllowed)
  const photos = cuisines.length ? cuisines : [{ value: 'house', label: '', image: heroBg }]
  const titleStyle = { fontSize: 'clamp(2.2rem, 5vw, 4rem)', textShadow: '0 4px 24px rgba(0,0,0,0.25)' }

  return (
    <section
      id="home"
      className="relative w-full overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #6b2a12 0%, #8a3a17 55%, #a8481c 100%)' }}
    >
      {/* Phones: full-bleed moving background (video, or the dish photos drifting) under a dark veil. */}
      <div className="absolute inset-0 md:hidden" aria-hidden="true">
        {withVideo ? (
          <video className="h-full w-full object-cover" src={HERO_VIDEO} poster={photos[0].image} autoPlay muted loop playsInline preload="metadata" />
        ) : photos.map((c, i) => (
          <img
            key={c.value}
            src={c.image}
            alt=""
            loading={i === 0 ? 'eager' : 'lazy'}
            className="hero-drift absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
            style={{ opacity: i === idx % photos.length ? 1 : 0 }}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/45 to-black/75" />
      </div>


      <div className="relative mx-auto grid min-h-[600px] max-w-7xl grid-cols-1 content-end items-center gap-8 px-4 pb-14 pt-28 sm:px-6 md:min-h-0 md:content-center md:grid-cols-2 md:gap-12 md:px-12 md:pb-20 md:pt-36">
        <div className="relative z-10 text-white">
          {current ? (
            <h1 className="font-serif font-black leading-[1.04] tracking-tight" style={titleStyle}>
              {t(`hero.period_${period}`)}{' '}
              <button
                type="button"
                onClick={() => onPickCuisine(current.value)}
                aria-label={t('hero.see_cuisine', { cuisine: current.label })}
                className={`inline-block italic text-[#ffd28a] underline decoration-[#ffd28a]/40 decoration-2 underline-offset-[0.18em] transition-[opacity,transform] duration-500 hover:decoration-[#ffd28a] ${out ? 'translate-y-3 opacity-0' : 'translate-y-0 opacity-100'}`}
              >
                {word}
              </button>
            </h1>
          ) : (
            <h1 className="font-serif font-black leading-[1.04] tracking-tight" style={titleStyle}>
              {t('hero.headline1')} <em className="italic text-[#ffd28a]">{t('hero.headline_shimmer')}</em> {t('hero.headline2')}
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

        {/* Wider screens: the dish photo as a rounded card beside the text (the round shape stays the logo's). Photos crossfade with the word. */}
        <div className="relative mx-auto hidden aspect-[4/5] w-full max-w-[420px] md:block">
          <div className="absolute inset-0 overflow-hidden rounded-3xl bg-[#f1eee8] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55)]">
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

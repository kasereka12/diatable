import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight, Bike, ChevronDown, CreditCard, Search, ShieldCheck } from 'lucide-react'
import Flag, { flagForCuisine } from './ui/Flag'
import { useListings } from './home/useListings'
import { useFeatured } from './home/HomeTables'
import type { FeaturedTable } from './home/FeaturedTables'
import heroBg from '../assets/top-view-shakh-plov-delicious.jpg'
import { plainCuisineLabel } from '../lib/cuisineLabel'
import { restaurantPrefetchProps } from '../lib/prefetch'

const WORD_MS = 3000
/**
 * Looping video behind the hero on phones: a free Pexels clip (rice cooking
 * in an iron pot) stored in Supabase until DiaTable's own video; VITE_HERO_VIDEO_URL
 * replaces it. Visitors saving data or reducing motion get the drifting photos.
 */
const HERO_VIDEO: string | undefined = import.meta.env.VITE_HERO_VIDEO_URL
  || 'https://bdkvaytsxqjfowqsvvbn.supabase.co/storage/v1/object/public/menuimages/3209243-hd_1280_720_25fps.mp4'
const MAX_CUISINES = 6
/** How long each carousel slide stays: the video a bit longer than a photo. */
const VIDEO_MS = 9000
const TABLE_MS = 5500

type Slide = { key: string; kind: 'video' } | { key: string; kind: 'table'; table: FeaturedTable }

/** Fisher–Yates: a fresh random order on every visit. */
function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** md breakpoint: one media layer is mounted at a time (no second video download). */
function useIsDesktop() {
  const query = '(min-width: 768px)'
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setDesktop(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return desktop
}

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
export default function Hero({ onPickCuisine, onFind }: { onPickCuisine: (cuisine: string) => void; onFind: (query: string) => void }) {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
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
  const isDesktop = useIsDesktop()

  // Carousel: the video and the tables the admin put forward ("À la une"),
  // in a random order drawn once per visit (and again if the list changes).
  const featured = useFeatured()
  const featuredKey = (featured.data ?? []).filter(r => r.image_url).map(r => r.id).join(',')
  const slides = useMemo<Slide[]>(() => {
    const tables: Slide[] = (featured.data ?? []).filter(r => r.image_url).map(r => ({ key: r.id, kind: 'table', table: r }))
    return shuffle(withVideo ? [{ key: 'video', kind: 'video' } as Slide, ...tables] : tables)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featuredKey, withVideo])
  const [slideIdx, setSlideIdx] = useState(0)
  const slide = slides.length ? slides[slideIdx % slides.length] : null

  useEffect(() => {
    if (slides.length < 2 || reducedMotion()) return
    const ms = slides[slideIdx % slides.length].kind === 'video' ? VIDEO_MS : TABLE_MS
    const id = setTimeout(() => setSlideIdx(i => (i + 1) % slides.length), ms)
    return () => clearTimeout(id)
  }, [slideIdx, slides])

  // The video only plays while it is on screen.
  const videoRef = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (slide?.kind === 'video') v.play().catch(() => {})
    else v.pause()
  }, [slide, isDesktop])

  const media = (rounded: boolean) => slides.length === 0 ? null : (
    <>
      {slides.map((sl, i) => {
        const on = i === slideIdx % slides.length
        const cls = `absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${on ? 'opacity-100' : 'opacity-0'}`
        return sl.kind === 'video'
          ? <video key={sl.key} ref={videoRef} className={cls} src={HERO_VIDEO} poster={photos[0].image} muted loop playsInline preload="metadata" autoPlay={on} />
          : <img key={sl.key} src={sl.table.image_url!} alt="" loading={i === 0 ? 'eager' : 'lazy'} className={`${cls} ${rounded ? '' : 'hero-drift'}`} />
      })}
    </>
  )

  const dots = slides.length > 1 && (
    <div className="flex gap-1.5">
      {slides.map((sl, i) => (
        <button
          key={sl.key}
          type="button"
          onClick={() => setSlideIdx(i)}
          aria-label={t('hero.slide', { n: i + 1 })}
          className={`h-1.5 rounded-full transition-all ${i === slideIdx % slides.length ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'}`}
        />
      ))}
    </div>
  )

  const tableLink = slide?.kind === 'table' && (
    <Link
      to={`/restaurants/${slide.table.id}`}
      {...restaurantPrefetchProps(slide.table.id)}
      className="inline-flex max-w-full items-center gap-2 rounded-full bg-black/45 py-1.5 pl-3 pr-3.5 text-sm text-white backdrop-blur-sm transition-colors hover:bg-black/60"
    >
      {flagForCuisine(slide.table.cuisine) && <Flag code={flagForCuisine(slide.table.cuisine)!} size={20} />}
      <span className="truncate font-semibold">{slide.table.name}</span>
      <ArrowRight size={14} className="shrink-0" />
    </Link>
  )
  const titleStyle = { fontSize: 'clamp(2.2rem, 5vw, 4rem)', textShadow: '0 4px 24px rgba(0,0,0,0.25)' }

  return (
    <section
      id="home"
      className="relative w-full overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #6b2a12 0%, #8a3a17 55%, #a8481c 100%)' }}
    >
      {/* Phones: full-bleed moving background (video, or the dish photos drifting) under a dark veil. */}
      <div className="absolute inset-0 md:hidden" aria-hidden="true">
        {slides.length > 0 ? (!isDesktop && media(false)) : photos.map((c, i) => (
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


      <div className="relative mx-auto grid min-h-[520px] max-w-7xl grid-cols-1 content-end items-center gap-8 px-4 pb-14 pt-28 sm:px-6 md:min-h-0 md:content-center md:grid-cols-2 md:gap-12 md:px-12 md:pb-14 md:pt-36">
        <div className="relative z-10 text-white">
          {!isDesktop && (tableLink || dots) && (
            <div className="mb-5 flex flex-col items-start gap-3">
              {tableLink}
              {dots}
            </div>
          )}
          <p className="mb-5 hidden items-center gap-2 rounded-full border border-[#ffd28a]/35 md:inline-flex bg-black/20 px-3.5 py-1.5 text-[13px] font-bold text-[#ffd28a]">
            <ShieldCheck size={15} aria-hidden="true" /> {t('hero.verified_chip')}
          </p>
          {current ? (
            <h1 className="sr-only font-serif font-black leading-[1.04] tracking-tight md:not-sr-only" style={titleStyle}>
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
            <h1 className="sr-only font-serif font-black leading-[1.04] tracking-tight md:not-sr-only" style={titleStyle}>
              {t('hero.headline1')} <em className="italic text-[#ffd28a]">{t('hero.headline_shimmer')}</em> {t('hero.headline2')}
            </h1>
          )}
          <p className="mt-5 hidden max-w-xl text-base leading-relaxed text-white/90 md:block md:text-lg">
            {current ? t('hero.tonight_sub') : t('hero.subtext')}
          </p>
          {/* Search: the words filter the tables below (name, dish, cuisine), then the page scrolls to them. */}
          <form
            role="search"
            onSubmit={e => { e.preventDefault(); onFind(query.trim()) }}
            className="flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 md:mt-7 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)]"
          >
            <label className="flex min-w-0 flex-1 items-center gap-2 pl-3 text-[#121212] sm:gap-2.5 sm:pl-4">
              <Search size={18} className="flex-none text-[#71717a]" aria-hidden="true" />
              <span className="sr-only">{t('hero.search_label')}</span>
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('hero.search_short')}
                className="w-full min-w-0 bg-transparent py-2.5 text-[15px] font-medium text-[#121212] placeholder:text-[#71717a] outline-none"
              />
            </label>
            <button
              type="submit"
              className="inline-flex flex-none items-center gap-2 rounded-full bg-[#1f1f1f] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-black sm:px-5 sm:text-[15px]"
            >
              {t('hero.find_food')} <ChevronDown size={17} strokeWidth={2.5} aria-hidden="true" className="hidden sm:block" />
            </button>
          </form>

          {/* The cuisines that really have tables online, with their flag: one click filters the tables. */}
          {cuisines.length > 1 && (
            <div className="mt-5 hidden flex-wrap items-center gap-2 md:flex">
              <span className="mr-1 text-[13px] text-white/75">{t('hero.by_country')}</span>
              {cuisines.map(c => {
                const code = flagForCuisine(c.value)
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => onPickCuisine(c.value)}
                    className={`inline-flex items-center gap-1.5 rounded-full border py-1.5 text-[13px] font-bold transition-colors ${code ? 'pl-1.5 pr-3' : 'px-3'} ${current?.value === c.value ? 'border-white bg-white text-[#121212]' : 'border-white/20 bg-white/10 text-white hover:bg-white/20'}`}
                  >
                    {code && <Flag code={code} size={20} />}
                    {c.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Wider screens: the dish photo as a rounded card beside the text (the round shape stays the logo's). Photos crossfade with the word. */}
        <div className="relative mx-auto hidden aspect-[4/5] w-full max-w-[420px] md:block">
          {/* The story of the table on screen, as its vendor wrote it (nothing when there is none). */}
          {slide?.kind === 'table' && slide.table.description && (
            <Link
              to={`/restaurants/${slide.table.id}`}
              key={slide.table.id}
              className="feat-in absolute -left-10 top-14 z-10 hidden w-[250px] rounded-2xl bg-white p-4 text-[#121212] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45)] lg:block"
            >
              <span className="block text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#c5611a]">{t('hero.story_label')}</span>
              <span className="mt-1.5 line-clamp-3 font-serif text-[15px] font-extrabold italic leading-snug">« {slide.table.description} »</span>
              <span className="mt-2 block truncate text-xs text-[#5b5b60]">{slide.table.name}</span>
            </Link>
          )}
          <div className="absolute inset-0 overflow-hidden rounded-3xl bg-[#f1eee8] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55)]">
            {slides.length > 0 ? (
              <>
                {isDesktop && media(true)}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/55 to-transparent" />
                <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">{tableLink}</div>
                  {dots}
                </div>
              </>
            ) : cuisines.length === 0 ? (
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

      {/* What DiaTable guarantees, in three lines. */}
      <ul className="relative mx-auto hidden max-w-7xl grid-cols-1 gap-3 md:grid px-4 pb-10 sm:px-6 md:grid-cols-3 md:gap-0 md:px-12">
        {([
          [ShieldCheck, 'verified'],
          [CreditCard, 'pay'],
          [Bike, 'track'],
        ] as const).map(([Icon, key], i) => (
          <li key={key} className={`flex items-center gap-3 border-t border-white/15 pt-3 text-white md:items-start md:pt-5 ${i ? 'md:border-l md:pl-7' : ''}`}>
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[10px] bg-white/10 md:h-10 md:w-10">
              <Icon size={18} className="text-[#ffd28a]" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[15px] font-bold">{t(`hero.trust_${key}`)}</span>
              <span className="hidden text-[13px] text-white/70 md:block">{t(`hero.trust_${key}_sub`)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

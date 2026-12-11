import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MapPin, Navigation } from 'lucide-react'
import { SERVICE_AREAS } from '@diatable/core'
import { loadGoogleMaps } from '../lib/googleMaps'

/* eslint-disable @typescript-eslint/no-explicit-any */

interface PlaceResult { address: string; lat: number; lng: number; quartier: string }
interface Props {
  value: string
  onChange: (val: string) => void
  onPlaceSelect?: (place: PlaceResult) => void
}

interface Suggestion { id: string; main: string; secondary: string; prediction: any }

const DEBOUNCE_MS = 250
const MIN_CHARS = 3
/** Suggestions favour the served city (Morocco only). */
const BIAS = { center: SERVICE_AREAS[0].center, radius: 30_000 }

/** Neighbourhood from Places (New) address components. */
function quartierOf(components: any[] | undefined): string {
  if (!components) return ''
  for (const type of ['sublocality_level_1', 'sublocality', 'neighborhood', 'administrative_area_level_3']) {
    const c = components.find((x: any) => x.types?.includes(type))
    if (c) return c.longText ?? c.long_name ?? ''
  }
  return ''
}

/**
 * Address field with Google suggestions (Places API (New), Morocco only,
 * Casablanca first). Picking a suggestion gives the exact position and the
 * neighbourhood, used for the delivery fee. Without a Google key, or if
 * Google does not answer, it stays a plain text field.
 */
export default function AddressAutocomplete({ value, onChange, onPlaceSelect }: Props) {
  const { t, i18n } = useTranslation()
  const listId = useId()
  const [text, setText] = useState(value)
  const [items, setItems] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [searching, setSearching] = useState(false)
  const [noResult, setNoResult] = useState(false)
  const places = useRef<any | null>(null)
  const session = useRef<any | null>(null)
  const query = useRef(0)
  const skipNext = useRef(false)

  // The parent may set the address (e.g. "use my location").
  useEffect(() => {
    setText(prev => { if (prev !== value) skipNext.current = true; return value })
  }, [value])

  // Load Google only when the field is used.
  async function ensurePlaces() {
    if (places.current) return places.current
    const g = await loadGoogleMaps(i18n.language.startsWith('en') ? 'en' : 'fr')
    if (!g) return null
    places.current = await g.maps.importLibrary('places')
    return places.current
  }

  useEffect(() => {
    if (skipNext.current) { skipNext.current = false; return }
    const input = text.trim()
    if (input.length < MIN_CHARS) { setItems([]); setNoResult(false); return }
    const id = ++query.current
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const lib = await ensurePlaces()
        if (!lib || id !== query.current) return
        if (!session.current) session.current = new lib.AutocompleteSessionToken()
        const { suggestions } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          includedRegionCodes: ['ma'],
          locationBias: BIAS,
          language: i18n.language.startsWith('en') ? 'en' : 'fr',
          sessionToken: session.current,
        })
        if (id !== query.current) return
        const next: Suggestion[] = (suggestions ?? [])
          .map((s: any) => s.placePrediction)
          .filter(Boolean)
          .slice(0, 6)
          .map((p: any) => ({
            id: p.placeId,
            main: p.mainText?.toString() ?? p.text?.toString() ?? '',
            secondary: p.secondaryText?.toString() ?? '',
            prediction: p,
          }))
        setItems(next)
        setNoResult(next.length === 0)
        setActive(-1)
        setOpen(true)
      } catch (e) {
        // Key missing/restricted, quota… the field keeps working as plain text.
        if (import.meta.env.DEV) console.warn('address suggestions', e)
        setItems([])
      } finally {
        if (id === query.current) setSearching(false)
      }
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(s: Suggestion) {
    setOpen(false)
    setItems([])
    const label = [s.main, s.secondary].filter(Boolean).join(', ')
    skipNext.current = true
    setText(label)
    onChange(label)
    try {
      const place = s.prediction.toPlace()
      await place.fetchFields({ fields: ['formattedAddress', 'location', 'addressComponents'] })
      const address = place.formattedAddress || label
      if (address !== label) {
        skipNext.current = true
        setText(address)
        onChange(address)
      }
      if (place.location) {
        onPlaceSelect?.({ address, lat: place.location.lat(), lng: place.location.lng(), quartier: quartierOf(place.addressComponents) })
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('place details', e)
    } finally {
      // A session ends with the details request (billed as one).
      session.current = null
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => (i + 1) % items.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => (i <= 0 ? items.length - 1 : i - 1)) }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); void pick(items[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  const showList = open && (items.length > 0 || noResult)

  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gold pointer-events-none">
        <Navigation size={16} />
      </span>
      <input
        type="text"
        value={text}
        onChange={e => { setText(e.target.value); onChange(e.target.value) }}
        onFocus={() => { if (items.length) setOpen(true) }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder={t('address_search.placeholder')}
        required
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="w-full border border-gray-200 rounded-xl pl-10 pr-10 py-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-gold/50"
      />
      {searching && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-black/10 border-t-[#a8481c] animate-spin" aria-label={t('address_search.searching')} />
      )}

      {showList && (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e8dfd2] bg-[#fffdf9] shadow-[0_12px_30px_-12px_rgba(31,26,23,0.35)]">
          {items.length > 0 ? (
            <ul id={listId} role="listbox" aria-label={t('address_search.label')} className="max-h-72 overflow-y-auto py-1">
              {items.map((s, i) => (
                <li
                  key={s.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={e => { e.preventDefault(); void pick(s) }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-start gap-2.5 px-3.5 py-2.5 ${i === active ? 'bg-[#f7f2ea]' : ''}`}
                >
                  <MapPin size={15} className="mt-0.5 shrink-0 text-[#a8481c]" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#1f1a17]">{s.main}</span>
                    {s.secondary && <span className="block truncate text-xs text-[#6b5d54]">{s.secondary}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3.5 py-3 text-sm text-[#6b5d54]">{t('address_search.none')}</p>
          )}
          <p className="border-t border-[#e8dfd2] px-3.5 py-1.5 text-right text-[0.65rem] text-[#6b5d54]">{t('address_search.by_google')}</p>
        </div>
      )}
    </div>
  )
}

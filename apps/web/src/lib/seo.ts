/**
 * Page metadata for search engines and link previews: title, description,
 * canonical URL, robots, Open Graph / Twitter tags and JSON-LD.
 *
 * The site is a single-page app: index.html carries the default tags and
 * every route updates them here. Crawlers that do not run JavaScript
 * (WhatsApp, Facebook…) get restaurant pages pre-filled by api/og.ts.
 */

/** Production address; diatable.com redirects to it. */
export const SITE_ORIGIN = 'https://www.diatable.com'
export const DEFAULT_IMAGE = `${SITE_ORIGIN}/og-image.png`

const PRODUCTION_HOSTS = new Set(['www.diatable.com', 'diatable.com'])

export interface SeoData {
  title: string
  description: string
  /** Path of the page (no query), for the canonical URL. */
  path: string
  image?: string | null
  /** Private or duplicate page: kept out of search results. */
  noindex?: boolean
  type?: 'website' | 'restaurant.restaurant'
  jsonLd?: Record<string, unknown> | null
}

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function setCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

function setJsonLd(data: Record<string, unknown> | null | undefined): void {
  const id = 'page-jsonld'
  document.getElementById(id)?.remove()
  if (!data) return
  const el = document.createElement('script')
  el.type = 'application/ld+json'
  el.id = id
  // "<" escaped so text typed by vendors cannot close the script tag.
  el.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
  document.head.appendChild(el)
}

/** Cuts a text to about `max` characters on a word boundary. */
export function clip(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}…`
}

export function applySeo(data: SeoData): void {
  if (typeof document === 'undefined') return
  const url = `${SITE_ORIGIN}${data.path === '/' ? '/' : data.path.replace(/\/+$/, '')}`
  const image = data.image || DEFAULT_IMAGE
  const description = clip(data.description)
  // Vercel previews and localhost are never indexed.
  const indexable = !data.noindex && PRODUCTION_HOSTS.has(window.location.hostname)

  document.title = data.title
  setMeta('name', 'description', description)
  setMeta('name', 'robots', indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow')
  setCanonical(url)

  setMeta('property', 'og:site_name', 'DiaTable')
  setMeta('property', 'og:type', data.type ?? 'website')
  setMeta('property', 'og:title', data.title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:url', url)
  setMeta('property', 'og:image', image)
  setMeta('property', 'og:locale', document.documentElement.lang === 'en' ? 'en_GB' : 'fr_FR')
  setMeta('name', 'twitter:card', 'summary_large_image')
  setMeta('name', 'twitter:title', data.title)
  setMeta('name', 'twitter:description', description)
  setMeta('name', 'twitter:image', image)

  setJsonLd(data.jsonLd)
}

/** Fields of restaurant_listings used for metadata (web and api/og.ts). */
export interface SeoRestaurant {
  id: string
  name: string
  type?: string | null
  cuisine_label?: string | null
  location?: string | null
  address?: string | null
  description?: string | null
  image_url?: string | null
  rating?: number | string | null
  reviews?: number | null
  phone?: string | null
  latitude?: number | string | null
  longitude?: number | string | null
}

/**
 * schema.org Restaurant. A home cook's address and position stay private
 * (only the city is published), as on the page itself.
 */
export function restaurantJsonLd(r: SeoRestaurant, cuisine: string, url: string): Record<string, unknown> {
  const homeCook = r.type === 'homecook'
  const city = r.location || 'Casablanca'
  const rating = r.rating != null ? Number(r.rating) : null
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': url,
    name: r.name,
    url,
    servesCuisine: cuisine || undefined,
    description: r.description ? clip(r.description, 300) : undefined,
    image: r.image_url || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: homeCook ? undefined : r.address || undefined,
      addressLocality: city,
      addressCountry: 'MA',
    },
  }
  if (!homeCook && r.latitude != null && r.longitude != null) {
    data.geo = { '@type': 'GeoCoordinates', latitude: Number(r.latitude), longitude: Number(r.longitude) }
  }
  if (!homeCook && r.phone) data.telephone = r.phone
  if (rating != null && Number.isFinite(rating) && (r.reviews ?? 0) > 0) {
    data.aggregateRating = { '@type': 'AggregateRating', ratingValue: Math.round(rating * 10) / 10, reviewCount: r.reviews, bestRating: 5, worstRating: 1 }
  }
  return data
}

import { rest, SITE_ORIGIN } from './_supabase.js'
import { clip, restaurantJsonLd, type SeoRestaurant } from '../apps/web/src/lib/seo.js'

/**
 * Restaurant pages for link-preview bots and crawlers (WhatsApp, Facebook,
 * Google…), which read the HTML before any JavaScript runs. vercel.json
 * rewrites /restaurants/:id here when the user agent is a bot. The response is
 * the normal index.html with the restaurant's title, description, image and
 * schema.org data filled in, so the app still starts for anyone who gets it.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Same rule as the site's cuisineLabel.ts: flags and pictographs removed.
const EMOJI = /(?:\p{Regional_Indicator}|(?![©®™])\p{Extended_Pictographic}|️|‍)/gu

interface Row extends SeoRestaurant { is_verified: boolean | null }

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function setTag(html: string, pattern: RegExp, tag: string): string {
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace('</head>', `    ${tag}\n  </head>`)
}

const meta = (attr: 'name' | 'property', key: string, value: string) =>
  `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`
const metaRe = (attr: 'name' | 'property', key: string) =>
  new RegExp(`<meta ${attr}="${key.replace(/:/g, '\\:')}" content="[^"]*" ?/?>`)

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const id = url.searchParams.get('id') ?? ''

  const templateRes = await fetch(new URL('/index.html', url.origin))
  let html = await templateRes.text()
  const send = (status: number, cache: string) =>
    new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cache } })

  if (!UUID_RE.test(id)) return send(404, 'public, s-maxage=300')

  let row: Row | undefined
  try {
    const rows = await rest<Row[]>(
      `restaurant_listings?select=id,name,type,cuisine_label,location,address,description,image_url,rating,reviews,phone,latitude,longitude,is_verified&id=eq.${id}&limit=1`,
    )
    row = rows[0]
  } catch {
    return send(200, 'no-store')
  }
  if (!row) {
    html = setTag(html, metaRe('name', 'robots'), meta('name', 'robots', 'noindex, nofollow'))
    return send(404, 'public, s-maxage=300')
  }

  const city = row.location || 'Casablanca'
  const label = (row.cuisine_label ?? '').replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim()
  const title = `${label ? `${row.name}, cuisine ${label.toLocaleLowerCase('fr')} à ${city}` : `${row.name} à ${city}`} | DiaTable`
  const description = clip(row.description || `Découvrez le menu de ${row.name} sur DiaTable et commandez en ligne à ${city}.`)
  const pageUrl = `${SITE_ORIGIN}/restaurants/${row.id}`
  const image = row.image_url || `${SITE_ORIGIN}/og-image.png`

  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  html = setTag(html, metaRe('name', 'description'), meta('name', 'description', description))
  html = setTag(html, metaRe('name', 'robots'), meta('name', 'robots', row.is_verified ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'))
  html = setTag(html, metaRe('property', 'og:type'), meta('property', 'og:type', 'restaurant.restaurant'))
  html = setTag(html, metaRe('property', 'og:title'), meta('property', 'og:title', title))
  html = setTag(html, metaRe('property', 'og:description'), meta('property', 'og:description', description))
  html = setTag(html, metaRe('property', 'og:url'), meta('property', 'og:url', pageUrl))
  html = setTag(html, metaRe('property', 'og:image'), meta('property', 'og:image', image))
  if (row.image_url) {
    // The default image's size does not apply to the restaurant's photo.
    html = html.replace(metaRe('property', 'og:image:width'), '').replace(metaRe('property', 'og:image:height'), '')
  }
  html = html.replace('</head>', `    <link rel="canonical" href="${pageUrl}" />\n  </head>`)
  const jsonLd = JSON.stringify(restaurantJsonLd(row, label, pageUrl)).replace(/</g, '\\u003c')
  html = html.replace('</head>', `    <script type="application/ld+json" id="page-jsonld">${jsonLd}</script>\n  </head>`)

  return send(200, 'public, s-maxage=3600, stale-while-revalidate=86400')
}

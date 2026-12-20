import { rest, SITE_ORIGIN } from './_supabase.js'

/** Public pages, most important first. */
const PAGES: { path: string; priority: string; changefreq: string }[] = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/restaurants', priority: '0.9', changefreq: 'daily' },
  { path: '/home-chef', priority: '0.8', changefreq: 'daily' },
  { path: '/cuisines', priority: '0.7', changefreq: 'weekly' },
  { path: '/devenir-vendeur', priority: '0.7', changefreq: 'monthly' },
  { path: '/devenir-livreur', priority: '0.5', changefreq: 'monthly' },
  { path: '/comment-ca-marche', priority: '0.5', changefreq: 'monthly' },
  { path: '/a-propos', priority: '0.4', changefreq: 'monthly' },
  { path: '/aide', priority: '0.4', changefreq: 'monthly' },
  { path: '/contact', priority: '0.4', changefreq: 'yearly' },
  { path: '/presse', priority: '0.3', changefreq: 'monthly' },
  { path: '/carrieres', priority: '0.3', changefreq: 'monthly' },
  { path: '/confidentialite', priority: '0.2', changefreq: 'yearly' },
  { path: '/cgu', priority: '0.2', changefreq: 'yearly' },
  { path: '/cgv', priority: '0.2', changefreq: 'yearly' },
  { path: '/mentions-legales', priority: '0.1', changefreq: 'yearly' },
]

interface ListingRow { id: string; created_at: string | null }

const entry = (loc: string, priority: string, changefreq: string, lastmod?: string | null) =>
  `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`

/**
 * /sitemap.xml (rewrite in vercel.json): the public pages plus every
 * verified, active restaurant. Cached one hour at the edge.
 */
export async function GET(): Promise<Response> {
  let restaurants: ListingRow[] = []
  try {
    restaurants = await rest<ListingRow[]>('restaurant_listings?select=id,created_at&is_verified=eq.true&order=created_at.desc&limit=5000')
  } catch {
    // The static pages are still listed; the next request tries again.
  }
  const urls = [
    ...PAGES.map(p => entry(`${SITE_ORIGIN}${p.path}`, p.priority, p.changefreq)),
    ...restaurants.map(r => entry(`${SITE_ORIGIN}/restaurants/${r.id}`, '0.8', 'weekly', r.created_at)),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': restaurants.length ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=300',
    },
  })
}

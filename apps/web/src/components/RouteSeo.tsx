import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { applySeo } from '../lib/seo'

/** Public pages: translation prefix under `seo.` (title + desc). */
const PUBLIC_PAGES: Record<string, string> = {
  '/': 'home',
  '/restaurants': 'restaurants',
  '/cuisines': 'cuisines',
  '/home-chef': 'homechef',
  '/a-propos': 'about',
  '/contact': 'contact',
  '/comment-ca-marche': 'how',
  '/presse': 'press',
  '/carrieres': 'careers',
  '/aide': 'help',
  '/confidentialite': 'privacy',
  '/cgu': 'cgu',
  '/cgv': 'cgv',
  '/mentions-legales': 'mentions',
  '/devenir-vendeur': 'vendor',
  '/devenir-livreur': 'driver',
}

/** Restaurant pages set their own metadata once loaded (RestaurantDetail). */
const RESTAURANT_PAGE = /^\/restaurants\/[^/]+\/?$/

/**
 * Mounted once inside the router: sets the title, description, canonical and
 * robots tags of every page. Sign-in, account, checkout, dashboards and
 * unknown pages are marked noindex.
 */
export function RouteSeo() {
  const { pathname } = useLocation()
  const { t, i18n } = useTranslation()

  useEffect(() => {
    if (RESTAURANT_PAGE.test(pathname)) return
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/'
    const key = PUBLIC_PAGES[path]
    if (key) {
      const title = t(`seo.${key}_title`)
      applySeo({
        title: key === 'home' ? title : `${title} | ${t('seo.site')}`,
        description: t(`seo.${key}_desc`),
        path,
      })
    } else {
      applySeo({ title: t('seo.default_title'), description: t('seo.default_desc'), path, noindex: true })
    }
  }, [pathname, t, i18n.language])

  return null
}

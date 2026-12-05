import { router, type Href } from 'expo-router'

/**
 * Back when there is a screen to go back to, otherwise the fallback (Home by
 * default). A screen opened straight from a notification, a link or a
 * redirect has no history: a bare router.back() does nothing there (and
 * warns "GO_BACK was not handled" in development).
 */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back()
  else router.replace(fallback)
}

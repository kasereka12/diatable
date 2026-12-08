import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Every new page opens at the top (link clicks, footer links, redirects).
 * A link with a #hash scrolls to that anchor instead; the browser's
 * back/forward (POP) is left alone so it keeps its own position.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const type = useNavigationType()

  useEffect(() => {
    if (type === 'POP') return
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (el) { el.scrollIntoView(); return }
    }
    // 'instant' overrides the smooth scroll set on <html>, so the jump is not animated.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, hash, type])

  return null
}

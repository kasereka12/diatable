import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface PageHeroProps {
  /** Kept for API compatibility; the banner no longer draws an icon badge. */
  icon?: LucideIcon
  /** Kept for callers; no longer shown. */
  eyebrow?: string
  title: ReactNode
  subtitle?: ReactNode
  /** 'tall' for pages with no separate pt-24 body wrapper (header sits right under the fixed navbar) */
  variant?: 'compact' | 'tall'
  /** Extra content below the subtitle — a search field, filter pills, etc. */
  children?: ReactNode
}

// Shared page header, "editorial" direction: warm paper, a very large
// Playfair title whose <em> word turns terracotta (callers' inline colours
// are overridden), a calm lead paragraph. No wood, no dark band.
export default function PageHero({ title, subtitle, variant = 'compact', children }: PageHeroProps) {
  return (
    <header className="ed-hero relative" style={{ backgroundColor: '#f7f2ea' }}>
      <div className={`relative max-w-7xl mx-auto px-6 md:px-12 ${variant === 'tall' ? 'pt-40 md:pt-48' : 'pt-16 md:pt-24'} pb-14 md:pb-20`}>
        <h1
          className="font-serif font-black leading-[1] tracking-[-0.02em] max-w-4xl text-balance [&_em]:!text-[#a8481c] [&_em]:italic [&_em]:font-extrabold"
          style={{ fontSize: 'clamp(2.9rem, 6.5vw, 5.4rem)', color: '#1f1a17' }}
          data-reveal
        >
          {title}
        </h1>
        {subtitle && (
          <p
            className="mt-6 max-w-2xl text-lg md:text-xl leading-[1.6] [&_em]:!text-[#a8481c]"
            style={{ color: '#4a3f38' }}
            data-reveal data-delay="0.1s"
          >
            {subtitle}
          </p>
        )}
        {children && <div className="mt-8 max-w-2xl" data-reveal data-delay="0.15s">{children}</div>}
      </div>
    </header>
  )
}

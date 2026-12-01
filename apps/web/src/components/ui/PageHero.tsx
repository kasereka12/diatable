import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import woodTexture from '../../assets/WoodGrain08-byGhostlyPixels.png'

interface PageHeroProps {
  /** Kept for API compatibility; the banner no longer draws an icon badge. */
  icon?: LucideIcon
  /** Short wayfinding label, shown as a rule + label under the title. */
  eyebrow: string
  title: ReactNode
  subtitle?: ReactNode
  /** 'tall' for pages with no separate pt-24 body wrapper (header sits right under the fixed navbar) */
  variant?: 'compact' | 'tall'
  /** Extra content below the subtitle — a search field, filter pills, etc. */
  children?: ReactNode
}

const wood = {
  backgroundImage: `url(${woodTexture})`,
  backgroundSize: '600px auto',
  backgroundRepeat: 'repeat',
  mixBlendMode: 'multiply' as const,
}

// Shared page banner, built from the home hero's own devices: a dark wood
// field whose bottom edge curves away over a band of terracotta wood, and
// display type at the home hero's scale.
export default function PageHero({ eyebrow, title, subtitle, variant = 'compact', children }: PageHeroProps) {
  return (
    <header className="relative" style={{ backgroundColor: '#c5611a' }}>
      {/* Terracotta wood band that shows under the curved edge */}
      <div className="absolute inset-0 pointer-events-none" style={{ ...wood, opacity: 0.55 }} />

      <div
        className={`relative overflow-hidden ${variant === 'tall' ? 'pt-36 md:pt-44' : 'pt-14 md:pt-20'} pb-20 md:pb-28`}
        style={{
          backgroundColor: '#2a170d',
          borderBottomLeftRadius: '50% clamp(36px, 7vw, 96px)',
          borderBottomRightRadius: '50% clamp(36px, 7vw, 96px)',
        }}
      >
        <div className="absolute inset-0 pointer-events-none" style={{ ...wood, opacity: 0.6 }} />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/30 via-transparent to-black/20" />

        <div className="relative max-w-7xl mx-auto px-6 md:px-12">
          <h1
            className="font-serif font-black text-white leading-[1.02] tracking-[-0.02em] max-w-4xl text-balance"
            style={{ fontSize: 'clamp(2.75rem, 7vw, 5.5rem)', textShadow: '0 4px 24px rgba(0,0,0,0.35)' }}
            data-reveal
          >
            {title}
          </h1>

          <div className="flex items-center gap-3 mt-6" data-reveal data-delay="0.05s">
            <span className="h-px w-12 md:w-16" style={{ backgroundColor: '#d9722a' }} aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: '#f2ebe0' }}>
              {eyebrow}
            </span>
          </div>

          {subtitle && (
            <p
              className="mt-6 max-w-2xl text-base md:text-lg leading-[1.7]"
              style={{ color: 'rgba(248,248,248,0.88)' }}
              data-reveal data-delay="0.1s"
            >
              {subtitle}
            </p>
          )}
          {children && <div className="mt-8 max-w-2xl" data-reveal data-delay="0.15s">{children}</div>}
        </div>
      </div>

      {/* Height of the visible terracotta band below the curve */}
      <div className="h-8 md:h-10" aria-hidden="true" />
    </header>
  )
}

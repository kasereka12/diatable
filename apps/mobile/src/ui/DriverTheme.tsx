import type { ReactNode } from 'react'
import { driverColors, SchemeOverride } from '@/theme'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'

/**
 * The driver space is always dark with green actions (validated 2026-12-16).
 * Screens shared with the restaurant (activation, deposit, hand-over) wrap
 * themselves in this with `on` set only when a driver is using them.
 */
export function DriverTheme({ on = true, children }: { on?: boolean; children: ReactNode }) {
  if (!on) return <>{children}</>
  return (
    <SchemeOverride scheme="dark" colors={driverColors}>
      <ScreenStatusBar style="light" />
      {children}
    </SchemeOverride>
  )
}

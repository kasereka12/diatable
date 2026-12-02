import { icons, type ColorRole, useColors } from '@/theme'
import type { LucideIcon } from './icons'

export interface IconProps {
  icon: LucideIcon
  size?: 'sm' | 'md' | 'lg' | number
  color?: ColorRole
  /** Fill colour role, for the rare filled glyph (the rating star). */
  fill?: ColorRole
}

/** A Lucide glyph with the theme's stroke width, sizes and colours. Decorative: label the control, not the icon. */
export function Icon({ icon: Glyph, size = 'md', color = 'ink', fill }: IconProps) {
  const colors = useColors()
  const px = typeof size === 'number' ? size : icons[size]
  return (
    <Glyph
      size={px}
      color={colors[color]}
      strokeWidth={icons.strokeWidth}
      fill={fill ? colors[fill] : 'none'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  )
}

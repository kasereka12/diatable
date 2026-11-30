import { Platform, type ViewStyle } from 'react-native'
import { radii } from '@diatable/core/tokens'
import { colors } from './colors'
import { fonts, typeScale } from './typography'

export { radii }
export { colors, type ColorRole } from './colors'
export { fontAssets, fonts, typeScale, MAX_FONT_SCALE, type TypeVariant } from './typography'

/** 4-pt spacing scale (§3.3). */
export const space = {
  0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 14: 56,
} as const

export const layout = {
  /** Horizontal screen margin. */
  gutter: 20,
  /** Gap between a photo and its text (the one off-grid value). */
  photoGap: 10,
  /** Minimum touch target. */
  touch: 44,
  /** Main actions, and every action in the driver UI. */
  touchLarge: 56,
} as const

/** The only shadow (§3.5): floating elements only, never cards. */
export const shadowFloat: ViewStyle = Platform.select({
  android: { elevation: 6 },
  default: {
    shadowColor: colors.night,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
})

/** Durations in ms (§3.8). Ease-out in, ease-in out, no bounce. */
export const motion = {
  fast: 120,
  base: 200,
  slow: 280,
  imageFade: 180,
  skeletonPulse: 1100,
  /** Skeletons only appear if loading lasts longer than this. */
  skeletonDelay: 300,
  pressScale: 0.98,
} as const

/** Lucide stroke and sizes (§3.7). */
export const icons = {
  strokeWidth: 1.75,
  sm: 16,
  md: 20,
  lg: 24,
} as const

export const theme = { colors, fonts, typeScale, space, layout, radii, shadowFloat, motion, icons } as const
export type Theme = typeof theme

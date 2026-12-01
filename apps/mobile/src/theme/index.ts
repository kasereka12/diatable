import { Platform, type ViewStyle } from 'react-native'
import { colors } from './colors'
import { fonts, typeScale } from './typography'

export { colors, type ColorRole } from './colors'
export { fontAssets, fonts, typeScale, MAX_FONT_SCALE, type TypeVariant } from './typography'

/** 4-pt spacing scale. */
export const space = {
  0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 14: 56,
} as const

/** Corner radii (Net): soft, consistent. */
export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 16,
  sheet: 22,
  pill: 999,
} as const

export const layout = {
  /** Horizontal screen margin. */
  gutter: 16,
  /** Minimum touch target. */
  touch: 44,
  /** Main actions, and every action in the driver UI. */
  touchLarge: 56,
} as const

/** Soft lift for pills and round buttons over photos (small elements only). */
export const shadowSoft: ViewStyle = Platform.select({
  android: { elevation: 3 },
  default: { shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
})

/** Floating elements: cart bar, sheets. */
export const shadowFloat: ViewStyle = Platform.select({
  android: { elevation: 8 },
  default: { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
})

/** Durations in ms. Ease-out in, ease-in out, no bounce. */
export const motion = {
  fast: 120,
  base: 200,
  slow: 260,
  imageFade: 180,
  skeletonPulse: 1100,
  /** Skeletons only appear if loading lasts longer than this. */
  skeletonDelay: 300,
  pressScale: 0.98,
} as const

/** Lucide stroke and sizes. */
export const icons = {
  strokeWidth: 2,
  sm: 16,
  md: 20,
  lg: 24,
} as const

export const theme = { colors, fonts, typeScale, space, layout, radii, shadowSoft, shadowFloat, motion, icons } as const
export type Theme = typeof theme

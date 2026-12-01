import { brandColors, tailwindColors } from '@diatable/core/tokens'

/**
 * Colour roles (docs/mobile-design-direction.md §3.1). Components use roles,
 * never raw hex values, so a dark theme can be added later without renaming.
 */
export const colors = {
  /** Screen background (the site's warm cream). */
  paper:          brandColors.paper,
  /** Fields, tab bar, sheets. */
  paperRaised:    tailwindColors.cream,
  /** Skeletons, recessed areas, image placeholders. */
  paperSunken:    tailwindColors.cream2,

  /** Main text: 13.1:1 on paper. */
  ink:            brandColors.ink,
  /** Secondary text: 7.3:1 on paper. */
  inkSoft:        brandColors.inkSoft,
  /**
   * Meta and captions: 5.0:1 on paper. Darker than the site's taupe
   * (#80716a, 3.7:1), which is too light for small text.
   */
  inkMuted:       '#6b5d55',
  /** Hairlines and borders only, never text. */
  rule:           brandColors.sand,

  /** Non-text accents: active icon, tab indicator, refresh spinner. */
  terracotta:     brandColors.terracotta,
  /** Filled buttons and terracotta text: 4.7:1 on paper. */
  terracottaDeep: brandColors.terracottaDeep,
  /** Rating star only, never text. */
  gold:           tailwindColors.gold,
  /** Photo scrims, the darkened wood band. */
  night:          tailwindColors.dark,

  /** Text on terracottaDeep. */
  onPrimary:      brandColors.offWhite,
  /** Text on wood / night. */
  onDark:         tailwindColors.cream,

  success:        brandColors.success,
  danger:         brandColors.danger,
} as const

export type ColorRole = keyof typeof colors

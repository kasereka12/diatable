/**
 * "Net" direction (see docs/mobile-design-direction.md): white or near-black
 * background, one grey surface, a single DiaTable accent for everything you
 * can act on. Two palettes with the same roles; components read the active
 * one with useColors() and never use raw hex values.
 */
export const lightColors = {
  /** Screen background. */
  background:     '#ffffff',
  /** Search field, chips, rating chip, image placeholders, segmented track. */
  surface:        '#f3f3f3',
  /** Pressed state of surface elements. */
  surfacePressed: '#e7e7e9',
  /** Raised elements on the background (pills over photos, round buttons, segmented thumb). */
  elevated:       '#ffffff',
  /** Hairlines and separators. */
  line:           '#ececee',

  /** Main text: 18.6:1. */
  ink:            '#121212',
  /** Secondary text: 8.9:1. */
  inkSecondary:   '#4a4a4a',
  /** Meta and captions: 6.4:1 on background, 5.9:1 on surface. */
  inkMuted:       '#5e5e5e',

  /** Main actions (buttons, selected chip, cart button): black, like Uber Eats. 19:1 with onAction. */
  action:         '#000000',
  actionPressed:  '#262626',
  onAction:       '#ffffff',

  /** DiaTable accent, for highlights only (promo, badge, unread dot). 4.8:1 with onAccent (AA). */
  accent:         '#c8481a',
  accentPressed:  '#b5431a',
  /** Soft accent tint behind an icon (unread notification, highlight). */
  accentSoft:     '#fdf0e9',
  /** Text and icons on the accent. */
  onAccent:       '#ffffff',
  /** Text on photos and scrims (always light). */
  onPhoto:        '#ffffff',

  /** Rating star only. */
  star:           '#e9a21a',
  success:        '#1a8f4c',
  danger:         '#d12a2a',
  /** Scrims over photos (closed restaurant). */
  scrim:          'rgba(0, 0, 0, 0.45)',
}

export type Palette = typeof lightColors
export type ColorRole = keyof Palette

export const darkColors: Palette = {
  background:     '#111113',
  surface:        '#1e1e21',
  surfacePressed: '#2a2a2e',
  elevated:       '#26262a',
  line:           '#2a2a2e',

  ink:            '#f4f4f5', // 17.2:1
  inkSecondary:   '#c9c9ce', // 11.4:1
  inkMuted:       '#9d9da4', // 7.0:1 on background, 6.2:1 on surface

  action:         '#ffffff',
  actionPressed:  '#e2e2e4',
  onAction:       '#000000',

  // Brighter accent for dark backgrounds; dark text on it (6.1:1), white would only reach 3.1:1.
  accent:         '#ea6d38',
  accentPressed:  '#d95f2c',
  accentSoft:     '#3a2116',
  onAccent:       '#111113',
  onPhoto:        '#ffffff',

  star:           '#f0b23a',
  success:        '#3cbf73',
  danger:         '#ff6b6b',
  scrim:          'rgba(0, 0, 0, 0.55)',
}

/**
 * Driver space (always dark, like the Uber Driver app; validated
 * 2026-12-16): the dark palette, a pure black ground and green actions.
 */
export const driverColors: Palette = {
  ...darkColors,
  background:     '#000000',
  surface:        '#161618',
  surfacePressed: '#232326',
  elevated:       '#1f1f22',
  line:           '#26262a',
  action:         '#3ddc84',
  actionPressed:  '#2fc373',
  onAction:       '#000000',
}

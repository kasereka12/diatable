/**
 * "Net" direction (chosen 2026-12-01, see docs/mobile-design-direction.md):
 * white, near-black ink, one grey surface, a single accent for everything
 * you can act on. The mobile app does not reuse the website's palette.
 * Components use roles, never raw hex values.
 */
export const colors = {
  /** Screen background. */
  background:     '#ffffff',
  /** Search field, chips, rating chip, image placeholders, segmented track. */
  surface:        '#f2f2f3',
  /** Pressed state of surface elements. */
  surfacePressed: '#e7e7e9',
  /** Hairlines and separators. */
  line:           '#ececee',

  /** Main text: 18.6:1 on white. */
  ink:            '#121212',
  /** Secondary text: 8.9:1 on white. */
  inkSecondary:   '#4a4a4a',
  /** Meta and captions: 5.3:1 on white, 4.8:1 on surface. */
  inkMuted:       '#6b6b6b',

  /** The one accent: buttons, active tab, links, cart bar. 4.8:1 with white (AA). */
  accent:         '#c8481a',
  accentPressed:  '#b5431a',
  /** Text and icons on the accent or on photos. */
  onAccent:       '#ffffff',

  /** Rating star only. */
  star:           '#e9a21a',
  success:        '#1a8f4c',
  danger:         '#d12a2a',
  /** Scrims over photos (closed restaurant, status bar area). */
  scrim:          'rgba(0, 0, 0, 0.45)',
} as const

export type ColorRole = keyof typeof colors

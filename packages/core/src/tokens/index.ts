// Design tokens shared by every DiaTable app: raw values only, no Tailwind,
// no React Native. The web's tailwind.config.js imports tailwindColors and
// fontStacks; the mobile theme is built from brandColors, fontFamilies and
// radii (see docs/mobile-design-direction.md).

/** Colours declared in the web's Tailwind theme (theme.extend.colors). */
export const tailwindColors = {
  dark:         '#12111a',
  dark2:        '#1c1b2a',
  dark3:        '#252438',
  gold:         '#f4a828',
  'gold-light': '#f9c76a',
  'gold-dark':  '#c8841a',
  cream:        '#f9f4ee',
  cream2:       '#f2ebe0',
  muted:        '#9b97b3',
  light:        '#d4cfea',
} as const

/**
 * Palette actually visible on the website. It is hard-coded in the web's
 * index.css and components, not in Tailwind. Recorded here as the brand
 * reference; the web does not import it.
 */
export const brandColors = {
  terracotta:      '#c5611a',
  terracottaLight: '#d9722a',
  terracottaDeep:  '#a04d12',
  paper:           '#eae5d9',
  ink:             '#1f1f1f',
  inkSoft:         '#504640',
  taupe:           '#80716a',
  sand:            '#bd9f87',
  offWhite:        '#f8f8f8',
  success:         '#16a34a',
  danger:          '#dc2626',
} as const

/** Font families by role. */
export const fontFamilies = {
  serif: 'Playfair Display',
  sans:  'DM Sans',
} as const

/** CSS font stacks used by the web's Tailwind theme (theme.extend.fontFamily). */
export const fontStacks = {
  serif: [`"${fontFamilies.serif}"`, 'Georgia', 'serif'],
  sans:  [`"${fontFamilies.sans}"`, 'system-ui', 'sans-serif'],
}

/**
 * Corner radii (points). The web relies on Tailwind's default radii, so these
 * are defined for mobile only.
 */
export const radii = {
  xs:   4,
  sm:   8,
  md:   14,
  lg:   22,
  pill: 999,
} as const

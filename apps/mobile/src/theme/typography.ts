import type { TextStyle } from 'react-native'
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium'
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold'
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold'
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold'

/**
 * One family, Manrope (Net direction): bold and compact for names, prices and
 * titles, medium for reading. React Native needs one family name per weight;
 * only these four files are bundled.
 */
export const fontAssets = {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
}

type FontName = keyof typeof fontAssets

export const fonts = {
  regular:   'Manrope_500Medium',
  semibold:  'Manrope_600SemiBold',
  bold:      'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const satisfies Record<string, FontName>

const style = (fontFamily: FontName, fontSize: number, lineHeight: number, extra: TextStyle = {}): TextStyle =>
  ({ fontFamily, fontSize, lineHeight, ...extra })

/** Type scale. Tight tracking on the large sizes, nothing under 12 pt. */
export const typeScale = {
  display:    style(fonts.extrabold, 28, 34, { letterSpacing: -0.6 }),
  title:      style(fonts.extrabold, 20, 26, { letterSpacing: -0.3 }),
  name:       style(fonts.extrabold, 17, 22, { letterSpacing: -0.2 }),
  nameSmall:  style(fonts.extrabold, 15, 20, { letterSpacing: -0.1 }),
  bodyLg:     style(fonts.semibold, 16, 22),
  body:       style(fonts.regular, 15, 21),
  bodyStrong: style(fonts.bold, 15, 21),
  meta:       style(fonts.semibold, 13, 18),
  caption:    style(fonts.semibold, 12, 16),
  label:      style(fonts.bold, 12, 16),
  button:     style(fonts.bold, 16, 20),
} as const

export type TypeVariant = keyof typeof typeScale

/** System text size is honoured, capped at 1.4x. */
export const MAX_FONT_SCALE = 1.4

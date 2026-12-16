import type { TextStyle } from 'react-native'
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold'
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold'
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold'

/**
 * One family, Inter (direction validated 2026-12-16, inspired by Uber Eats /
 * DoorDash): very bold, tight titles, regular for reading. React Native needs
 * one family name per weight; only these four files are bundled.
 */
export const fontAssets = {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
}

type FontName = keyof typeof fontAssets

export const fonts = {
  regular:   'Inter_400Regular',
  semibold:  'Inter_600SemiBold',
  bold:      'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const satisfies Record<string, FontName>

const style = (fontFamily: FontName, fontSize: number, lineHeight: number, extra: TextStyle = {}): TextStyle =>
  ({ fontFamily, fontSize, lineHeight, ...extra })

/** Type scale. Tight tracking on the large sizes, nothing under 12 pt. */
export const typeScale = {
  display:    style(fonts.extrabold, 30, 34, { letterSpacing: -0.8 }),
  title:      style(fonts.extrabold, 22, 28, { letterSpacing: -0.5 }),
  name:       style(fonts.bold, 17, 22, { letterSpacing: -0.2 }),
  nameSmall:  style(fonts.bold, 15, 20, { letterSpacing: -0.1 }),
  bodyLg:     style(fonts.semibold, 16, 22),
  body:       style(fonts.regular, 15, 21),
  bodyStrong: style(fonts.bold, 15, 21),
  meta:       style(fonts.semibold, 13, 18),
  caption:    style(fonts.semibold, 12, 16),
  label:      style(fonts.bold, 12, 16),
  button:     style(fonts.semibold, 17, 22),
} as const

export type TypeVariant = keyof typeof typeScale

/** System text size is honoured, capped at 1.4x. */
export const MAX_FONT_SCALE = 1.4

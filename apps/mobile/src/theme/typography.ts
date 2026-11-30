import type { TextStyle } from 'react-native'
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display/600SemiBold'
import { PlayfairDisplay_600SemiBold_Italic } from '@expo-google-fonts/playfair-display/600SemiBold_Italic'
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold'
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular'
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium'
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold'

/**
 * Same families as the website (Playfair Display + DM Sans, see
 * fontFamilies in @diatable/core/tokens). React Native needs one family name
 * per weight/style: the name below is the key the font is loaded under.
 * Only these six files are bundled.
 */
export const fontAssets = {
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_600SemiBold_Italic,
  PlayfairDisplay_700Bold,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
}

type FontName = keyof typeof fontAssets

export const fonts = {
  serif:        'PlayfairDisplay_600SemiBold',
  serifItalic:  'PlayfairDisplay_600SemiBold_Italic',
  serifBold:    'PlayfairDisplay_700Bold',
  sans:         'DMSans_400Regular',
  sansMedium:   'DMSans_500Medium',
  sansSemiBold: 'DMSans_600SemiBold',
} as const satisfies Record<string, FontName>

const style = (fontFamily: FontName, fontSize: number, lineHeight: number, extra: TextStyle = {}): TextStyle =>
  ({ fontFamily, fontSize, lineHeight, ...extra })

/**
 * Type scale (docs/mobile-design-direction.md §3.2). Playfair for names and
 * titles only (never under 16 pt, never for data); DM Sans for everything else.
 */
export const typeScale = {
  display:    style(fonts.serifBold, 30, 36),
  title:      style(fonts.serif, 23, 28),
  titleItalic: style(fonts.serifItalic, 23, 28),
  name:       style(fonts.serif, 19, 24),
  nameSmall:  style(fonts.serif, 16, 21),
  bodyLg:     style(fonts.sansMedium, 17, 24),
  body:       style(fonts.sans, 15, 22),
  bodyStrong: style(fonts.sansSemiBold, 15, 22),
  meta:       style(fonts.sansMedium, 13, 18),
  caption:    style(fonts.sansMedium, 12, 16),
  overline:   style(fonts.sansSemiBold, 11, 14, { letterSpacing: 1.2, textTransform: 'uppercase' }),
} as const

export type TypeVariant = keyof typeof typeScale

/** System text size is honoured, capped at 1.4x. */
export const MAX_FONT_SCALE = 1.4

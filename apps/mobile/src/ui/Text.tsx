import { Text as RNText, type TextProps as RNTextProps } from 'react-native'
import { MAX_FONT_SCALE, typeScale, type ColorRole, type TypeVariant, useColors } from '@/theme'

export interface TextProps extends RNTextProps {
  variant?: TypeVariant
  color?: ColorRole
  /** Tabular figures, for prices, durations and ratings. */
  tabular?: boolean
  align?: 'auto' | 'left' | 'right' | 'center'
}

/** The only text component: every string goes through the type scale. */
export function Text({ variant = 'body', color = 'ink', tabular, align, style, ...rest }: TextProps) {
  const colors = useColors()
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[
        typeScale[variant],
        { color: colors[color] },
        tabular && { fontVariant: ['tabular-nums'] },
        align && { textAlign: align },
        style,
      ]}
      {...rest}
    />
  )
}

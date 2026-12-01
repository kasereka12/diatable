import { useState } from 'react'
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { colors, MAX_FONT_SCALE, radii, space, typeScale } from '@/theme'
import { Text } from './Text'

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string
}

/** Label above, grey field without border; an ink outline appears on focus. */
export function TextField({ label, onFocus, onBlur, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={styles.wrap}>
      <Text variant="meta" color="inkSecondary">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.accent}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        onFocus={e => { setFocused(true); onFocus?.(e) }}
        onBlur={e => { setFocused(false); onBlur?.(e) }}
        style={[styles.input, focused && styles.focused]}
        {...rest}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  input: {
    ...typeScale.bodyLg,
    color: colors.ink,
    minHeight: 52,
    paddingHorizontal: space[4],
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  focused: { borderColor: colors.ink, backgroundColor: colors.background },
})

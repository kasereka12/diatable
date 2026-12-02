import { useState } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { MA_PREFIX } from '@/auth/phone'
import { makeStyles, MAX_FONT_SCALE, radii, space, typeScale, useColors } from '@/theme'
import { Text } from './Text'

export interface PhoneFieldProps extends Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> {
  label: string
  value: string
  onChangeText: (value: string) => void
  invalid?: boolean
}

/**
 * Moroccan mobile number: the +212 prefix is shown, not typed. People can
 * still type 06…, 6… or paste +212… (normalised by toMoroccanE164).
 */
export function PhoneField({ label, value, onChangeText, invalid, ...rest }: PhoneFieldProps) {
  const styles = useStyles()
  const colors = useColors()
  const [focused, setFocused] = useState(false)
  return (
    <View style={styles.wrap}>
      <Text variant="meta" color="inkSecondary">{label}</Text>
      <View style={[styles.field, focused && styles.focused, invalid && styles.invalid]}>
        <View style={styles.prefix}>
          <Text variant="bodyLg" tabular>{MA_PREFIX}</Text>
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={20}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.accent}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          accessibilityLabel={`${label}, ${MA_PREFIX}`}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          {...rest}
        />
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { gap: space[2] },
  field: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 56,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  focused: { borderColor: colors.ink, backgroundColor: colors.background },
  invalid: { borderColor: colors.danger },
  prefix: {
    justifyContent: 'center',
    paddingHorizontal: space[4],
    borderEndWidth: 1,
    borderEndColor: colors.line,
    backgroundColor: colors.surfacePressed,
  },
  input: { ...typeScale.bodyLg, flex: 1, color: colors.ink, paddingHorizontal: space[4], letterSpacing: 0.5 },
}))

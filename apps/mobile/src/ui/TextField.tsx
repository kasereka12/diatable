import { useState } from 'react'
import { Pressable, TextInput, View, type TextInputProps } from 'react-native'
import { useTranslation } from 'react-i18next'
import { makeStyles, MAX_FONT_SCALE, radii, space, typeScale, useColors } from '@/theme'
import { Icon } from './Icon'
import { Eye, EyeOff } from './icons'
import { Text } from './Text'

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string
}

/**
 * Label above, grey field without border; an ink outline appears on focus.
 * A password field (secureTextEntry) gets an eye on the right to show or
 * hide what was typed.
 */
export function TextField({ label, onFocus, onBlur, secureTextEntry, ...rest }: TextFieldProps) {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const [focused, setFocused] = useState(false)
  const [visible, setVisible] = useState(false)
  const isPassword = !!secureTextEntry
  return (
    <View style={styles.wrap}>
      <Text variant="meta" color="inkSecondary">{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.accent}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          autoCapitalize={isPassword ? 'none' : undefined}
          autoCorrect={isPassword ? false : undefined}
          {...rest}
          onFocus={e => { setFocused(true); onFocus?.(e) }}
          onBlur={e => { setFocused(false); onBlur?.(e) }}
          secureTextEntry={isPassword && !visible}
          style={[styles.input, focused && styles.focused, isPassword && styles.withEye]}
        />
        {isPassword && (
          <Pressable
            onPress={() => setVisible(v => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? t('mobile.password_hide') : t('mobile.password_show')}
            hitSlop={8}
            style={styles.eye}
          >
            <Icon icon={visible ? EyeOff : Eye} size="md" color="inkSecondary" />
          </Pressable>
        )}
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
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
  withEye: { paddingRight: 52 },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 52, alignItems: 'center', justifyContent: 'center' },
}))

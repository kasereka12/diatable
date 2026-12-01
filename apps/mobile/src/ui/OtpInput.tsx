import { useRef, type ComponentRef } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { makeStyles, fonts, radii, space } from '@/theme'
import { Text } from './Text'

export interface OtpInputProps {
  value: string
  onChange: (value: string) => void
  length?: number
  label: string
  autoFocus?: boolean
  invalid?: boolean
}

/**
 * One-time code: a single invisible input (so iOS "From Messages" and
 * Android SMS autofill fill the whole code at once) drawn as separate boxes.
 * Digits only, tabular, the next box to fill is outlined in ink.
 */
export function OtpInput({ value, onChange, length = 6, label, autoFocus, invalid }: OtpInputProps) {
  const styles = useStyles()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const digits = value.split('')

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <View style={styles.row}>
        {Array.from({ length }, (_, i) => {
          const active = i === Math.min(value.length, length - 1)
          return (
            <View
              key={i}
              style={[styles.box, active && styles.boxActive, invalid && styles.boxInvalid]}
            >
              <Text style={styles.digit} tabular>{digits[i] ?? ''}</Text>
            </View>
          )
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={text => onChange(text.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus={autoFocus}
        caretHidden
        accessibilityLabel={label}
        style={styles.hidden}
      />
    </Pressable>
  )
}

const useStyles = makeStyles(colors => ({
  row: { flexDirection: 'row', gap: space[2], justifyContent: 'space-between' },
  box: {
    flex: 1,
    maxWidth: 52,
    aspectRatio: 0.85,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  boxActive: { borderColor: colors.ink, borderWidth: 1.5 },
  boxInvalid: { borderColor: colors.danger },
  digit: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, color: colors.ink },
  // Kept in the layout (not display:none) so it stays focusable and autofillable.
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
}))

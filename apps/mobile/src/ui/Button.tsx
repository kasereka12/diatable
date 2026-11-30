import { ActivityIndicator, Animated, Pressable, StyleSheet, View, type PressableProps } from 'react-native'
import { colors, fonts, layout, radii, space, type ColorRole } from '@/theme'
import { Icon } from './Icon'
import type { LucideIcon } from './icons'
import { usePressFeedback } from './motion'
import { Text } from './Text'

type Variant = 'primary' | 'secondary' | 'quiet'

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string
  variant?: Variant
  icon?: LucideIcon
  loading?: boolean
  /** Full width (default) or sized to its label. */
  block?: boolean
  /** 56 pt tall instead of 52 (driver UI, main screen action). */
  large?: boolean
}

const tone: Record<Variant, { bg: string; border: string; text: ColorRole }> = {
  // terracottaDeep, not terracotta: 5.5:1 with light text (AA), see design doc §3.1.
  primary:   { bg: colors.terracottaDeep, border: colors.terracottaDeep, text: 'onPrimary' },
  secondary: { bg: 'transparent',         border: colors.ink,            text: 'ink' },
  quiet:     { bg: 'transparent',         border: 'transparent',         text: 'terracottaDeep' },
}

export function Button({ label, variant = 'primary', icon, loading, block = true, large, disabled, ...rest }: ButtonProps) {
  const press = usePressFeedback()
  const t = tone[variant]
  const inactive = disabled || loading

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={4}
      style={block ? styles.block : undefined}
      {...rest}
    >
      <Animated.View
        style={[
          styles.base,
          { height: large ? layout.touchLarge : 52, backgroundColor: t.bg, borderColor: t.border },
          variant === 'quiet' && styles.quiet,
          inactive && styles.inactive,
          press.style,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={colors[t.text]} />
        ) : (
          <View style={styles.content}>
            {icon && <Icon icon={icon} size="md" color={t.text} />}
            <Text variant="bodyLg" color={t.text} style={styles.label}>{label}</Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  block: { alignSelf: 'stretch' },
  base: {
    borderRadius: radii.pill,
    borderWidth: 1.5,
    paddingHorizontal: space[6],
    alignItems: 'center',
    justifyContent: 'center',
  },
  quiet: { paddingHorizontal: space[2], borderWidth: 0 },
  content: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  label: { fontFamily: fonts.sansSemiBold },
  inactive: { opacity: 0.5 },
})

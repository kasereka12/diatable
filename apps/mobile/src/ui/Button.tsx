import { ActivityIndicator, Animated, Pressable, StyleSheet, View, type PressableProps } from 'react-native'
import { layout, radii, space, type ColorRole, useColors } from '@/theme'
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
  /** 56 pt tall instead of 50 (driver UI, main screen action). */
  large?: boolean
}

/** Black fill for the main action (Uber Eats style), grey surface for the alternative, text-only for minor links. */
const tone: Record<Variant, { bg: ColorRole | null; text: ColorRole }> = {
  primary:   { bg: 'action',  text: 'onAction' },
  secondary: { bg: 'surface', text: 'ink' },
  quiet:     { bg: null,      text: 'ink' },
}

export function Button({ label, variant = 'primary', icon, loading, block = true, large, disabled, ...rest }: ButtonProps) {
  const colors = useColors()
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
          { height: large ? layout.touchLarge : 52, backgroundColor: t.bg ? colors[t.bg] : 'transparent' },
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
            <Text variant="button" color={t.text}>{label}</Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  block: { alignSelf: 'stretch' },
  base: {
    borderRadius: radii.sm,
    paddingHorizontal: space[6],
    alignItems: 'center',
    justifyContent: 'center',
  },
  quiet: { paddingHorizontal: space[2], height: 44 },
  content: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  inactive: { opacity: 0.45 },
})

import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { makeStyles, radii, space } from '@/theme'
import { Icon } from './Icon'
import { Check, ChevronRight, type LucideIcon } from './icons'
import { Text } from './Text'

export interface ListRowProps {
  icon?: LucideIcon
  title: string
  subtitle?: string
  /** Value shown on the right (e.g. the current language). */
  value?: string
  onPress?: () => void
  /** Radio-style row: a check mark when selected. */
  selected?: boolean
  accessibilityRole?: 'button' | 'radio' | 'link'
}

/** One row of a settings-style list: icon in a soft square, title, optional subtitle and value, chevron or check. */
export function ListRow({ icon, title, subtitle, value, onPress, selected, accessibilityRole = 'button' }: ListRowProps) {
  const styles = useStyles()
  const isRadio = selected !== undefined
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={isRadio ? 'radio' : accessibilityRole}
      accessibilityState={isRadio ? { checked: selected } : undefined}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {icon && (
        <View style={styles.iconBox}>
          <Icon icon={icon} size="md" color="ink" />
        </View>
      )}
      <View style={styles.text}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? <Text variant="meta" color="inkMuted">{subtitle}</Text> : null}
      </View>
      {value ? <Text variant="meta" color="inkMuted">{value}</Text> : null}
      {isRadio ? (
        selected ? <Icon icon={Check} size="md" color="accent" /> : <View style={styles.checkSpace} />
      ) : onPress ? (
        <Icon icon={ChevronRight} size="md" color="inkMuted" />
      ) : null}
    </Pressable>
  )
}

/** A titled group of rows on a grey card. */
export function ListSection({ title, children }: { title?: string; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.section}>
      {title ? <Text variant="label" color="inkMuted" style={styles.sectionTitle}>{title}</Text> : null}
      <View style={styles.card}>{children}</View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 56, paddingHorizontal: space[4], paddingVertical: space[3] },
  pressed: { backgroundColor: colors.surfacePressed },
  iconBox: { width: 34, height: 34, borderRadius: radii.sm, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  checkSpace: { width: 20 },
  section: { gap: space[2] },
  sectionTitle: { paddingHorizontal: space[1] },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, overflow: 'hidden' },
}))

/** Hairline between rows inside a ListSection; aligned with the text (after the icon when rows have one). */
export function ListDivider({ afterIcon }: { afterIcon?: boolean }) {
  const styles = useDividerStyles()
  return <View style={[styles.divider, afterIcon && styles.afterIcon]} />
}

const useDividerStyles = makeStyles(colors => ({
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginStart: space[4] },
  afterIcon: { marginStart: space[4] + 34 + space[3] },
}))

import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import { optionsLabel, type CartItem } from '@diatable/core'
import { makeStyles, radii, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Check, ChevronDown, Clock, UtensilsCrossed, type LucideIcon } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * Building blocks of the checkout screen (app/commander.tsx), Uber Eats-style
 * (validated 2026-12-16): a recap of the cart, flat sections split by thin
 * lines, choice tiles outlined in black when picked, and a plain summary.
 */

/** The table and the cart at the top: photo, name, count, ETA, lines on demand. */
export function OrderRecap({ name, imageUrl, items, subtotal, eta, onEdit }: {
  name: string
  imageUrl?: string | null
  items: CartItem[]
  subtotal: number
  eta?: string | null
  onEdit: () => void
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const count = items.reduce((n, i) => n + i.quantity, 0)

  return (
    <View style={styles.recap}>
      <View style={styles.recapHead}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.thumb} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}><Icon icon={UtensilsCrossed} size="md" color="inkSecondary" /></View>
        )}
        <View style={styles.flex}>
          <Text variant="name" numberOfLines={1}>{name}</Text>
          <Text variant="meta" color="inkMuted" tabular>{t('mobile.checkout.recap_items', { count })} · {subtotal} MAD</Text>
        </View>
        <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
          <Text variant="label">{t('mobile.checkout.edit')}</Text>
        </Pressable>
      </View>

      {eta ? (
        <View style={styles.etaPill}>
          <Icon icon={Clock} size="sm" color="ink" />
          <Text variant="label" tabular>{eta}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={() => setOpen(o => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
      >
        <Text variant="meta" color="inkSecondary">{open ? t('mobile.checkout.details_hide') : t('mobile.checkout.details_show')}</Text>
        <View style={open ? styles.chevronUp : undefined}><Icon icon={ChevronDown} size="sm" color="inkSecondary" /></View>
      </Pressable>

      {open && (
        <View style={styles.lines}>
          {items.map(item => (
            <View key={item.lineId ?? item.menuItemId} style={styles.line}>
              <View style={styles.qty}><Text variant="label" tabular>{item.quantity}×</Text></View>
              <View style={styles.flex}>
                <Text variant="body">{item.name}</Text>
                {item.options?.length ? <Text variant="caption" color="inkMuted">{optionsLabel(item.options)}</Text> : null}
              </View>
              <Text variant="meta" tabular>{Math.round(item.price * item.quantity * 100) / 100} MAD</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

/** A step of the checkout: icon badge, title, optional right-hand note, content. */
export function SectionCard({ icon, title, aside, children }: { icon: LucideIcon; title: string; aside?: ReactNode; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Icon icon={icon} size="md" color="ink" />
        <Text variant="name" style={styles.flex} accessibilityRole="header">{title}</Text>
        {aside}
      </View>
      {children}
    </View>
  )
}

/** A big selectable tile (delivery mode, payment method). */
export function ChoiceTile({ icon, title, hint, selected, onPress, disabled }: {
  icon: LucideIcon
  title: string
  hint?: string
  selected: boolean
  onPress: () => void
  disabled?: boolean
}) {
  const styles = useStyles()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      style={({ pressed }) => [styles.tile, selected && styles.tileOn, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, selected && styles.tileIconOn]}>
          <Icon icon={icon} size="md" color={selected ? 'onAction' : 'ink'} />
        </View>
        {selected && <View style={styles.tick}><Icon icon={Check} size={12} color="onAction" /></View>}
      </View>
      <Text variant="bodyStrong">{title}</Text>
      {hint ? <Text variant="caption" color="inkMuted" numberOfLines={2}>{hint}</Text> : null}
    </Pressable>
  )
}

/** Two tiles side by side. */
export function TileRow({ children }: { children: ReactNode }) {
  const styles = useStyles()
  return <View style={styles.tileRow}>{children}</View>
}

/** Summary: amount rows, then the total in bold. */
export function Receipt({ title, rows, notes, totalLabel, total, footnote }: {
  title: string
  rows: { label: string; value: string; muted?: boolean; accent?: boolean }[]
  notes?: ReactNode
  totalLabel: string
  total: string
  footnote?: string
}) {
  const styles = useStyles()
  return (
    <View style={styles.receipt}>
      <Text variant="name" accessibilityRole="header">{title}</Text>
      {rows.map((r, i) => (
        <View key={r.label} style={styles.row}>
          <Text variant="body" color={i === 0 ? 'ink' : 'inkMuted'}>{r.label}</Text>
          <Text variant={r.muted ? 'meta' : 'body'} color={r.accent ? 'success' : i === 0 ? 'ink' : 'inkMuted'} tabular>{r.value}</Text>
        </View>
      ))}
      {notes}
      <View style={[styles.row, styles.totalRow]}>
        <Text variant="name">{totalLabel}</Text>
        <Text variant="name" tabular>{total}</Text>
      </View>
      {footnote ? <Text variant="caption" color="inkMuted">{footnote}</Text> : null}
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },

  recap: { gap: space[3], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  recapHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  thumb: { width: 56, height: 56, borderRadius: radii.md, backgroundColor: colors.elevated },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  editBtn: { paddingHorizontal: space[3], height: 36, borderRadius: radii.pill, backgroundColor: colors.background, justifyContent: 'center' },
  etaPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radii.pill, backgroundColor: colors.background },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  lines: { gap: space[2], paddingTop: space[2], borderTopWidth: 1, borderTopColor: colors.line },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  qty: { minWidth: 30, height: 22, paddingHorizontal: 6, borderRadius: 6, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },

  // Flat section: a thin line above, no box (the text fields inside are grey).
  card: { gap: space[3], paddingTop: space[4], borderTopWidth: 1, borderTopColor: colors.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },

  tileRow: { flexDirection: 'row', gap: space[3] },
  tile: { flex: 1, gap: 4, padding: space[3], borderRadius: radii.sm, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.background, minHeight: 112 },
  tileOn: { borderColor: colors.action },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: space[1] },
  tileIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tileIconOn: { backgroundColor: colors.action },
  tick: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },

  receipt: { gap: space[2] + 2, paddingTop: space[4], borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalRow: { marginTop: space[1] },
}))

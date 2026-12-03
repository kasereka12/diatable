import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import {
  dishPrice,
  missingOptionGroup,
  sortOptionGroups,
  toCartOptions,
  type CartOption,
  type MenuItem,
  type MenuOptionGroup,
} from '@diatable/core'
import { makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Check, Minus, Plus, X } from '@/ui/icons'
import { Text } from '@/ui/Text'

export interface DishOptionsSheetProps {
  item: MenuItem | null
  disabled?: boolean
  onClose: () => void
  onAdd: (item: MenuItem, options: CartOption[], quantity: number) => void
}

/**
 * Choosing a dish's options (size, side, drink…) before adding it: each
 * group says whether it is required and how many can be picked; the price
 * on the button follows the choice. Rendered with key={item.id} by the
 * caller so each dish starts from a fresh choice.
 */
export function DishOptionsSheet({ item, disabled, onClose, onAdd }: DishOptionsSheetProps) {
  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {item ? <SheetBody key={item.id} item={item} disabled={disabled} onClose={onClose} onAdd={onAdd} /> : null}
    </Modal>
  )
}

function SheetBody({ item, disabled, onClose, onAdd }: { item: MenuItem; disabled?: boolean; onClose: () => void; onAdd: DishOptionsSheetProps['onAdd'] }) {
  const styles = useStyles()
  const colors = useColors()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const groups = sortOptionGroups(item.menu_option_groups)
  // Single-choice required groups start on their first available option.
  const [selected, setSelected] = useState<string[]>(() =>
    groups.flatMap(g => (g.min_select === 1 && g.max_select === 1 ? g.menu_options.filter(o => o.is_available).slice(0, 1).map(o => o.id) : [])),
  )
  const [quantity, setQuantity] = useState(1)
  const [showMissing, setShowMissing] = useState(false)

  const options = toCartOptions(groups, selected)
  const unit = dishPrice(item) + options.reduce((s, o) => s + o.price, 0)
  const missing = missingOptionGroup(groups, selected)

  const toggle = (g: MenuOptionGroup, optionId: string) => {
    setSelected(prev => {
      const inGroup = g.menu_options.map(o => o.id)
      const has = prev.includes(optionId)
      if (g.max_select === 1) return [...prev.filter(id => !inGroup.includes(id)), ...(has && g.min_select === 0 ? [] : [optionId])]
      if (has) return prev.filter(id => id !== optionId)
      if (prev.filter(id => inGroup.includes(id)).length >= g.max_select) return prev
      return [...prev, optionId]
    })
  }

  const rule = (g: MenuOptionGroup) =>
    g.min_select === 0
      ? g.max_select === 1 ? t('mobile.options.optional_one') : t('mobile.options.optional_many', { count: g.max_select })
      : g.min_select === g.max_select
        ? t('mobile.options.required_exact', { count: g.min_select })
        : t('mobile.options.required_range', { min: g.min_select, max: g.max_select })

  return (
    <View style={styles.backdrop}>
      <Pressable style={styles.flex} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('mobile.restaurant.photo_close')} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space[4] }]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Text variant="title">{item.name}</Text>
            {item.description ? <Text variant="meta" color="inkMuted" numberOfLines={2}>{item.description}</Text> : null}
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('mobile.restaurant.photo_close')}>
            <Icon icon={X} size={22} color="inkSecondary" />
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.groups}>
          {groups.map(g => {
            const bad = showMissing && missing?.id === g.id
            return (
              <View key={g.id} style={styles.group}>
                <View style={styles.groupHead}>
                  <Text variant="bodyStrong">{g.name}</Text>
                  <Text variant="caption" color={bad ? 'danger' : g.min_select > 0 ? 'accent' : 'inkMuted'}>{rule(g)}</Text>
                </View>
                {g.menu_options.map(o => {
                  const on = selected.includes(o.id)
                  const single = g.max_select === 1
                  return (
                    <Pressable
                      key={o.id}
                      disabled={!o.is_available}
                      onPress={() => toggle(g, o.id)}
                      accessibilityRole={single ? 'radio' : 'checkbox'}
                      accessibilityState={{ checked: on, disabled: !o.is_available }}
                      style={[styles.option, !o.is_available && styles.dim]}
                    >
                      <View style={[single ? styles.radio : styles.box, on && { borderColor: colors.accent, backgroundColor: single ? 'transparent' : colors.accent }]}>
                        {on && (single ? <View style={styles.radioDot} /> : <Icon icon={Check} size={14} color="onAccent" />)}
                      </View>
                      <Text variant="body" style={styles.flex}>{o.name}</Text>
                      <Text variant="meta" color="inkMuted" tabular>
                        {!o.is_available ? t('mobile.options.unavailable') : o.price_delta > 0 ? `+${o.price_delta} MAD` : ''}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            )
          })}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.stepper}>
            <Pressable onPress={() => setQuantity(q => Math.max(1, q - 1))} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('mobile.cart.decrease', { name: item.name })} style={styles.step}>
              <Icon icon={Minus} size={18} color="ink" />
            </Pressable>
            <Text variant="bodyStrong" tabular>{quantity}</Text>
            <Pressable onPress={() => setQuantity(q => Math.min(50, q + 1))} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('mobile.cart.increase', { name: item.name })} style={styles.step}>
              <Icon icon={Plus} size={18} color="ink" />
            </Pressable>
          </View>
          <View style={styles.flex}>
            <Button
              label={t('mobile.restaurant.photo_add', { price: Math.round(unit * quantity * 100) / 100 })}
              disabled={disabled}
              onPress={() => {
                if (missing) { setShowMissing(true); return }
                onAdd(item, options, quantity)
                onClose()
              }}
            />
          </View>
        </View>
        {showMissing && missing && (
          <Text variant="meta" color="danger" align="center">{t('mobile.options.missing', { group: missing.name })}</Text>
        )}
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, paddingTop: space[5], maxHeight: '85%', gap: space[3] },
  head: { flexDirection: 'row', gap: space[3], paddingHorizontal: space[5] },
  scroll: { flexGrow: 0 },
  groups: { paddingHorizontal: space[5], gap: space[5], paddingBottom: space[2] },
  group: { gap: space[1] },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space[3], marginBottom: space[1] },
  option: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 48 },
  dim: { opacity: 0.45 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingHorizontal: space[5], paddingTop: space[2] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import {
  dishPrice,
  missingOptionGroup,
  prepWindow,
  promoPercent,
  sortOptionGroups,
  toCartOptions,
  type CartOption,
  type MenuItem,
  type MenuOptionGroup,
} from '@diatable/core'
import { minutesRange, prepA11y } from '@/features/home/format'
import { layout, makeStyles, motion, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Check, ChevronRight, Minus, Plus, X } from '@/ui/icons'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Text } from '@/ui/Text'

export interface DishSheetProps {
  item: MenuItem | null
  /** The table is closed. */
  closed?: boolean
  /** Portions left today when the cook limits them. */
  portionsLeft?: number | null
  /** Today's weekday (0 = Sunday), for the weekly rendezvous dishes. */
  today: number
  onClose: () => void
  onAdd: (item: MenuItem, options: CartOption[], quantity: number) => void
  /** Opens the "for the curious" sheet (the caller closes this one first). */
  onStory?: (item: MenuItem) => void
}

const PHOTO_HEIGHT = 300

/**
 * A dish on its own page (Uber Eats-style, validated 2026-12-16): large
 * photo, name, price, description, diet tags and allergens, the story link,
 * the option groups, then quantity and "Ajouter 1 au panier · 65 MAD".
 * Rendered with key={item.id} so each dish starts from a fresh choice.
 */
export function DishSheet({ item, ...rest }: DishSheetProps) {
  return (
    <Modal visible={!!item} animationType="slide" onRequestClose={rest.onClose} statusBarTranslucent>
      {item ? <Body key={item.id} item={item} {...rest} /> : null}
    </Modal>
  )
}

function Body({ item, closed, portionsLeft, today, onClose, onAdd, onStory }: DishSheetProps & { item: MenuItem }) {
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

  const price = dishPrice(item)
  const percent = promoPercent(item)
  const prep = prepWindow(item.prep_time_min, item.prep_time_max)
  const weekly = item.weekly_day != null
  const notToday = weekly && item.weekly_day !== today
  const soldOut = portionsLeft === 0
  const disabled = closed || notToday || soldOut

  const options = toCartOptions(groups, selected)
  const unit = price + options.reduce((s, o) => s + o.price, 0)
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

  const tags = [
    ...(item.dietary_tags ?? []).map(tag => t(`mobile.dish_info.tag_${tag}`)),
    ...(item.allergens?.length ? [t('mobile.dish_info.contains', { list: item.allergens.map(a => t(`mobile.dish_info.allergen_${a}`)).join(', ') })] : []),
  ]
  const availability = weekly
    ? notToday
      ? t('mobile.rendezvous.back_on', { day: t(`mobile.rendezvous.day_${item.weekly_day}`) })
      : t('mobile.rendezvous.tag', { day: t(`mobile.rendezvous.day_${item.weekly_day}`) })
    : null

  return (
    <View style={styles.screen}>
      <ScreenStatusBar style={item.image_url ? 'light' : 'auto'} />
      <ScrollView contentContainerStyle={[styles.scroll, !item.image_url && { paddingTop: insets.top + 64 }]}>
        {item.image_url ? (
          <Image
            source={{ uri: item.image_url }}
            style={styles.photo}
            contentFit="cover"
            transition={motion.imageFade}
            cachePolicy="disk"
            accessibilityLabel={item.name}
            accessibilityIgnoresInvertColors
          />
        ) : null}

        <View style={styles.body}>
          <Text variant="title" style={styles.name} accessibilityRole="header">{item.name}</Text>
          <View style={styles.priceRow}>
            <Text variant="name" tabular color={percent ? 'accent' : 'ink'}>{price} MAD</Text>
            {percent ? (
              <>
                <Text variant="meta" color="inkMuted" tabular style={styles.struck} accessibilityLabel={t('mobile.restaurant.was_price', { price: item.price })}>{item.price} MAD</Text>
                <View style={styles.promo}><Text variant="label" color="onAccent">-{percent} %</Text></View>
              </>
            ) : null}
            {prep ? (
              <Text variant="meta" color="inkMuted" tabular accessibilityLabel={prepA11y(t, prep)}>· {t('mobile.restaurant.minutes', minutesRange(prep))}</Text>
            ) : null}
          </View>
          {availability ? <Text variant="meta" color={notToday ? 'inkMuted' : 'accent'}>{availability}</Text> : null}
          {portionsLeft != null && !notToday ? (
            <Text variant="meta" color={soldOut || portionsLeft <= 5 ? 'danger' : 'inkSecondary'}>
              {soldOut ? t('mobile.rendezvous.sold_out_today') : t('mobile.rendezvous.left', { count: portionsLeft })}
            </Text>
          ) : null}
          {item.description ? <Text variant="body" color="inkMuted" style={styles.desc}>{item.description}</Text> : null}
          {tags.length ? (
            <View style={styles.tags}>
              {tags.map(label => (
                <View key={label} style={styles.tag}><Text variant="label">{label}</Text></View>
              ))}
            </View>
          ) : null}
          {item.explanation && onStory ? (
            <Pressable
              onPress={() => onStory(item)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.storyRow, pressed && styles.pressed]}
            >
              <View style={styles.storyMark}><Text variant="label" color="accent">?</Text></View>
              <Text variant="bodyStrong" style={styles.flex}>{t('mobile.dish_story.open', { name: item.name })}</Text>
              <Icon icon={ChevronRight} size={18} color="inkMuted" />
            </Pressable>
          ) : null}

          {groups.map(g => {
            const bad = showMissing && missing?.id === g.id
            return (
              <View key={g.id} style={styles.group}>
                <Text variant="name">{g.name}</Text>
                <Text variant="meta" color={bad ? 'danger' : 'inkMuted'} style={styles.rule}>{rule(g)}</Text>
                {g.menu_options.map((o, i) => {
                  const on = selected.includes(o.id)
                  const single = g.max_select === 1
                  return (
                    <Pressable
                      key={o.id}
                      disabled={!o.is_available}
                      onPress={() => toggle(g, o.id)}
                      accessibilityRole={single ? 'radio' : 'checkbox'}
                      accessibilityState={{ checked: on, disabled: !o.is_available }}
                      style={[styles.option, i > 0 && styles.optionLine, !o.is_available && styles.dim]}
                    >
                      <View style={styles.flex}>
                        <Text variant="body">{o.name}</Text>
                        {!o.is_available ? (
                          <Text variant="meta" color="inkMuted">{t('mobile.options.unavailable')}</Text>
                        ) : o.price_delta > 0 ? (
                          <Text variant="meta" color="inkMuted" tabular>+{o.price_delta} MAD</Text>
                        ) : null}
                      </View>
                      <View style={[single ? styles.radio : styles.box, on && { borderColor: colors.action, backgroundColor: single ? 'transparent' : colors.action }]}>
                        {on && (single ? <View style={styles.radioDot} /> : <Icon icon={Check} size={14} color="onAction" />)}
                      </View>
                    </Pressable>
                  )
                })}
              </View>
            )
          })}
        </View>
      </ScrollView>

      <Pressable
        onPress={onClose}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('mobile.restaurant.photo_close')}
        style={[styles.close, { top: insets.top + 8 }]}
      >
        <Icon icon={X} size="md" color="ink" />
      </Pressable>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space[3] }]}>
        {showMissing && missing ? (
          <Text variant="meta" color="danger">{t('mobile.options.missing', { group: missing.name })}</Text>
        ) : null}
        <View style={styles.stepper}>
          <Pressable onPress={() => setQuantity(q => Math.max(1, q - 1))} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('mobile.cart.decrease', { name: item.name })} style={styles.step}>
            <Icon icon={Minus} size={18} color={quantity > 1 ? 'ink' : 'inkMuted'} />
          </Pressable>
          <Text variant="bodyStrong" tabular>{quantity}</Text>
          <Pressable onPress={() => setQuantity(q => Math.min(50, q + 1))} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('mobile.cart.increase', { name: item.name })} style={styles.step}>
            <Icon icon={Plus} size={18} color="ink" />
          </Pressable>
        </View>
        <Button
          large
          label={t('mobile.restaurant.add_to_cart', { count: quantity, price: Math.round(unit * quantity * 100) / 100 })}
          disabled={disabled}
          onPress={() => {
            if (missing) { setShowMissing(true); return }
            onAdd(item, options, quantity)
            onClose()
          }}
        />
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingBottom: space[6] },
  photo: { width: '100%', height: PHOTO_HEIGHT, backgroundColor: colors.surface },
  body: { paddingHorizontal: layout.gutter, paddingTop: space[4], gap: space[1] },
  name: { fontSize: 26, lineHeight: 31 },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2], marginTop: 2 },
  struck: { textDecorationLine: 'line-through' },
  promo: { backgroundColor: colors.accent, borderRadius: radii.xs - 2, paddingHorizontal: 6, paddingVertical: 2 },
  desc: { marginTop: space[2] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space[2] },
  tag: { backgroundColor: colors.surface, borderRadius: radii.xs - 2, paddingHorizontal: 8, paddingVertical: 4 },
  storyRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.line, marginTop: space[2] },
  storyMark: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  group: { marginTop: space[5] },
  rule: { marginBottom: space[1] },
  option: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 52, paddingVertical: space[2] },
  optionLine: { borderTopWidth: 1, borderTopColor: colors.line },
  dim: { opacity: 0.45 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.action },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', left: layout.gutter, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: layout.gutter, paddingTop: space[3], gap: space[3], borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'flex-start', width: 124, height: 40, borderRadius: radii.pill, backgroundColor: colors.surface },
  step: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
}))

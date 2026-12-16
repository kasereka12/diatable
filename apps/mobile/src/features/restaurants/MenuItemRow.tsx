import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { dishPrice, prepWindow, promoPercent, type MenuItem } from '@diatable/core'
import { makeStyles, radii, shadowSoft, space } from '@/theme'
import { minutesRange, prepA11y } from '@/features/home/format'
import { Icon } from '@/ui/Icon'
import { Clock, Plus } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { RestaurantPhoto } from './RestaurantPhoto'

export interface MenuItemRowProps {
  item: MenuItem
  quantity: number
  disabled?: boolean
  onAdd: (item: MenuItem) => void
  /** Portions left today when the cook limits them. */
  portionsLeft?: number | null
  /** Today's weekday (0 = Sunday), for the weekly rendezvous dishes. */
  today?: number
  /** Opens the "for the curious" sheet. */
  onStory?: (item: MenuItem) => void
  /** Opens the dish page (DishSheet). */
  onOpen?: (item: MenuItem) => void
}

/**
 * One dish: name, two lines of description, price; photo on the right with a
 * round "+" on its corner. Once in the cart, the "+" shows the quantity.
 * Tapping the dish opens its page (DishSheet); the "+" adds straight away.
 */
export const MenuItemRow = memo(function MenuItemRow({ item, quantity, disabled: closed, onAdd, portionsLeft, today, onStory, onOpen }: MenuItemRowProps) {
  const styles = useStyles()
  const { t } = useTranslation()
  const price = dishPrice(item)
  const percent = promoPercent(item)
  const addLabel = t('mobile.restaurant.add_a11y', { name: item.name, price })
  const prep = prepWindow(item.prep_time_min, item.prep_time_max)
  const weekly = item.weekly_day != null
  const notToday = weekly && today != null && item.weekly_day !== today
  const soldOut = portionsLeft === 0
  const disabled = closed || notToday || soldOut

  const addButton = (
    <Pressable
      onPress={() => onAdd(item)}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={quantity > 0 ? `${addLabel}, ${t('mobile.restaurant.in_cart', { count: quantity })}` : addLabel}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.add,
        quantity > 0 && styles.addActive,
        pressed && styles.addPressed,
        disabled && styles.addDisabled,
      ]}
    >
      {quantity > 0 ? (
        <Text variant="label" color="onAction" tabular>{quantity}</Text>
      ) : (
        <Icon icon={Plus} size={18} color="ink" />
      )}
    </Pressable>
  )

  return (
    <Pressable
      onPress={onOpen ? () => onOpen(item) : undefined}
      disabled={!onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${price} MAD`}
      accessibilityHint={t('mobile.restaurant.open_dish_a11y')}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text variant="bodyStrong" style={styles.name}>{item.name}</Text>
          {item.explanation && onStory ? (
            <Pressable onPress={() => onStory(item)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('mobile.dish_story.open', { name: item.name })} style={styles.story}>
              <Text variant="label" color="accent">?</Text>
            </Pressable>
          ) : null}
        </View>
        {weekly ? (
          <View style={styles.weekly}>
            <Text variant="caption" color={notToday ? 'inkMuted' : 'accent'}>
              {notToday ? t('mobile.rendezvous.back_on', { day: t(`mobile.rendezvous.day_${item.weekly_day}`) }) : t('mobile.rendezvous.tag', { day: t(`mobile.rendezvous.day_${item.weekly_day}`) })}
            </Text>
          </View>
        ) : null}
        {portionsLeft != null && !notToday ? (
          <Text variant="caption" color={soldOut || portionsLeft <= 5 ? 'danger' : 'inkSecondary'}>
            {soldOut ? t('mobile.rendezvous.sold_out_today') : t('mobile.rendezvous.left', { count: portionsLeft })}
          </Text>
        ) : null}
        {item.description ? (
          <Text variant="meta" color="inkMuted" numberOfLines={2} style={styles.desc}>{item.description}</Text>
        ) : null}
        {item.dietary_tags?.length ? (
          <View style={styles.tags}>
            {item.dietary_tags.map(tag => (
              <View key={tag} style={[styles.tag, tag === 'epice' ? styles.tagHot : styles.tagDiet]}>
                <Text variant="caption" color={tag === 'epice' ? 'danger' : 'success'}>{t(`mobile.dish_info.tag_${tag}`)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {item.allergens?.length ? (
          <Text variant="caption" color="inkMuted">{t('mobile.dish_info.contains', { list: item.allergens.map(a => t(`mobile.dish_info.allergen_${a}`)).join(', ') })}</Text>
        ) : null}
        <View style={styles.priceRow}>
          <Text variant="bodyStrong" tabular color={percent ? 'accent' : 'ink'}>{price} MAD</Text>
          {percent ? (
            <>
              <Text variant="meta" color="inkMuted" tabular style={styles.struck} accessibilityLabel={t('mobile.restaurant.was_price', { price: item.price })}>{item.price} MAD</Text>
              <View style={styles.promo}><Text variant="label" color="onAccent">-{percent} %</Text></View>
            </>
          ) : null}
          {prep && (
            <View style={styles.prep} accessible accessibilityLabel={prepA11y(t, prep)}>
              <Icon icon={Clock} size={13} color="inkMuted" />
              <Text variant="meta" color="inkMuted" tabular>{t('mobile.restaurant.minutes', minutesRange(prep))}</Text>
            </View>
          )}
        </View>
      </View>
      {item.image_url ? (
        <View>
          <RestaurantPhoto uri={item.image_url} name={item.name} style={styles.thumb} initialSize={24} />
          <View style={styles.addOnThumb}>{addButton}</View>
        </View>
      ) : (
        <View style={styles.addAlone}>{addButton}</View>
      )}
    </Pressable>
  )
})

const useStyles = makeStyles(colors => ({
  row: { flexDirection: 'row', gap: space[3], paddingVertical: space[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  text: { flex: 1, gap: 2 },
  desc: { marginTop: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1 },
  story: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  weekly: { alignSelf: 'flex-start', borderRadius: 6, backgroundColor: colors.surface, paddingHorizontal: 6, paddingVertical: 1, marginTop: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  tag: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  tagDiet: { backgroundColor: colors.surface },
  tagHot: { backgroundColor: colors.surface },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  prep: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  struck: { textDecorationLine: 'line-through' },
  promo: { backgroundColor: colors.accent, borderRadius: radii.pill, paddingHorizontal: 7, paddingVertical: 2 },
  thumb: { width: 104, height: 104, borderRadius: radii.sm },
  rowPressed: { opacity: 0.7 },
  addOnThumb: { position: 'absolute', right: 6, bottom: 6 },
  addAlone: { justifyContent: 'flex-end' },
  add: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowSoft,
  },
  addActive: { backgroundColor: colors.action },
  addPressed: { transform: [{ scale: 0.92 }] },
  addDisabled: { opacity: 0.4 },
}))

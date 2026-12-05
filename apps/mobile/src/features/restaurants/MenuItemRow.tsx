import { memo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { dishPrice, prepWindow, promoPercent, type MenuItem } from '@diatable/core'
import { makeStyles, radii, shadowSoft, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Clock, Plus } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { DishPhotoViewer } from './DishPhotoViewer'
import { RestaurantPhoto } from './RestaurantPhoto'

export interface MenuItemRowProps {
  item: MenuItem
  quantity: number
  disabled?: boolean
  onAdd: (item: MenuItem) => void
}

/**
 * One dish: name, two lines of description, price; photo on the right with a
 * round "+" on its corner. Once in the cart, the "+" shows the quantity.
 * Tapping the photo shows it full screen (DishPhotoViewer).
 */
export const MenuItemRow = memo(function MenuItemRow({ item, quantity, disabled, onAdd }: MenuItemRowProps) {
  const styles = useStyles()
  const { t } = useTranslation()
  const [viewerOpen, setViewerOpen] = useState(false)
  const price = dishPrice(item)
  const percent = promoPercent(item)
  const addLabel = t('mobile.restaurant.add_a11y', { name: item.name, price })
  const prep = prepWindow(item.prep_time_min, item.prep_time_max)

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
        <Text variant="label" color="onAccent" tabular>{quantity}</Text>
      ) : (
        <Icon icon={Plus} size={18} color="ink" />
      )}
    </Pressable>
  )

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text variant="bodyStrong">{item.name}</Text>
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
            <View style={styles.prep} accessible accessibilityLabel={t('mobile.restaurant.prep_a11y', prep)}>
              <Icon icon={Clock} size={13} color="inkMuted" />
              <Text variant="meta" color="inkMuted" tabular>{t('mobile.restaurant.minutes', prep)}</Text>
            </View>
          )}
        </View>
      </View>
      {item.image_url ? (
        <View>
          <Pressable
            onPress={() => setViewerOpen(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('mobile.restaurant.photo_open', { name: item.name })}
            style={({ pressed }) => pressed && styles.thumbPressed}
          >
            <RestaurantPhoto uri={item.image_url} name={item.name} style={styles.thumb} initialSize={24} />
          </Pressable>
          <View style={styles.addOnThumb}>{addButton}</View>
          <DishPhotoViewer
            item={item}
            visible={viewerOpen}
            quantity={quantity}
            disabled={disabled}
            onClose={() => setViewerOpen(false)}
            onAdd={onAdd}
          />
        </View>
      ) : (
        <View style={styles.addAlone}>{addButton}</View>
      )}
    </View>
  )
})

const useStyles = makeStyles(colors => ({
  row: { flexDirection: 'row', gap: space[3], paddingVertical: space[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  text: { flex: 1, gap: 2 },
  desc: { marginTop: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  tag: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  tagDiet: { backgroundColor: colors.surface },
  tagHot: { backgroundColor: colors.surface },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  prep: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  struck: { textDecorationLine: 'line-through' },
  promo: { backgroundColor: colors.accent, borderRadius: radii.pill, paddingHorizontal: 7, paddingVertical: 2 },
  thumb: { width: 92, height: 92, borderRadius: radii.md },
  thumbPressed: { opacity: 0.85 },
  addOnThumb: { position: 'absolute', right: -6, bottom: -6 },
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
  addActive: { backgroundColor: colors.accent },
  addPressed: { transform: [{ scale: 0.92 }] },
  addDisabled: { opacity: 0.4 },
}))

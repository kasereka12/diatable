import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { dishPrice, prepWindow, type MenuItem } from '@diatable/core'
import { motion, space } from '@/theme'
import { minutesRange, prepA11y } from '@/features/home/format'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Plus, X } from '@/ui/icons'
import { Text } from '@/ui/Text'

export interface DishPhotoViewerProps {
  item: MenuItem
  visible: boolean
  quantity: number
  disabled?: boolean
  onClose: () => void
  onAdd: (item: MenuItem) => void
}

/**
 * A dish photo on its own, over a dark backdrop: the whole photo (not
 * cropped), then name, description and price, with the add button. Tap
 * outside, the cross or the system back to close.
 */
export function DishPhotoViewer({ item, visible, quantity, disabled, onClose, onAdd }: DishPhotoViewerProps) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const side = Math.min(width, height * 0.6)
  const prep = prepWindow(item.prep_time_min, item.prep_time_max)

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('mobile.restaurant.photo_close')}>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('mobile.restaurant.photo_close')}
          style={[styles.close, { top: insets.top + space[3] }]}
        >
          <Icon icon={X} size={22} color="onAccent" />
        </Pressable>

        <View style={styles.center}>
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={{ width: side, height: side }}
              contentFit="contain"
              transition={motion.imageFade}
              cachePolicy="disk"
              accessibilityLabel={item.name}
              accessibilityIgnoresInvertColors
            />
          ) : null}

          {/* Text and button: taps here must not close the viewer. */}
          <Pressable onPress={() => {}} style={[styles.info, { paddingBottom: insets.bottom + space[4] }]} accessible={false}>
            <Text variant="title" style={styles.light}>{item.name}</Text>
            {prep ? (
              <Text variant="meta" tabular style={styles.muted} accessibilityLabel={prepA11y(t, prep)}>
                {t('mobile.restaurant.minutes', minutesRange(prep))}
              </Text>
            ) : null}
            {item.description ? (
              <Text variant="body" style={styles.muted}>{item.description}</Text>
            ) : null}
            {quantity > 0 ? (
              <Text variant="meta" style={styles.muted}>{t('mobile.restaurant.in_cart', { count: quantity })}</Text>
            ) : null}
            <View style={styles.button}>
              <Button
                label={t('mobile.restaurant.photo_add', { price: dishPrice(item) })}
                icon={Plus}
                disabled={disabled}
                onPress={() => onAdd(item)}
              />
            </View>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' },
  close: {
    position: 'absolute',
    right: space[4],
    zIndex: 1,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  info: { alignSelf: 'stretch', paddingHorizontal: space[5], paddingTop: space[5], gap: space[2] },
  light: { color: '#fff' },
  muted: { color: 'rgba(255,255,255,0.72)' },
  button: { marginTop: space[3] },
})

import { Modal, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { MenuItem } from '@diatable/core'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

/**
 * For the curious: what the dish is and what it is eaten with, as written
 * by the cook. Opened from the "?" next to the dish name.
 */
export function DishStorySheet({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.close')} />
      {item && (
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space[4] }]}>
          <View style={styles.handle} />
          <Text variant="caption" color="accent">{t('mobile.dish_story.kicker')}</Text>
          <Text variant="title">{item.name}</Text>
          {item.explanation ? <Text variant="bodyLg">{item.explanation}</Text> : null}
          {item.eaten_with ? (
            <View style={styles.with}>
              <Text variant="meta" color="inkMuted">{t('mobile.dish_story.eaten_with')}</Text>
              <Text variant="bodyStrong">{item.eaten_with}</Text>
            </View>
          ) : null}
          <Button variant="secondary" label={t('mobile.dish_story.ok')} onPress={onClose} />
        </View>
      )}
    </Modal>
  )
}

const useStyles = makeStyles(colors => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, paddingHorizontal: layout.gutter, paddingTop: space[3], gap: space[3] },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: space[2] },
  with: { borderRadius: radii.md, backgroundColor: colors.surface, padding: space[3], gap: 2 },
}))

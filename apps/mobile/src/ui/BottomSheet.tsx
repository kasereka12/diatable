import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { layout, makeStyles, radii, space } from '@/theme'
import { Icon } from './Icon'
import { X } from './icons'
import { Text } from './Text'

/**
 * A panel that slides up from the bottom over a dimmed screen: title, close
 * button, content. Tapping outside or the system back closes it. Rises with
 * the keyboard so its fields stay visible.
 */
export function BottomSheet({ visible, title, subtitle, onClose, children }: {
  visible: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space[4] }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <View style={styles.flex}>
              <Text variant="title">{title}</Text>
              {subtitle ? <Text variant="meta" color="inkMuted" numberOfLines={2}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
              <Icon icon={X} size="sm" color="ink" />
            </Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const useStyles = makeStyles(colors => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const), backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, paddingHorizontal: layout.gutter, paddingTop: space[2], gap: space[4] },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  flex: { flex: 1, gap: 2 },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

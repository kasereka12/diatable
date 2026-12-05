import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { layout, makeStyles, space } from '@/theme'
import { Icon } from './Icon'
import { ArrowLeft } from './icons'
import { Text } from './Text'
import { goBack } from '@/lib/navigation'

/** Back button + title, for screens pushed on top of the tabs (Settings, FAQ). */
export function ScreenHeader({ title }: { title: string }) {
  const styles = useStyles()
  const { t } = useTranslation()
  return (
    <View style={styles.bar}>
      <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={styles.back}>
        <Icon icon={ArrowLeft} size="md" color="ink" />
      </Pressable>
      <Text variant="title" accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: layout.gutter - 6, paddingVertical: space[2] },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1 },
}))

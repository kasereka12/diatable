import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useOnline } from '@/lib/useOnline'
import { makeStyles, radii, shadowSoft, space } from '@/theme'
import { Icon } from './Icon'
import { WifiOff } from './icons'
import { Text } from './Text'

/**
 * Small pill at the top of every screen while the phone is offline: what
 * is shown comes from the phone and will refresh on its own when the
 * network is back. Does not take touches.
 */
export function OfflineBanner() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const online = useOnline()
  if (online) return null
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + space[1] }]} accessibilityLiveRegion="polite">
      <View style={styles.pill}>
        <Icon icon={WifiOff} size={14} color="onAccent" />
        <Text variant="caption" color="onAccent">{t('mobile.offline.banner')}</Text>
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 50 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: space[1],
    paddingHorizontal: space[3], paddingVertical: space[1] + 2,
    borderRadius: radii.pill, backgroundColor: colors.ink, ...shadowSoft,
  },
}))

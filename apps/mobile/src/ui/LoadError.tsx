import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useOnline } from '@/lib/useOnline'
import { makeStyles, space } from '@/theme'
import { Button } from './Button'
import { Icon } from './Icon'
import { RefreshCw, WifiOff } from './icons'
import { Text } from './Text'

/**
 * A list that could not load, in place of its empty state: "nothing today"
 * must never be shown when the request failed (a driver reading "no cash"
 * while offline). Says whether the phone is offline, with a retry button.
 */
export function LoadError({ onRetry, retrying }: { onRetry: () => void; retrying?: boolean }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const online = useOnline()
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      <View style={styles.badge}><Icon icon={online ? RefreshCw : WifiOff} size="lg" color="inkSecondary" /></View>
      <Text variant="title" align="center">{t('mobile.load_error.title')}</Text>
      <Text variant="body" color="inkMuted" align="center">{online ? t('mobile.home.error_server') : t('mobile.home.error_offline')}</Text>
      <Button block={false} label={t('mobile.home.retry')} loading={retrying} onPress={onRetry} />
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  state: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingVertical: space[10] },
  badge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

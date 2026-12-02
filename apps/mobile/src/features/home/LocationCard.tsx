import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { DEFAULT_CITY } from '@diatable/core'
import { useUserLocation } from '@/location/LocationProvider'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { MapPin, MapPinOff } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * Location on Home:
 * - never asked → explain why, then "Turn on" shows the system prompt;
 * - denied → explain, "Open settings";
 * - granted but outside the served area → "We don't deliver here yet";
 * - granted inside → nothing (the header shows the neighbourhood).
 * The first two can be put off with "Later".
 */
export function LocationCard() {
  const styles = useStyles()
  const { t } = useTranslation()
  const loc = useUserLocation()

  if (loc.status === 'granted' && loc.area === null) {
    return (
      <View style={[styles.card, styles.warn]} accessibilityLiveRegion="polite">
        <Icon icon={MapPinOff} size="md" color="accent" />
        <View style={styles.text}>
          <Text variant="bodyStrong">{t('mobile.location.outside_title')}</Text>
          <Text variant="meta" color="inkSecondary">{t('mobile.location.outside_body', { city: DEFAULT_CITY })}</Text>
        </View>
      </View>
    )
  }

  if (loc.dismissed || (loc.status !== 'undetermined' && loc.status !== 'denied')) return null
  const denied = loc.status === 'denied'

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.badge}><Icon icon={denied ? MapPinOff : MapPin} size="md" color="accent" /></View>
        <View style={styles.text}>
          <Text variant="bodyStrong">{denied ? t('mobile.location.denied_title') : t('mobile.location.card_title')}</Text>
          <Text variant="meta" color="inkSecondary">{denied ? t('mobile.location.denied_body') : t('mobile.location.card_body')}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          block={false}
          label={denied && !loc.canAskAgain ? t('mobile.location.open_settings') : t('mobile.location.enable')}
          onPress={() => void loc.request()}
        />
        <Button variant="quiet" block={false} label={t('mobile.location.later')} onPress={loc.dismiss} />
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  card: { marginHorizontal: layout.gutter, padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface, gap: space[3] },
  warn: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  row: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
}))

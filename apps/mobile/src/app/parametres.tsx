import { Linking, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { SITE_URL } from '@/lib/env'
import { analyticsAvailable, setAnalyticsEnabled, useAnalyticsEnabled } from '@/lib/analytics'
import { setAppLanguage, type AppLanguage } from '@/lib/i18n'
import { useUserLocation } from '@/location/LocationProvider'
import { layout, makeStyles, space, useTheme, type ThemePreference } from '@/theme'
import { router } from 'expo-router'
import { BarChart3, Bell, FileText, Info, LockKeyhole, MapPin, ReceiptText } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { ScreenHeader } from '@/ui/ScreenHeader'

/**
 * App settings: notifications (opens the phone's settings for DiaTable),
 * appearance (light / dark / system) and language. Appearance and language
 * are remembered on this device. Last: the privacy policy (web page).
 */
export default function SettingsScreen() {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const { preference, setPreference } = useTheme()
  const location = useUserLocation()
  const statsOn = useAnalyticsEnabled()

  const themes: { value: ThemePreference; label: string; hint?: string }[] = [
    { value: 'light', label: t('mobile.settings.light') },
    { value: 'dark', label: t('mobile.settings.dark') },
    { value: 'system', label: t('mobile.settings.system'), hint: t('mobile.settings.system_hint') },
  ]
  const languages: { value: AppLanguage; label: string }[] = [
    { value: 'fr', label: t('mobile.profile.language_fr') },
    { value: 'en', label: t('mobile.profile.language_en') },
  ]

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.settings.title')} />
      <ScrollView contentContainerStyle={styles.content}>
        <ListSection title={t('mobile.settings.notifications')}>
          <ListRow
            icon={Bell}
            title={t('mobile.settings.notifications_manage')}
            subtitle={t('mobile.settings.notifications_hint')}
            onPress={() => void Linking.openSettings()}
          />
        </ListSection>

        <ListSection title={t('mobile.location.settings_row')}>
          <ListRow
            icon={MapPin}
            title={t('mobile.location.settings_row')}
            value={t(`mobile.location.status_${location.status === 'unknown' ? 'undetermined' : location.status}`)}
            onPress={() => (location.status === 'granted' || !location.canAskAgain ? void Linking.openSettings() : void location.request())}
          />
        </ListSection>

        {analyticsAvailable() && (
          <ListSection title={t('mobile.settings.stats')}>
            <ListRow
              icon={BarChart3}
              title={t('mobile.settings.stats_row')}
              subtitle={t('mobile.settings.stats_hint')}
              value={statsOn ? t('mobile.settings.stats_on') : t('mobile.settings.stats_off')}
              onPress={() => setAnalyticsEnabled(!statsOn)}
            />
          </ListSection>
        )}

        <ListSection title={t('mobile.settings.appearance')}>
          {themes.map((o, i) => (
            <View key={o.value}>
              {i > 0 && <ListDivider />}
              <ListRow
                title={o.label}
                subtitle={o.hint}
                selected={preference === o.value}
                onPress={() => setPreference(o.value)}
              />
            </View>
          ))}
        </ListSection>

        <ListSection title={t('mobile.settings.language')}>
          {languages.map((o, i) => (
            <View key={o.value}>
              {i > 0 && <ListDivider />}
              <ListRow
                title={o.label}
                selected={i18n.language === o.value}
                onPress={() => setAppLanguage(o.value)}
              />
            </View>
          ))}
        </ListSection>

        <ListSection title={t('mobile.settings.legal')}>
          <ListRow icon={FileText} title={t('mobile.settings.terms_use')} subtitle={t('mobile.settings.terms_use_hint')} onPress={() => router.push('/legal/cgu')} />
          <ListDivider />
          <ListRow icon={ReceiptText} title={t('mobile.settings.terms_sale')} subtitle={t('mobile.settings.terms_sale_hint')} onPress={() => router.push('/legal/cgv')} />
          {SITE_URL && (
            <>
              <ListDivider />
              <ListRow
                icon={LockKeyhole}
                title={t('mobile.settings.privacy')}
                subtitle={t('mobile.settings.privacy_hint')}
                onPress={() => void Linking.openURL(`${SITE_URL}/confidentialite`)}
              />
            </>
          )}
          <ListDivider />
          <ListRow icon={Info} title={t('mobile.settings.legal_notice')} subtitle={t('mobile.settings.legal_notice_hint')} onPress={() => router.push('/legal/mentions')} />
        </ListSection>
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[6] },
}))

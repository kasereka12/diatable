import { View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { isDriverProfileComplete } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { DriverApplication, DriverDocuments, DriverPending } from '@/features/driver/Onboarding'
import { useDriver } from '@/features/driver/useDriver'
import { driverCashQuery, driverRatingQuery } from '@/features/driver/useDriverCash'
import { usePrefetchQueries } from '@/lib/prefetch'
import { RulesView } from '@/features/trust/TrustViews'
import { usePartnerStatus } from '@/features/trust/useTrust'
import { useNotificationsRealtime } from '@/features/notifications/useNotifications'
import { driverColors, SchemeOverride, useColors } from '@/theme'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Button } from '@/ui/Button'
import { Bike, CircleUserRound, History, Wallet } from '@/ui/icons'
import { TAB_SAFE_AREA, tabIcon, useTabScreenOptions } from '@/ui/tabBar'
import { Text } from '@/ui/Text'
import { ScreenLoading } from '@/ui/ScreenLoading'

/**
 * Driver space: signed-in users with profiles.role = 'driver' only. Same
 * steps as the web dashboard: no driver record → application; documents
 * missing → driver file; rules not accepted (current version) → rules;
 * not yet activated by the admin → waiting screen with the checklist
 * (identity, deposit); then the tabs (runs, cash, history, profile).
 * The driver profile cannot also be /profil: two groups resolving to the
 * same URL is a route conflict in Expo Router.
 * Always dark with green actions, like the Uber Driver app (validated
 * 2026-12-16), whatever the appearance chosen for the rest of the app.
 */
export default function DriverLayout() {
  return (
    <SchemeOverride scheme="dark" colors={driverColors}>
      <ScreenStatusBar style="light" />
      <DriverSpace />
    </SchemeOverride>
  )
}

function DriverSpace() {
  const colors = useColors()
  const { t } = useTranslation()
  const tabScreenOptions = useTabScreenOptions()
  const { session, role, roleLoading } = useSession()
  const driver = useDriver()
  const trust = usePartnerStatus('driver', role === 'driver')
  useNotificationsRealtime()
  // Cash (today) and history come with the runs; the profile's month and rating load in the background.
  const active = role === 'driver' && driver.data?.is_active ? driver.data.id : undefined
  usePrefetchQueries(active ? [driverCashQuery(active, 'month'), driverRatingQuery(active)] : [])

  if (!session) return <Redirect href="/connexion" />
  if (roleLoading || (driver.isPending && role === 'driver')) return <ScreenLoading />
  if (role !== 'driver') return <Redirect href="/" />

  if (driver.isError && !driver.data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
        <Text variant="title" align="center">{t('mobile.driver.error')}</Text>
        <Button block={false} label={t('mobile.home.retry')} onPress={() => void driver.refetch()} />
      </View>
    )
  }

  const d = driver.data
  if (!d) return <DriverApplication />
  // Restaurant drivers: the restaurant handles their papers (no file, no deposit, no rules).
  const external = d.type !== 'restaurant'
  if (external && !isDriverProfileComplete(d)) return <DriverDocuments driver={d} />
  if (external && trust.data && !trust.data.terms_accepted) return <RulesView role="driver" version={trust.data.terms_version} gate />
  if (!d.is_active) return <DriverPending driver={d} status={external ? trust.data : null} refreshing={driver.isRefetching} onRefresh={() => void Promise.all([driver.refetch(), trust.refetch()])} />

  return (
    <Tabs screenOptions={tabScreenOptions} safeAreaInsets={TAB_SAFE_AREA}>
      <Tabs.Screen name="courses" options={{ title: t('mobile.driver.tab_runs'), tabBarIcon: tabIcon(Bike) }} />
      <Tabs.Screen name="caisse" options={{ title: t('mobile.driver.tab_cash'), tabBarIcon: tabIcon(Wallet) }} />
      <Tabs.Screen name="historique" options={{ title: t('mobile.driver.tab_history'), tabBarIcon: tabIcon(History) }} />
      <Tabs.Screen name="livreur" options={{ title: t('mobile.tabs.profile'), tabBarIcon: tabIcon(CircleUserRound) }} />
    </Tabs>
  )
}

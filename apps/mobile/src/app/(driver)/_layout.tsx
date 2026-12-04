import { View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { isDriverProfileComplete } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { DriverApplication, DriverDocuments, DriverPending } from '@/features/driver/Onboarding'
import { useDriver } from '@/features/driver/useDriver'
import { useNotificationsRealtime } from '@/features/notifications/useNotifications'
import { useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Bike, CircleUserRound, History, Wallet } from '@/ui/icons'
import { tabIcon, useTabScreenOptions } from '@/ui/tabBar'
import { Text } from '@/ui/Text'

/**
 * Driver space: signed-in users with profiles.role = 'driver' only. Same
 * steps as the web dashboard: no driver record → application; documents
 * missing → driver file; not yet activated by the admin → waiting screen;
 * then the tabs (runs, cash, history, profile).
 * The driver profile cannot also be /profil: two groups resolving to the
 * same URL is a route conflict in Expo Router.
 */
export default function DriverLayout() {
  const colors = useColors()
  const { t } = useTranslation()
  const tabScreenOptions = useTabScreenOptions()
  const { session, role, roleLoading } = useSession()
  const driver = useDriver()
  useNotificationsRealtime()

  if (!session) return <Redirect href="/connexion" />
  if (roleLoading || (driver.isPending && role === 'driver')) return <View style={{ flex: 1, backgroundColor: colors.background }} />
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
  if (!isDriverProfileComplete(d)) return <DriverDocuments driver={d} />
  if (!d.is_active) return <DriverPending driver={d} refreshing={driver.isRefetching} onRefresh={() => void driver.refetch()} />

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="courses" options={{ title: t('mobile.driver.tab_runs'), tabBarIcon: tabIcon(Bike) }} />
      <Tabs.Screen name="caisse" options={{ title: t('mobile.driver.tab_cash'), tabBarIcon: tabIcon(Wallet) }} />
      <Tabs.Screen name="historique" options={{ title: t('mobile.driver.tab_history'), tabBarIcon: tabIcon(History) }} />
      <Tabs.Screen name="livreur" options={{ title: t('mobile.tabs.profile'), tabBarIcon: tabIcon(CircleUserRound) }} />
    </Tabs>
  )
}

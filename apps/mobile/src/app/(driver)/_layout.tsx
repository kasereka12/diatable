import { View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { useColors } from '@/theme'
import { Bike, CircleUserRound } from '@/ui/icons'
import { tabIcon, useTabScreenOptions } from '@/ui/tabBar'

/**
 * Driver space: signed-in users with profiles.role = 'driver' only.
 * Routes: /courses and /livreur (the driver's profile tab). The driver
 * profile cannot also be /profil: two groups resolving to the same URL is a
 * route conflict in Expo Router.
 */
export default function DriverLayout() {
  const colors = useColors()
  const { t } = useTranslation()
  const tabScreenOptions = useTabScreenOptions()
  const { session, role, roleLoading } = useSession()

  if (!session) return <Redirect href="/connexion" />
  if (roleLoading) return <View style={{ flex: 1, backgroundColor: colors.background }} />
  if (role !== 'driver') return <Redirect href="/" />

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="courses" options={{ title: t('mobile.tabs.runs'), tabBarIcon: tabIcon(Bike) }} />
      <Tabs.Screen name="livreur" options={{ title: t('mobile.tabs.profile'), tabBarIcon: tabIcon(CircleUserRound) }} />
    </Tabs>
  )
}

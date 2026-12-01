import { View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { useColors } from '@/theme'
import { CircleUserRound, House, ReceiptText } from '@/ui/icons'
import { tabIcon, useTabScreenOptions } from '@/ui/tabBar'

/**
 * Client space. Open without an account (Home lists the tables publicly);
 * Orders and Profile invite signed-out users to sign in. A signed-in driver
 * is sent to the driver space; a new phone account without a name is asked
 * for one first.
 */
export default function ClientLayout() {
  const colors = useColors()
  const { t } = useTranslation()
  const tabScreenOptions = useTabScreenOptions()
  const { role, roleLoading, profile } = useSession()

  if (roleLoading) return <View style={{ flex: 1, backgroundColor: colors.background }} />
  if (role === 'driver') return <Redirect href="/courses" />
  if (profile && !profile.full_name?.trim()) return <Redirect href="/bienvenue" />

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: t('mobile.tabs.home'), tabBarIcon: tabIcon(House) }} />
      <Tabs.Screen name="commandes" options={{ title: t('mobile.tabs.orders'), tabBarIcon: tabIcon(ReceiptText) }} />
      <Tabs.Screen name="profil" options={{ title: t('mobile.tabs.profile'), tabBarIcon: tabIcon(CircleUserRound) }} />
    </Tabs>
  )
}

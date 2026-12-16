import { Redirect, router, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { conversationsQuery, useInboxRealtime, useUnreadMessages } from '@/features/messaging/useMessaging'
import { useNotificationsRealtime } from '@/features/notifications/useNotifications'
import { fonts, useColors } from '@/theme'
import { CircleUserRound, House, MessageCircle, ReceiptText } from '@/ui/icons'
import { TAB_SAFE_AREA, tabIcon, useTabScreenOptions } from '@/ui/tabBar'
import { ClientTabBar } from '@/ui/ClientTabBar'
import { useEffect } from 'react'
import { useOrigin } from '@/features/origin/useOrigin'
import { addressesQuery } from '@/features/addresses/useAddresses'
import { favoriteIdsQuery } from '@/features/favorites/useFavorites'
import { myOrdersQuery } from '@/features/orders/useMyOrders'
import { usePrefetchQueries } from '@/lib/prefetch'
import { ScreenLoading } from '@/ui/ScreenLoading'

/**
 * Client space. Open without an account (Home lists the tables publicly);
 * the Orders and Messages tabs only appear once signed in. A signed-in driver
 * is sent to the driver space, a vendor to the vendor space; a new phone account without a name is asked
 * for one first.
 */
export default function ClientLayout() {
  const colors = useColors()
  const { t } = useTranslation()
  const tabScreenOptions = useTabScreenOptions()
  const { session, role, roleLoading, profile } = useSession()
  // New messages refresh the inbox and the badge, wherever the user is in the tabs.
  useInboxRealtime()
  useNotificationsRealtime()
  const unread = useUnreadMessages()
  const origin = useOrigin()
  // The other tabs (orders, messages, profile) load in the background once Home is shown.
  const userId = !roleLoading && role !== 'driver' && role !== 'vendor' ? session?.user.id : undefined
  usePrefetchQueries(userId ? [myOrdersQuery(userId), conversationsQuery(userId), addressesQuery(userId), favoriteIdsQuery(userId)] : [])
  // "Vous venez d'où ?" once, at first launch (answer kept on the device).
  useEffect(() => {
    if (origin.ready && !origin.asked && !roleLoading && role !== 'driver' && role !== 'vendor') router.push('/origine')
  }, [origin.ready, origin.asked, roleLoading, role])

  if (roleLoading) return <ScreenLoading />
  if (role === 'driver') return <Redirect href="/courses" />
  if (role === 'vendor') return <Redirect href="/vendeur" />
  if (profile && !profile.full_name?.trim()) return <Redirect href="/bienvenue" />

  return (
    <Tabs screenOptions={tabScreenOptions} safeAreaInsets={TAB_SAFE_AREA} tabBar={props => <ClientTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: t('mobile.tabs.home'), tabBarIcon: tabIcon(House) }} />
      {/* Orders only exist for a signed-in customer: the tab is hidden otherwise. */}
      <Tabs.Screen name="commandes" options={{ title: t('mobile.tabs.orders'), tabBarIcon: tabIcon(ReceiptText), href: session ? undefined : null }} />
      <Tabs.Screen
        name="messages"
        options={{
          title: t('mobile.tabs.messages'),
          tabBarIcon: tabIcon(MessageCircle),
          href: session ? undefined : null,
          tabBarBadge: unread.total > 0 ? (unread.total > 99 ? '99+' : unread.total) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.onAccent, fontFamily: fonts.bold, fontSize: 11 },
        }}
      />
      <Tabs.Screen name="profil" options={{ title: t('mobile.tabs.profile'), tabBarIcon: tabIcon(CircleUserRound) }} />
    </Tabs>
  )
}

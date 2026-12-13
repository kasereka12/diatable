import { useMemo, useState } from 'react'
import { Linking, View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { signOut } from '@/auth/signIn'
import { SITE_URL } from '@/lib/env'
import { useSession } from '@/auth/SessionProvider'
import { useNotificationsRealtime } from '@/features/notifications/useNotifications'
import { useMyRestaurants, useVendorOrders, vendorMenuQuery, vendorPlanQuery, VendorContext } from '@/features/vendor/useVendor'
import { usePrefetchQueries } from '@/lib/prefetch'
import { RulesView } from '@/features/trust/TrustViews'
import { usePartnerStatus } from '@/features/trust/useTrust'
import { fonts, layout, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { ReceiptText, Store, UtensilsCrossed } from '@/ui/icons'
import { TAB_SAFE_AREA, tabIcon, useTabScreenOptions } from '@/ui/tabBar'
import { Text } from '@/ui/Text'
import { ScreenLoading } from '@/ui/ScreenLoading'

/**
 * Vendor space: signed-in users with profiles.role = 'vendor'. Orders of the
 * day with their progress, dish availability and the open / closed switch.
 * Everything else (menu editing, payouts, statistics) stays on the web
 * dashboard. A vendor without a table yet is sent to the web to create it.
 */
export default function VendorLayout() {
  const colors = useColors()
  const { t } = useTranslation()
  const tabScreenOptions = useTabScreenOptions()
  const { session, role, roleLoading } = useSession()
  const restaurants = useMyRestaurants()
  const [selected, setSelected] = useState<string | null>(null)
  useNotificationsRealtime()

  const list = useMemo(() => restaurants.data ?? [], [restaurants.data])
  const restaurant = list.find(r => r.id === selected) ?? list[0]
  const orders = useVendorOrders(restaurant?.id)
  const pending = orders.data?.active.filter(o => o.status === 'pending').length ?? 0
  // Home cooks accept the quality rules (current version) when they log in.
  const isHomecook = list.some(r => r.type === 'homecook')
  const trust = usePartnerStatus('homecook', isHomecook)
  // The Carte tab loads in the background while the vendor is on the orders.
  usePrefetchQueries(restaurant && role === 'vendor' ? [vendorMenuQuery(restaurant.id), vendorPlanQuery(session?.user.id)] : [])

  if (!session) return <Redirect href="/connexion" />
  if (roleLoading || restaurants.isPending) return <ScreenLoading />
  if (role !== 'vendor') return <Redirect href="/" />

  if (!restaurant) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: space[4], paddingHorizontal: layout.gutter }}>
        <Text variant="title" align="center">{restaurants.isError ? t('mobile.vendor.error') : t('mobile.vendor.no_table')}</Text>
        {!restaurants.isError && <Text variant="body" color="inkSecondary" align="center">{t('mobile.vendor.no_table_body')}</Text>}
        {restaurants.isError
          ? <Button block={false} label={t('mobile.home.retry')} onPress={() => void restaurants.refetch()} />
          : SITE_URL && <Button block={false} label={t('mobile.vendor.open_web')} onPress={() => void Linking.openURL(`${SITE_URL}/tableau-de-bord`)} />}
        <Button block={false} variant="quiet" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
      </View>
    )
  }

  if (isHomecook && trust.data && !trust.data.terms_accepted) return <RulesView role="homecook" version={trust.data.terms_version} gate />

  return (
    <VendorContext.Provider value={{ restaurant, restaurants: list, select: setSelected }}>
      <Tabs screenOptions={tabScreenOptions} safeAreaInsets={TAB_SAFE_AREA}>
        <Tabs.Screen
          name="vendeur"
          options={{
            title: t('mobile.vendor.tab_orders'),
            tabBarIcon: tabIcon(ReceiptText),
            tabBarBadge: pending > 0 ? pending : undefined,
            tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.onAccent, fontFamily: fonts.bold, fontSize: 11 },
          }}
        />
        <Tabs.Screen name="carte" options={{ title: t('mobile.vendor.tab_menu'), tabBarIcon: tabIcon(UtensilsCrossed) }} />
        <Tabs.Screen name="ma-table" options={{ title: t('mobile.vendor.tab_table'), tabBarIcon: tabIcon(Store) }} />
      </Tabs>
    </VendorContext.Provider>
  )
}


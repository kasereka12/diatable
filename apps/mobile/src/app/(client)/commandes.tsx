import { useState } from 'react'
import { ActivityIndicator, Alert, RefreshControl, ScrollView, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { fetchOrder, type MyOrder } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { LiveOrderCard, PastOrderRow } from '@/features/orders/OrderCards'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { useReorder } from '@/features/orders/useReorder'
import { supabase } from '@/lib/supabase'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { layout, makeStyles, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { ReceiptText } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

/**
 * Orders (signed-in only; the tab is hidden otherwise): the orders in
 * progress as dark cards (time, progress, hand-over code), then the past
 * ones with "Order again". Ongoing orders refresh by themselves every 30 s.
 */
export default function OrdersScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const orders = useMyOrders()
  const pull = usePullRefresh(orders.refetch)
  const reorder = useReorder()
  const [reorderingId, setReorderingId] = useState<string | null>(null)

  // The tab is hidden when signed out; this covers a deep link or a sign-out on this screen.
  if (!session) return <Redirect href="/" />

  const open = (o: MyOrder) => router.push({ pathname: '/commande/[id]', params: { id: o.id } })
  const again = async (o: MyOrder) => {
    setReorderingId(o.id)
    try {
      const detail = await fetchOrder(supabase, o.id)
      if (detail) reorder.mutate(detail)
    } catch {
      Alert.alert(t('mobile.orders.reorder'), t('mobile.orders.reorder_error'))
    } finally {
      setReorderingId(null)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <Text variant="display" accessibilityRole="header">{t('mobile.orders.title')}</Text>

        {orders.isPending ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : orders.isError && !orders.data ? (
          <View style={styles.empty}>
            <Text variant="title" align="center">{t('mobile.orders.error')}</Text>
            <Button block={false} label={t('mobile.orders.retry')} onPress={() => void orders.refetch()} />
          </View>
        ) : orders.active.length === 0 && orders.history.length === 0 ? (
          <Reveal style={styles.empty}>
            <View style={styles.badge}><Icon icon={ReceiptText} size="lg" color="inkSecondary" /></View>
            <Text variant="title" align="center">{t('mobile.orders.empty_history_title')}</Text>
            <Text variant="body" color="inkMuted" align="center">{t('mobile.orders.empty_active_body')}</Text>
            <Button block={false} label={t('mobile.orders.order_tables')} onPress={() => router.navigate('/')} />
          </Reveal>
        ) : (
          <>
            {orders.active.map((o, i) => (
              <Reveal key={o.id} index={i}>
                <LiveOrderCard order={o} onPress={() => open(o)} />
              </Reveal>
            ))}
            {orders.history.length > 0 && (
              <View>
                <Text variant="label" color="inkMuted" style={styles.sectionTitle}>{t('mobile.orders.past_title')}</Text>
                {orders.history.map((o, i) => (
                  <Reveal key={o.id} index={orders.active.length + i}>
                    <PastOrderRow order={o} onPress={() => open(o)} onReorder={() => void again(o)} reordering={reorderingId === o.id || reorder.isPending} />
                  </Reveal>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4], flexGrow: 1 },
  loading: { marginTop: space[10] },
  sectionTitle: { marginTop: space[2], marginBottom: space[1] },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

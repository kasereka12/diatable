import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { MyOrder } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { OrderCard } from '@/features/orders/OrderCard'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { ReceiptText } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

type Section = 'active' | 'history'

/**
 * Orders (signed-in only; the tab is hidden otherwise): "Ongoing" and
 * "History". Ongoing orders refresh by themselves every 30 s.
 */
export default function OrdersScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const orders = useMyOrders()
  const pull = usePullRefresh(orders.refetch)
  const [section, setSection] = useState<Section>('active')

  // The tab is hidden when signed out; this covers a deep link or a sign-out on this screen.
  if (!session) return <Redirect href="/" />

  const list: MyOrder[] = section === 'active' ? orders.active : orders.history

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">{t('mobile.orders.title')}</Text>
        {/* Pills, the active one black (Uber Eats-style). */}
        <View style={styles.chips} accessibilityRole="tablist">
          {([
            { value: 'active' as const, label: orders.active.length ? `${t('mobile.orders.active')} · ${orders.active.length}` : t('mobile.orders.active') },
            { value: 'history' as const, label: t('mobile.orders.history') },
          ]).map(c => {
            const on = section === c.value
            return (
              <Pressable key={c.value} onPress={() => setSection(c.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
                <Text variant="label" color={on ? 'onAction' : 'ink'}>{c.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {orders.isPending ? (
        <ActivityIndicator color={colors.ink} style={styles.loading} />
      ) : orders.isError && !orders.data ? (
        <View style={styles.empty}>
          <Text variant="title" align="center">{t('mobile.orders.error')}</Text>
          <Button block={false} label={t('mobile.orders.retry')} onPress={() => void orders.refetch()} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={o => o.id}
          renderItem={({ item }) => <OrderCard order={item} onPress={() => router.push({ pathname: '/commande/[id]', params: { id: item.id } })} />}
          ItemSeparatorComponent={section === 'active' ? () => <View style={styles.gap} /> : undefined}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.ink} colors={[colors.ink]} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.badge}><Icon icon={ReceiptText} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">
                {section === 'active' ? t('mobile.orders.empty_active_title') : t('mobile.orders.empty_history_title')}
              </Text>
              <Text variant="body" color="inkMuted" align="center">
                {section === 'active' ? t('mobile.orders.empty_active_body') : t('mobile.orders.empty_history_body')}
              </Text>
              {section === 'active' && <Button block={false} label={t('mobile.orders.order_tables')} onPress={() => router.navigate('/')} />}
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[2], gap: space[3] },
  chips: { flexDirection: 'row', gap: space[2] },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.action },
  loading: { marginTop: space[10] },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[2], paddingBottom: space[10], flexGrow: 1 },
  gap: { height: space[3] },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

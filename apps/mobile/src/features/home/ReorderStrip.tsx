import { useMemo, useState } from 'react'
import { Alert, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { fetchOrder, type MyOrder } from '@diatable/core'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { useReorder } from '@/features/orders/useReorder'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { tapFeedback } from '@/lib/haptics'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Plus } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

/**
 * "Encore faim ?": the last delivered order of each table (latest first),
 * back in the cart with one tap. Hidden when there is nothing to reorder.
 */
export function ReorderStrip() {
  const styles = useStyles()
  const { t } = useTranslation()
  const orders = useMyOrders()
  const reorder = useReorder()
  const [busy, setBusy] = useState<string | null>(null)

  const last = useMemo(() => {
    const seen = new Set<string>()
    const out: MyOrder[] = []
    for (const o of orders.data ?? []) {
      const key = o.restaurant_id ?? ''
      if (o.status !== 'delivered' || !key || seen.has(key)) continue
      seen.add(key)
      out.push(o)
      if (out.length === 5) break
    }
    return out
  }, [orders.data])

  if (last.length === 0) return null

  const again = async (o: MyOrder) => {
    tapFeedback()
    setBusy(o.id)
    try {
      const detail = await fetchOrder(supabase, o.id)
      if (detail) reorder.mutate(detail)
    } catch {
      Alert.alert(t('mobile.orders.reorder'), t('mobile.orders.reorder_error'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text variant="title">{t('mobile.home.again_title')}</Text>
        <Text variant="caption" color="inkMuted">{t('mobile.home.again_hint')}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {last.map((o, i) => {
          const first = o.order_items?.[0]
          const more = (o.order_items?.length ?? 0) - 1
          const name = o.restaurants?.name?.trim() ?? '—'
          return (
            <Reveal key={o.id} index={i}>
              <Pressable
                onPress={() => void again(o)}
                disabled={busy === o.id || reorder.isPending}
                accessibilityRole="button"
                accessibilityLabel={t('mobile.orders.reorder_a11y', { name })}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <RestaurantPhoto uri={o.restaurants?.image_url ?? null} name={name} style={styles.photo} initialSize={18} />
                <View style={styles.text}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {first ? `${first.name}${first.quantity > 1 ? ` × ${first.quantity}` : ''}` : name}{more > 0 ? ` +${more}` : ''}
                  </Text>
                  <Text variant="caption" color="inkMuted" numberOfLines={1}>{name} · {o.total} MAD</Text>
                </View>
                <View style={styles.plus}><Icon icon={Plus} size="sm" color="onPhoto" /></View>
              </Pressable>
            </Reveal>
          )
        })}
      </ScrollView>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { gap: space[3], marginTop: space[5] },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: layout.gutter },
  rail: { gap: space[3], paddingHorizontal: layout.gutter },
  card: { width: 260, flexDirection: 'row', alignItems: 'center', gap: space[3], borderWidth: 1, borderColor: colors.line, borderRadius: radii.lg + 2, padding: space[2] + 2 },
  pressed: { backgroundColor: colors.surfacePressed },
  photo: { width: 56, height: 56, borderRadius: radii.md },
  text: { flex: 1, gap: 2 },
  plus: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center' },
}))

import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { byProximity, driverIsFree, MAX_ACTIVE_RUNS, type AssignableDriver } from '@diatable/core'
import { makeStyles, radii, space } from '@/theme'
import { BottomSheet } from '@/ui/BottomSheet'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bike, Check } from '@/ui/icons'
import { SkeletonBlock, useSkeletonPulse } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'
import { showToast } from '@/ui/Toast'
import { useAssignableDrivers, useAssignDriver, useAutoAssign } from './useVendor'

/**
 * Bottom sheet to give a delivery run to a driver, like the web dashboard:
 * "Find a driver" (own nearest driver, else offers to the nearest external
 * ones), or a manual choice among the restaurant's OWN drivers only (those
 * it created; DiaTable drivers are reached only through the automatic
 * assignment, enforced by migration 20261230), or removing the driver.
 */
export function AssignDriverSheet({ order, restaurantId, onClose }: {
  order: { id: string; driver_id: string | null; driver_name: string | null } | null
  restaurantId: string
  onClose: () => void
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  const drivers = useAssignableDrivers(restaurantId, !!order)
  const assign = useAssignDriver(restaurantId)
  const auto = useAutoAssign(restaurantId)
  const busy = assign.isPending || auto.isPending
  const pulse = useSkeletonPulse()
  // Own drivers exist but none is free: the restaurant chooses (below).
  // Kept per order, so another order's sheet starts on the usual button.
  const [unavailable, setUnavailable] = useState<{ orderId: string; names: string[] } | null>(null)
  const ownUnavailable = unavailable && unavailable.orderId === order?.id ? unavailable.names : null

  // Manual choice: the restaurant's own drivers only.
  const list = byProximity((drivers.data ?? []).filter(d => d.type === 'restaurant' && d.restaurant_id === restaurantId))
  const free = list.filter(driverIsFree)
  const others = list.filter(d => !driverIsFree(d))
  const current = order?.driver_id ?? null
  // Current driver from DiaTable (took the run through an offer): not in the list.
  const currentExternal = current && !list.some(d => d.id === current) ? order?.driver_name ?? null : null

  const fail = (e: unknown) => {
    const msg = e instanceof Error ? e.message : ''
    showToast({ text: msg.includes('own_driver_only') ? t('mobile.assign.own_only') : msg.includes('driver_full') ? t('mobile.assign.full_error') : t('mobile.assign.error') })
  }

  const runAuto = (allowExternal = false) => {
    if (!order) return
    auto.mutate({ orderId: order.id, allowExternal }, {
      onSuccess: r => {
        if (r.method === 'restaurant') { showToast({ text: t('mobile.assign.auto_done', { name: r.driver.full_name }) }); onClose() }
        else if (r.method === 'external_offer') { showToast({ text: t('mobile.assign.offered', { count: r.offered }) }); onClose() }
        else if (r.method === 'own_unavailable') setUnavailable({ orderId: order.id, names: r.drivers.map(d => d.full_name) })
        else showToast({ text: t('mobile.assign.none') })
      },
      onError: fail,
    })
  }

  const pick = (d: AssignableDriver | null) => {
    if (!order) return
    assign.mutate({ orderId: order.id, driver: d }, {
      onSuccess: () => {
        showToast({ text: d ? t('mobile.assign.assigned', { name: d.full_name }) : t('mobile.assign.removed') })
        onClose()
      },
      onError: fail,
    })
  }

  const row = (d: AssignableDriver) => {
    const isCurrent = d.id === current
    const full = (d.active_runs ?? 0) >= MAX_ACTIVE_RUNS
    const canPick = !busy && !isCurrent && !full && !d.is_suspended
    const details = [
      d.vehicle_type ? t(`mobile.driver.vehicle_${d.vehicle_type}`) : null,
      d.distance_km != null ? t('mobile.assign.km', { km: d.distance_km.toFixed(1) }) : null,
      t('mobile.assign.runs', { count: d.active_runs ?? 0, max: MAX_ACTIVE_RUNS }),
    ].filter(Boolean).join(' · ')
    return (
      <Pressable
        key={d.id}
        onPress={() => canPick && pick(d)}
        disabled={!canPick}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canPick, selected: isCurrent }}
        accessibilityLabel={`${d.full_name}, ${details}`}
        style={({ pressed }) => [styles.driver, isCurrent && styles.driverCurrent, pressed && styles.pressed, !canPick && !isCurrent && styles.dim]}
      >
        <View style={[styles.avatar, driverIsFree(d) && styles.avatarFree]}>
          <Text variant="bodyStrong" color={driverIsFree(d) ? 'success' : 'inkMuted'}>{d.full_name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1}>{d.full_name}</Text>
          <Text variant="caption" color="inkMuted" numberOfLines={1}>{details}</Text>
        </View>
        {isCurrent
          ? <Icon icon={Check} size="md" color="accent" />
          : <Text variant="label" color={canPick ? 'accent' : 'inkMuted'}>{full ? t('mobile.assign.full') : t('mobile.assign.choose')}</Text>}
      </Pressable>
    )
  }

  return (
    <BottomSheet visible={!!order} title={t('mobile.assign.title')} subtitle={order ? `#${order.id.slice(0, 8).toUpperCase()}` : undefined} onClose={onClose}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {!current && (
          <View style={styles.autoBlock}>
            {ownUnavailable ? (
              <View style={styles.notice}>
                <Text variant="bodyStrong">{t('mobile.assign.own_unavailable_title')}</Text>
                <Text variant="meta" color="inkSecondary">{t('mobile.assign.own_unavailable_body', { names: ownUnavailable.join(', ') })}</Text>
                <Button variant="secondary" label={t('mobile.assign.offer_diatable')} loading={auto.isPending} disabled={busy} onPress={() => runAuto(true)} />
              </View>
            ) : (
              <>
                <Button label={t('mobile.assign.auto')} icon={Bike} loading={auto.isPending} disabled={busy || drivers.isPending} onPress={() => runAuto()} />
                <Text variant="caption" color="inkMuted" align="center">{t('mobile.assign.auto_hint')}</Text>
              </>
            )}
          </View>
        )}

        {currentExternal && (
          <View style={[styles.driver, styles.driverCurrent]}>
            <Icon icon={Bike} size="md" color="accent" />
            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={1}>{currentExternal}</Text>
              <Text variant="caption" color="inkMuted">{t('mobile.assign.current_external')}</Text>
            </View>
          </View>
        )}

        <Text variant="title">{t('mobile.assign.own_title')}</Text>

        {drivers.isPending ? (
          <View style={styles.list}>{[0, 1, 2].map(i => <SkeletonBlock key={i} height={64} radius={radii.md} opacity={pulse} />)}</View>
        ) : drivers.isError ? (
          <View style={styles.center}>
            <Text variant="body" color="inkMuted" align="center">{t('mobile.assign.load_error')}</Text>
            <Button block={false} variant="secondary" label={t('mobile.home.retry')} onPress={() => void drivers.refetch()} />
          </View>
        ) : list.length === 0 ? (
          <View style={styles.center}>
            <Icon icon={Bike} size="lg" color="inkMuted" />
            <Text variant="bodyStrong" align="center">{t('mobile.assign.empty')}</Text>
            <Text variant="meta" color="inkMuted" align="center">{t('mobile.assign.empty_body')}</Text>
          </View>
        ) : (
          <>
            {free.length > 0 && (
              <View style={styles.list}>
                <Text variant="label" color="success">{t('mobile.assign.free', { count: free.length })}</Text>
                {free.map(row)}
              </View>
            )}
            {others.length > 0 && (
              <View style={styles.list}>
                <Text variant="label" color="inkMuted">{t('mobile.assign.busy', { count: others.length })}</Text>
                {others.map(row)}
              </View>
            )}
          </>
        )}

        {current && (
          <Button variant="quiet" label={t('mobile.assign.remove')} loading={assign.isPending && assign.variables?.driver === null} disabled={busy} onPress={() => pick(null)} />
        )}
      </ScrollView>
    </BottomSheet>
  )
}

const useStyles = makeStyles(colors => ({
  scroll: { maxHeight: 520 },
  content: { gap: space[4], paddingBottom: space[2] },
  autoBlock: { gap: space[2] },
  notice: { gap: space[2], padding: space[4], borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.background },
  list: { gap: space[2] },
  center: { alignItems: 'center', gap: space[2], paddingVertical: space[5] },
  driver: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radii.md, backgroundColor: colors.surface },
  driverCurrent: { borderWidth: 1.5, borderColor: colors.accent },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  avatarFree: { backgroundColor: colors.background, borderWidth: 1.5, borderColor: colors.success },
  flex: { flex: 1 },
  dim: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
}))

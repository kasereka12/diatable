import { useState } from 'react'
import { Alert, RefreshControl, ScrollView, View } from 'react-native'
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { requestDepositRefund } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { roleParam, useDepositHistory, usePartnerStatus, useRefreshPartner } from '@/features/trust/useTrust'
import { supabase } from '@/lib/supabase'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { showToast } from '@/ui/Toast'
import { DriverTheme } from '@/ui/DriverTheme'

/** "Ma caution": balance against the required amount, history (deposits, retentions), top-up, refund request. */
export default function MyDepositScreen() {
  // Dark driver theme unless a home cook is filling the file.
  return <DriverTheme on={useLocalSearchParams<{ role?: string }>().role !== 'homecook'}><MyDepositScreenBody /></DriverTheme>
}

function MyDepositScreenBody() {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const { session } = useSession()
  const role = roleParam(useLocalSearchParams<{ role?: string }>().role)
  const status = usePartnerStatus(role)
  const history = useDepositHistory(role)
  const refresh = useRefreshPartner()
  const [busy, setBusy] = useState(false)
  const pull = usePullRefresh(() => Promise.all([status.refetch(), history.refetch()]))

  if (!session) return <Redirect href="/connexion" />
  const s = status.data
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })
  const refundOpen = history.data?.refunds.some(r => r.status === 'requested')
  const pct = s && s.deposit_required > 0 ? Math.min(1, s.deposit_balance / s.deposit_required) : 0
  const minPct = s && s.deposit_required > 0 ? s.deposit_min / s.deposit_required : 0

  const askRefund = () => {
    Alert.alert(t('mobile.trust.refund_title'), t(`mobile.trust.refund_body_${role}`), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('mobile.trust.refund_confirm'), style: 'destructive', onPress: () => {
          setBusy(true)
          void requestDepositRefund(supabase, session.user.id, role)
            .then(() => Promise.all([refresh(), history.refetch()]))
            .then(() => showToast({ text: t('mobile.trust.refund_sent') }))
            .catch(() => showToast({ text: t('mobile.trust.error') }))
            .finally(() => setBusy(false))
        },
      },
    ])
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.trust.my_deposit')} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} />}>
        {s && (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text variant="display" tabular>{formatMad(s.deposit_balance, i18n.language)}</Text>
              <Text variant="meta" color="inkMuted">{t('mobile.trust.of_amount', { amount: formatMad(s.deposit_required, i18n.language) })}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${pct * 100}%` }, s.deposit_balance < s.deposit_min && styles.fillLow]} />
              <View style={[styles.mark, { left: `${minPct * 100}%` }]} />
            </View>
            <Text variant="meta" color="inkSecondary">{t('mobile.trust.minimum', { amount: formatMad(s.deposit_min, i18n.language) })}</Text>
          </View>
        )}

        <Text variant="bodyStrong">{t('mobile.trust.history')}</Text>
        <View style={styles.list}>
          {(history.data?.deposits ?? []).filter(d => d.status === 'pending').map(d => (
            <View key={d.id} style={styles.item}>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t('mobile.trust.move_pending')}</Text>
                <Text variant="meta" color="inkMuted">{date(d.created_at)} · {t('mobile.trust.ref', { ref: d.reference })}</Text>
              </View>
              <Text variant="bodyStrong" color="inkMuted" tabular>{formatMad(d.amount, i18n.language)}</Text>
            </View>
          ))}
          {(history.data?.movements ?? []).map(m => (
            <View key={m.id} style={styles.item}>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(`mobile.trust.move_${m.kind}`)}{m.kind === 'retention' && m.reason ? ` · ${m.reason}` : ''}</Text>
                <Text variant="meta" color="inkMuted">{date(m.created_at)}{m.kind !== 'retention' && m.reason ? ` · ${m.reason}` : ''}</Text>
              </View>
              <Text variant="bodyStrong" color={m.amount >= 0 ? 'success' : 'danger'} tabular>
                {m.amount >= 0 ? '+' : '−'}{formatMad(Math.abs(Number(m.amount)), i18n.language)}
              </Text>
            </View>
          ))}
          {history.data && !history.data.movements.length && !history.data.deposits.some(d => d.status === 'pending') && (
            <Text variant="meta" color="inkMuted">{t('mobile.trust.history_empty')}</Text>
          )}
        </View>

        <View style={styles.actions}>
          <Button variant="secondary" label={t('mobile.trust.top_up')} onPress={() => router.push(`/activation/caution?role=${role}` as Href)} />
          {s && s.deposit_balance > 0 && (
            refundOpen
              ? <Text variant="meta" color="accent" align="center">{t('mobile.trust.refund_open')}</Text>
              : <Button variant="quiet" label={t('mobile.trust.refund')} loading={busy} onPress={askRefund} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function formatMad(n: number, language: string): string {
  return `${Number(n).toFixed(2).replace('.', language === 'fr' ? ',' : '.')} MAD`
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[4] },
  card: { gap: space[3], padding: space[5], borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.elevated },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space[2] },
  track: { height: 10, borderRadius: radii.pill, backgroundColor: colors.surface },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.success },
  fillLow: { backgroundColor: colors.danger },
  mark: { position: 'absolute', top: -4, width: 2, height: 18, backgroundColor: colors.ink },
  list: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space[4] },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  actions: { gap: space[2] },
}))

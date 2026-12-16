import { RefreshControl, ScrollView, View } from 'react-native'
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { isDriverProfileComplete } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useDriver } from '@/features/driver/useDriver'
import { ActivationChecklist } from '@/features/trust/TrustViews'
import { roleParam, usePartnerStatus } from '@/features/trust/useTrust'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { layout, makeStyles, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { DriverTheme } from '@/ui/DriverTheme'

/** "Activer mon compte": the partner's checklist (identity, vehicle, deposit, rules). */
export default function ActivationScreen() {
  // Dark driver theme unless a home cook is filling the file.
  return <DriverTheme on={useLocalSearchParams<{ role?: string }>().role !== 'homecook'}><ActivationScreenBody /></DriverTheme>
}

function ActivationScreenBody() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { session } = useSession()
  const role = roleParam(useLocalSearchParams<{ role?: string }>().role)
  const status = usePartnerStatus(role)
  const driver = useDriver()
  const pull = usePullRefresh(() => Promise.all([status.refetch(), driver.refetch()]))

  if (!session) return <Redirect href="/connexion" />
  const s = status.data
  const d = role === 'driver' ? driver.data : null

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.trust.title')} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} />}>
        <Text variant="body" color="inkSecondary">{t(`mobile.trust.intro_${role}`)}</Text>
        {status.isPending ? null : !s ? (
          <Text variant="body" color="inkMuted">{status.isError ? t('mobile.trust.error') : t('mobile.trust.unavailable')}</Text>
        ) : (
          <ActivationChecklist role={role} status={s} vehicleSent={!!d && isDriverProfileComplete(d)} vehicleValidated={!!d?.is_active} />
        )}
        {s && (s.deposit_balance > 0 || s.deposit_pending) && (
          <View style={styles.more}>
            <Button variant="secondary" label={t('mobile.trust.my_deposit')} onPress={() => router.push(`/ma-caution?role=${role}` as Href)} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[4] },
  more: { marginTop: space[2] },
}))

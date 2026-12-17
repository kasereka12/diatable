import { useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { queryKeys, type DriverRun, type VendorOrder } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useDriver } from '@/features/driver/useDriver'
import { useConfirmDelivery } from '@/features/driver/useDriverCash'
import { useVendorConfirmDelivery, vendorKeys } from '@/features/vendor/useVendor'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { LockKeyhole } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { goBack } from '@/lib/navigation'
import { withReason } from '@/lib/errorText'
import { DriverTheme } from '@/ui/DriverTheme'

const LENGTH = 4

/**
 * The driver closes a run: the customer reads out the 4-digit code shown in
 * their order, the driver types it. Wrong codes say how many tries are left;
 * after 5 the run is locked and the admins are told. With ?as=vendor&r=<restaurant>
 * the restaurant does the same for its order (its driver has no app, or forgot).
 */
export default function HandOverScreen() {
  // Dark driver theme unless the restaurant is closing the order.
  return <DriverTheme on={useLocalSearchParams<{ as?: string }>().as !== 'vendor'}><HandOverScreenBody /></DriverTheme>
}

function HandOverScreenBody() {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const { id, as, r } = useLocalSearchParams<{ id: string; as?: string; r?: string }>()
  const asVendor = as === 'vendor'
  const { session } = useSession()
  const driver = useDriver()
  const queryClient = useQueryClient()
  const driverConfirm = useConfirmDelivery(driver.data?.id)
  const vendorConfirm = useVendorConfirmDelivery(r)
  const confirm = asVendor ? vendorConfirm : driverConfirm
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)

  if (!session) return <Redirect href="/connexion" />

  const runs = asVendor
    ? queryClient.getQueryData<{ active: VendorOrder[] }>(vendorKeys.orders(r))
    : queryClient.getQueryData<{ active: DriverRun[] }>(queryKeys.driverRuns(driver.data?.id))
  const run = (runs?.active as (DriverRun | VendorOrder)[] | undefined)?.find(o => o.id === id)
  const amount = run ? `${Number(run.total).toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD` : null

  const submit = () => {
    if (code.length !== LENGTH || !id) return
    setMessage(null)
    confirm.mutate({ orderId: id, code }, {
      onSuccess: res => {
        if (res.result === 'ok') { goBack(); return }
        setCode('')
        if (res.result === 'not_first') { setMessage(t('mobile.driver.not_first')); return }
        if (res.result === 'locked') { setLocked(true); setMessage(t('mobile.driver.code_locked')); return }
        setMessage(t('mobile.driver.code_wrong', { count: res.attempts_left }))
      },
      // The server's reason is shown under the message, to diagnose a refusal.
      onError: e => setMessage(withReason(t('mobile.driver.delivered_error'), e)),
    })
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title={t('mobile.driver.handover_title')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {run ? (
          <View style={styles.card}>
            <Text variant="name">{run.customer_name?.trim() || t('mobile.driver.client')}</Text>
            {amount && !asVendor && <Text variant="body" color="inkSecondary">{t('mobile.driver.handover_collect')} <Text variant="bodyStrong" tabular>{amount}</Text></Text>}
          </View>
        ) : null}

        {locked ? (
          <View style={styles.lockedBox}>
            <Icon icon={LockKeyhole} size="lg" color="danger" />
            <Text variant="bodyStrong" align="center">{message}</Text>
            <Button variant="secondary" label={t('mobile.driver.call_support')} onPress={() => router.push('/contact')} />
          </View>
        ) : (
          <>
            <Text variant="bodyLg" align="center">{t('mobile.driver.handover_ask')}</Text>
            <Pressable onPress={() => input.current?.focus()} style={styles.boxes} accessibilityLabel={t('mobile.driver.handover_ask')}>
              {Array.from({ length: LENGTH }).map((_, i) => (
                <View key={i} style={[styles.box, i < code.length && styles.boxFilled, i === code.length && styles.boxCurrent]}>
                  <Text variant="display" tabular>{code[i] ?? ''}</Text>
                </View>
              ))}
            </Pressable>
            <TextInput
              ref={input}
              value={code}
              onChangeText={v => { setCode(v.replace(/\D/g, '').slice(0, LENGTH)); setMessage(null) }}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              maxLength={LENGTH}
              autoFocus
              style={styles.hidden}
              onSubmitEditing={submit}
            />
            {message ? <Text variant="meta" color="danger" align="center">{message}</Text> : null}
            <Button large label={t('mobile.driver.handover_confirm')} loading={confirm.isPending} disabled={code.length !== LENGTH} onPress={submit} />
            <Text variant="meta" color="inkMuted" align="center">{t('mobile.driver.handover_hint')}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[5] },
  card: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[1] },
  boxes: { flexDirection: 'row', justifyContent: 'center', gap: space[3] },
  box: { width: 58, height: 70, borderRadius: radii.md, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxFilled: { borderColor: colors.ink },
  boxCurrent: { borderColor: colors.action },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  lockedBox: { alignItems: 'center', gap: space[3], borderRadius: radii.lg, backgroundColor: colors.surface, padding: space[5] },
}))

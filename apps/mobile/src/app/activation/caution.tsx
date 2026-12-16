import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { Image } from 'expo-image'
import * as Clipboard from 'expo-clipboard'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { submitDeposit } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { choosePhoto, uploadTrustPhoto } from '@/features/trust/photo'
import { roleParam, useDepositAccounts, useDepositHistory, usePartnerStatus, useRefreshPartner } from '@/features/trust/useTrust'
import { goBack } from '@/lib/navigation'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Camera, Copy } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { showToast } from '@/ui/Toast'
import { DriverTheme } from '@/ui/DriverTheme'

/**
 * Deposit: the amount set by the admin (what is missing to reach it), the
 * accounts to pay on, then the transaction reference and a photo of the
 * receipt. The admin validates it.
 */
export default function DepositScreen() {
  // Dark driver theme unless a home cook is filling the file.
  return <DriverTheme on={useLocalSearchParams<{ role?: string }>().role !== 'homecook'}><DepositScreenBody /></DriverTheme>
}

function DepositScreenBody() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { session } = useSession()
  const role = roleParam(useLocalSearchParams<{ role?: string }>().role)
  const status = usePartnerStatus(role)
  const accounts = useDepositAccounts()
  const history = useDepositHistory(role)
  const refresh = useRefreshPartner()
  const [reference, setReference] = useState('')
  const [proof, setProof] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!session) return <Redirect href="/connexion" />
  const s = status.data
  const due = s ? Math.max(0, Math.round((s.deposit_required - s.deposit_balance) * 100) / 100) : 0
  const pending = history.data?.deposits.filter(d => d.status === 'pending') ?? []
  const refused = history.data?.deposits.find(d => d.status === 'rejected')

  const copy = async (value: string) => {
    await Clipboard.setStringAsync(value)
    showToast({ text: t('mobile.trust.copied') })
  }

  const submit = async () => {
    setError(null)
    if (!reference.trim()) { setError(t('mobile.trust.ref_required')); return }
    if (!proof) { setError(t('mobile.trust.proof_required')); return }
    if (due <= 0) return
    setBusy(true)
    try {
      const path = await uploadTrustPhoto(session.user.id, `deposit_${role}`, proof)
      await submitDeposit(supabase, { profileId: session.user.id, role, amount: due, reference, proofPath: path, accountId })
      await Promise.all([refresh(), history.refetch()])
      showToast({ text: t('mobile.trust.sent') })
      goBack()
    } catch {
      setError(t('mobile.trust.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.trust.step_deposit')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="body" color="inkSecondary">{t('mobile.trust.deposit_intro')}</Text>

          <View style={styles.amount}>
            <Text variant="body" color="onAccent">{t('mobile.trust.deposit_due')}</Text>
            <Text variant="title" color="onAccent" tabular>{due} MAD</Text>
          </View>

          {pending.length > 0 && <Text variant="meta" color="accent">{t('mobile.trust.deposit_pending', { count: pending.length })}</Text>}
          {refused && !pending.length && (
            <View style={styles.note}>
              <Text variant="bodyStrong" color="danger">{t('mobile.trust.deposit_refused')}</Text>
              {refused.reject_reason ? <Text variant="meta" color="inkSecondary">{refused.reject_reason}</Text> : null}
            </View>
          )}

          {due > 0 && (
            <>
              <Text variant="bodyStrong">{t('mobile.trust.deposit_step1')}</Text>
              {accounts.data?.length === 0 && <Text variant="meta" color="inkMuted">{t('mobile.trust.no_accounts')}</Text>}
              {accounts.data?.map(a => {
                const on = accountId === a.id
                return (
                  <Pressable key={a.id} onPress={() => setAccountId(on ? null : a.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                    style={[styles.account, on && styles.accountOn]}>
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{a.label} · {a.holder}</Text>
                      <Text variant="meta" color="inkSecondary" tabular selectable>{a.number}</Text>
                      {a.note ? <Text variant="caption" color="inkMuted">{a.note}</Text> : null}
                    </View>
                    <Pressable onPress={() => void copy(a.number)} accessibilityRole="button" accessibilityLabel={t('mobile.trust.copy')} hitSlop={8} style={styles.copy}>
                      <Icon icon={Copy} size="sm" color="ink" />
                    </Pressable>
                  </Pressable>
                )
              })}

              <Text variant="bodyStrong">{t('mobile.trust.deposit_step2')}</Text>
              <TextField label={t('mobile.trust.reference')} value={reference} onChangeText={setReference} autoCapitalize="characters" autoCorrect={false} />
              <Pressable onPress={() => void choosePhoto(t).then(uri => { if (uri) setProof(uri) })} accessibilityRole="button" accessibilityLabel={t('mobile.trust.proof')} style={styles.proof}>
                {proof ? (
                  <Image source={{ uri: proof }} style={styles.proofImage} contentFit="cover" />
                ) : (
                  <View style={styles.proofEmpty}>
                    <Icon icon={Camera} size="md" color="ink" />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{t('mobile.trust.proof')}</Text>
                      <Text variant="caption" color="inkSecondary">{t('mobile.trust.proof_hint')}</Text>
                    </View>
                  </View>
                )}
              </Pressable>
            </>
          )}
          {due <= 0 && s && <Text variant="body" color="success">{t('mobile.trust.deposit_complete')}</Text>}
          {error && <Text variant="meta" color="danger">{error}</Text>}
        </ScrollView>
        {due > 0 && (
          <View style={styles.footer}>
            <Button large label={t('mobile.trust.send_check')} loading={busy} onPress={() => void submit()} />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[6], gap: space[3] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3] },
  amount: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space[4], borderRadius: radii.lg, backgroundColor: colors.ink },
  note: { gap: space[1], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  account: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.elevated },
  accountOn: { borderColor: colors.action, borderWidth: 1.5 },
  copy: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  proof: { borderRadius: radii.lg, overflow: 'hidden' },
  proofEmpty: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radii.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
  proofImage: { width: '100%', aspectRatio: 3 / 4 },
}))

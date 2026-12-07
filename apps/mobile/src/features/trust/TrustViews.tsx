import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { router, type Href } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { acceptPartnerTerms, partnerRules, partnerTodo, type PartnerRole, type PartnerStatus } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Check, ChevronRight, Clock, ShieldCheck } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { useRefreshPartner } from './useTrust'

type StepState = 'done' | 'review' | 'todo' | 'refused'
interface Step { key: string; title: string; subtitle: string; state: StepState; href?: Href }

/**
 * The partner's file as a checklist (identity, vehicle for drivers, deposit,
 * rules), each step tappable when there is something to do.
 */
export function ActivationChecklist({ role, status, vehicleSent, vehicleValidated }: {
  role: PartnerRole
  status: PartnerStatus
  /** Drivers: the vehicle and licence file is complete / the admin activated it. */
  vehicleSent?: boolean
  vehicleValidated?: boolean
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  const q = `?role=${role}`
  const identityState: StepState =
    status.identity_status === 'approved' ? 'done'
      : status.identity_status === 'pending' ? 'review'
        : status.identity_status === 'rejected' ? 'refused' : 'todo'
  const depositState: StepState =
    status.deposit_balance >= status.deposit_min ? 'done' : status.deposit_pending ? 'review' : 'todo'

  const steps: Step[] = [
    { key: 'identity', title: t('mobile.trust.step_identity'), subtitle: t('mobile.trust.step_identity_sub'), state: identityState, href: `/activation/identite${q}` as Href },
    ...(role === 'driver'
      ? [{ key: 'vehicle', title: t('mobile.trust.step_vehicle'), subtitle: t('mobile.trust.step_vehicle_sub'), state: (vehicleValidated ? 'done' : vehicleSent ? 'review' : 'todo') as StepState }]
      : []),
    { key: 'deposit', title: t('mobile.trust.step_deposit'), subtitle: t('mobile.trust.step_deposit_sub', { amount: status.deposit_required }), state: depositState, href: `/activation/caution${q}` as Href },
    { key: 'rules', title: t(`mobile.trust.step_rules_${role}`), subtitle: t('mobile.trust.step_rules_sub'), state: status.terms_accepted ? 'done' : 'todo', href: `/activation/regles${q}` as Href },
  ]
  const done = steps.filter(s => s.state === 'done').length

  return (
    <View style={styles.list}>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: done }}>
        <View style={[styles.fill, { width: `${(done / steps.length) * 100}%` }]} />
      </View>
      {steps.map((s, i) => <StepCard key={s.key} step={s} index={i + 1} />)}
      {role === 'driver' && <Text variant="meta" color="inkMuted">{t('mobile.trust.moto_only')}</Text>}
    </View>
  )
}

function StepCard({ step, index }: { step: Step; index: number }) {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const actionable = !!step.href && step.state !== 'done'
  const stateText = t(`mobile.trust.state_${step.state}`)
  const stateColor = step.state === 'done' ? 'success' : step.state === 'refused' ? 'danger' : step.state === 'review' ? 'accent' : 'inkMuted'
  return (
    <Pressable
      onPress={step.href ? () => router.push(step.href as Href) : undefined}
      disabled={!step.href}
      accessibilityRole={step.href ? 'button' : undefined}
      accessibilityLabel={`${step.title}, ${stateText}`}
      style={({ pressed }) => [styles.card, actionable && styles.cardActive, pressed && styles.pressed]}
    >
      <View style={[styles.dot, step.state === 'done' ? styles.dotDone : actionable ? styles.dotActive : styles.dotIdle]}>
        {step.state === 'done'
          ? <Icon icon={Check} size="sm" color="success" />
          : step.state === 'review'
            ? <Icon icon={Clock} size="sm" color="accent" />
            : <Text variant="bodyStrong" style={{ color: actionable ? colors.onAccent : colors.inkSecondary }}>{index}</Text>}
      </View>
      <View style={styles.cardText}>
        <Text variant="bodyStrong">{step.title}</Text>
        <Text variant="meta" color="inkMuted">{step.subtitle}</Text>
      </View>
      {actionable ? <Icon icon={ChevronRight} size="sm" color="inkMuted" /> : <Text variant="caption" color={stateColor}>{stateText}</Text>}
    </Pressable>
  )
}

/** Card shown on the main screens while the file is not complete. */
export function TrustBanner({ role, status }: { role: PartnerRole; status: PartnerStatus | null | undefined }) {
  const styles = useStyles()
  const { t } = useTranslation()
  if (!status || status.ready) return null
  const left = partnerTodo(status).length
  return (
    <Pressable onPress={() => router.push(`/activation?role=${role}` as Href)} accessibilityRole="button" style={({ pressed }) => [styles.banner, pressed && styles.pressed]}>
      <Icon icon={ShieldCheck} size="md" color="accent" />
      <View style={styles.cardText}>
        <Text variant="bodyStrong">{t('mobile.trust.banner_title', { count: left })}</Text>
        <Text variant="meta" color="inkSecondary">{status.enforced ? t(`mobile.trust.banner_required_${role}`) : t('mobile.trust.banner_soon')}</Text>
      </View>
      <Icon icon={ChevronRight} size="sm" color="inkMuted" />
    </Pressable>
  )
}

/** The rules with the accept box; used as a screen and as the gate at login. */
export function RulesView({ role, version, onAccepted, gate }: { role: PartnerRole; version: number; onAccepted?: () => void; gate?: boolean }) {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { session } = useSession()
  const refresh = useRefreshPartner()
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rules = partnerRules(role, i18n.language)

  const accept = async () => {
    if (!session || !checked) return
    setBusy(true)
    setError(null)
    try {
      await acceptPartnerTerms(supabase, session.user.id, role, version)
      await refresh()
      onAccepted?.()
    } catch {
      setError(t('mobile.trust.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={gate ? ['top', 'bottom'] : ['bottom']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {gate && <Text variant="display" accessibilityRole="header">{rules.title}</Text>}
        <Text variant="body" color="inkSecondary">{rules.intro}</Text>
        <View style={styles.rulesBox}>
          {rules.rules.map((r, i) => (
            <View key={i} style={[styles.rule, i > 0 && styles.ruleLine]}>
              <Text variant="bodyStrong" color="accent" style={styles.ruleNo}>{i + 1}</Text>
              <Text variant="body" style={styles.flex}>{r}</Text>
            </View>
          ))}
        </View>
        <View style={styles.sanctions}>
          <Text variant="bodyStrong">{rules.sanctionsTitle}</Text>
          {rules.sanctions.map((s, i) => <Text key={i} variant="meta" color="inkSecondary">• {s}</Text>)}
        </View>
        <Pressable onPress={() => setChecked(c => !c)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={styles.checkRow}>
          <View style={[styles.box, checked && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
            {checked && <Icon icon={Check} size="sm" color="onAccent" />}
          </View>
          <Text variant="body" style={styles.flex}>{rules.accept}</Text>
        </Pressable>
        {error && <Text variant="meta" color="danger">{error}</Text>}
      </ScrollView>
      <View style={styles.footer}>
        <Button large label={t('mobile.trust.accept')} disabled={!checked} loading={busy} onPress={() => void accept()} />
        {gate && <Button variant="quiet" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />}
      </View>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[4], paddingBottom: space[6], gap: space[4] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3], gap: space[1] },
  flex: { flex: 1 },
  list: { gap: space[3] },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: colors.surface, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.accent },
  card: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.line, minHeight: 64 },
  cardActive: { borderColor: colors.accent, borderWidth: 1.5 },
  pressed: { opacity: 0.85 },
  cardText: { flex: 1, gap: 2 },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.surface },
  dotActive: { backgroundColor: colors.accent },
  dotIdle: { backgroundColor: colors.surface },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  rulesBox: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space[4] },
  rule: { flexDirection: 'row', gap: space[3], paddingVertical: space[3] },
  ruleLine: { borderTopWidth: 1, borderTopColor: colors.line },
  ruleNo: { width: 18 },
  sanctions: { gap: space[1], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 48 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.inkMuted, alignItems: 'center', justifyContent: 'center' },
}))

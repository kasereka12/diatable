import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { Image } from 'expo-image'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { signDriverDocuments, submitIdentity } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { choosePhoto, uploadTrustPhoto } from '@/features/trust/photo'
import { useIdentity, useRefreshPartner } from '@/features/trust/useTrust'
import { goBack } from '@/lib/navigation'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Camera } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { showToast } from '@/ui/Toast'
import { DriverTheme } from '@/ui/DriverTheme'

type Slot = 'front' | 'back' | 'selfie'
const SLOTS: Slot[] = ['front', 'back', 'selfie']

/** Identity: CIN number, recto, verso and a selfie holding the card. Checked by the admin. */
export default function IdentityScreen() {
  // Dark driver theme unless a home cook is filling the file.
  return <DriverTheme on={useLocalSearchParams<{ role?: string }>().role !== 'homecook'}><IdentityScreenBody /></DriverTheme>
}

function IdentityScreenBody() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { session } = useSession()
  const identity = useIdentity()
  const refresh = useRefreshPartner()
  const [idNumber, setIdNumber] = useState<string | null>(null)
  const [picked, setPicked] = useState<Partial<Record<Slot, string>>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const doc = identity.data
  const stored: Record<Slot, string | null> = { front: doc?.front_path ?? null, back: doc?.back_path ?? null, selfie: doc?.selfie_path ?? null }
  const signed = useQuery({
    queryKey: ['identity-signed', stored.front, stored.back, stored.selfie],
    queryFn: () => signDriverDocuments(supabase, SLOTS.map(s => stored[s])),
    enabled: SLOTS.some(s => !!stored[s]),
    staleTime: 30 * 60_000,
  })

  if (!session) return <Redirect href="/connexion" />
  const number = idNumber ?? doc?.id_number ?? ''
  const preview = (s: Slot) => picked[s] ?? signed.data?.[SLOTS.indexOf(s)] ?? null
  const has = (s: Slot) => !!picked[s] || !!stored[s]

  const choose = async (s: Slot) => {
    const uri = await choosePhoto(t, { selfie: s === 'selfie' })
    if (uri) setPicked(p => ({ ...p, [s]: uri }))
  }

  const submit = async () => {
    setError(null)
    if (!number.trim()) { setError(t('mobile.trust.id_number_required')); return }
    if (SLOTS.some(s => !has(s))) { setError(t('mobile.trust.id_photos_required')); return }
    setBusy(true)
    try {
      const paths = { ...stored }
      for (const s of SLOTS) {
        const uri = picked[s]
        if (uri) paths[s] = await uploadTrustPhoto(session.user.id, `id_${s}`, uri)
      }
      await submitIdentity(supabase, { idNumber: number, front: paths.front as string, back: paths.back as string, selfie: paths.selfie as string })
      await Promise.all([refresh(), identity.refetch()])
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
      <ScreenHeader title={t('mobile.trust.step_identity')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {doc?.status === 'rejected' && (
            <View style={styles.refused}>
              <Text variant="bodyStrong" color="danger">{t('mobile.trust.id_refused')}</Text>
              {doc.reject_reason ? <Text variant="meta" color="inkSecondary">{doc.reject_reason}</Text> : null}
            </View>
          )}
          {doc?.status === 'pending' && <Text variant="meta" color="accent">{t('mobile.trust.id_pending')}</Text>}
          <Text variant="body" color="inkSecondary">{t('mobile.trust.id_intro')}</Text>
          <TextField label={t('mobile.trust.id_number')} value={number} onChangeText={setIdNumber} autoCapitalize="characters" autoCorrect={false} />
          <View style={styles.grid}>
            {SLOTS.map(s => (
              <Pressable key={s} onPress={() => void choose(s)} accessibilityRole="button" accessibilityLabel={t(`mobile.trust.id_${s}`)} style={[styles.slot, s === 'selfie' && styles.slotWide]}>
                {preview(s) ? (
                  <Image source={{ uri: preview(s) as string }} style={styles.slotImage} contentFit="cover" />
                ) : (
                  <View style={styles.slotEmpty}>
                    <Icon icon={Camera} size="md" color="inkSecondary" />
                    <Text variant="caption" color="inkSecondary" align="center">{t(`mobile.trust.id_${s}`)}</Text>
                  </View>
                )}
              </Pressable>
            ))}
          </View>
          <Text variant="meta" color="inkMuted">{t('mobile.trust.id_privacy')}</Text>
          {error && <Text variant="meta" color="danger">{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button large label={t('mobile.trust.send_check')} loading={busy} onPress={() => void submit()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[6], gap: space[4] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3] },
  refused: { gap: space[1], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  slot: { width: '47%', aspectRatio: 4 / 3, borderRadius: radii.md, overflow: 'hidden', backgroundColor: colors.surface },
  slotWide: { width: '100%', aspectRatio: 16 / 9 },
  slotImage: { width: '100%', height: '100%' },
  slotEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[1], padding: space[2], borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, borderRadius: radii.md },
}))

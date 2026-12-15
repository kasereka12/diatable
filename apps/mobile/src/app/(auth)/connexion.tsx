import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { AuthFormError, sendPhoneCode } from '@/auth/signIn'
import { SocialSignIn } from '@/features/auth/SocialSignIn'
import { useShowcasePhoto } from '@/features/auth/useShowcasePhoto'
import { goBack } from '@/lib/navigation'
import { layout, makeStyles, radii, space } from '@/theme'
import { BrandLogo } from '@/ui/BrandLogo'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Mail, X } from '@/ui/icons'
import { PhoneField } from '@/ui/PhoneField'
import { Reveal } from '@/ui/Reveal'
import { LegalConsent } from '@/features/legal/LegalConsent'
import { Text } from '@/ui/Text'

/**
 * Main way in on mobile: Moroccan mobile number → SMS code. One flow for
 * new and returning users (the code creates the account on first use).
 * A real dish photo on top with the promise, the form in a white sheet
 * rising over it.
 */
export default function PhoneSignInScreen() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const photo = useShowcasePhoto()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      const e164 = await sendPhoneCode(phone)
      router.push({ pathname: '/code', params: { phone: e164 } })
    } catch (e) {
      setError(t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        {photo ? <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" transition={400} accessibilityIgnoresInvertColors /> : null}
        <LinearGradient colors={['rgba(10,8,6,0.35)', 'rgba(10,8,6,0.1)', 'rgba(10,8,6,0.7)']} style={styles.shade} />
        <View style={[styles.topBar, { paddingTop: insets.top + space[2] }]}>
          <BrandLogo height={44} white />
          <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={8} style={styles.close}>
            <Icon icon={X} size="md" color="ink" />
          </Pressable>
        </View>
        <Reveal style={styles.promise}>
          <Text variant="display" style={styles.promiseText} accessibilityRole="header">{t('mobile.auth.hero_title')}</Text>
        </Reveal>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
        <ScrollView style={styles.sheet} contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + space[5] }]} keyboardShouldPersistTaps="handled">
          <PhoneField
            label={t('mobile.auth.phone_label')}
            placeholder={t('mobile.auth.phone_placeholder')}
            value={phone}
            onChangeText={value => { setPhone(value); setError(null) }}
            invalid={!!error}
            returnKeyType="send"
            onSubmitEditing={() => void submit()}
          />
          {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
          <Button label={t('mobile.auth.send_code')} loading={busy} large onPress={() => void submit()} />
          <LegalConsent kind="signup" />
          <View style={styles.or}>
            <View style={styles.rule} />
            <Text variant="meta" color="inkMuted">{t('mobile.auth.or')}</Text>
            <View style={styles.rule} />
          </View>
          <SocialSignIn onError={setError} />
          <Button variant="secondary" icon={Mail} label={t('mobile.auth.use_email')} onPress={() => router.push('/connexion-email')} />
          <Button variant="quiet" label={t('mobile.auth.browse_without_account')} onPress={() => router.replace('/')} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

const absoluteFill = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 }

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: '#121212' },
  top: { height: '46%', minHeight: 300 },
  photo: { ...absoluteFill },
  shade: { ...absoluteFill },
  topBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: layout.gutter },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  promise: { position: 'absolute', left: layout.gutter, right: layout.gutter, bottom: space[10] },
  promiseText: { color: '#ffffff', fontSize: 32, lineHeight: 37 },
  sheetWrap: { flex: 1, marginTop: -radii.sheet },
  sheet: { flex: 1, backgroundColor: colors.background, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet },
  sheetContent: { paddingHorizontal: layout.gutter, paddingTop: space[6], gap: space[3] },
  or: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginVertical: space[1] },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
}))


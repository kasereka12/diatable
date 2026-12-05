import { useState } from 'react'
import { Alert, Linking, ScrollView, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { queryKeys } from '@diatable/core'
import { formatMoroccanPhone } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { AuthFormError, saveFullName, signOut } from '@/auth/signIn'
import { SUPPORT_EMAIL } from '@/lib/support'
import { layout, makeStyles, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Heart, KeyRound, Trash2 } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { goBack } from '@/lib/navigation'

/**
 * Account management: name (editable), email and phone, favourites,
 * password (email accounts), account deletion request, sign out.
 */
export default function AccountScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { session, profile } = useSession()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  if (!session) return <Redirect href="/connexion" />
  const user = session.user
  const phone = user.phone ? formatMoroccanPhone(user.phone.startsWith('+') ? user.phone : `+${user.phone}`) : null
  const hasEmailLogin = !!user.email
  const nameChanged = name.trim() !== (profile?.full_name ?? '').trim()

  async function saveName() {
    setSaving(true)
    setMessage(null)
    try {
      await saveFullName(user.id, name)
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile(user.id) })
      setMessage({ ok: true, text: t('mobile.account.saved') })
    } catch (e) {
      setMessage({ ok: false, text: t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`) })
    } finally {
      setSaving(false)
    }
  }

  function requestDeletion() {
    Alert.alert(
      t('mobile.account.delete_confirm_title'),
      t('mobile.account.delete_confirm_body', { email: SUPPORT_EMAIL }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('mobile.account.delete_confirm'),
          style: 'destructive',
          onPress: async () => {
            const subject = encodeURIComponent(t('mobile.account.delete_subject'))
            const body = encodeURIComponent(`Account ID: ${user.id}\n${user.email ?? phone ?? ''}`)
            const url = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
            try {
              await Linking.openURL(url)
            } catch {
              Alert.alert(t('mobile.account.delete'), t('mobile.account.delete_no_mail', { email: SUPPORT_EMAIL }))
            }
          },
        },
      ],
    )
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.account.title')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.block}>
          <Text variant="label" color="inkMuted">{t('mobile.account.personal')}</Text>
          <TextField
            label={t('mobile.account.name')}
            value={name}
            onChangeText={v => { setName(v); setMessage(null) }}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            returnKeyType="done"
          />
          {message && <Text variant="meta" color={message.ok ? 'success' : 'danger'} accessibilityLiveRegion="polite">{message.text}</Text>}
          <Button block={false} label={t('mobile.account.save')} loading={saving} disabled={!nameChanged || !name.trim()} onPress={() => void saveName()} />
        </View>

        <ListSection>
          <ListRow title={t('mobile.account.email')} value={user.email ?? t('mobile.account.none')} />
          <ListDivider />
          <ListRow title={t('mobile.account.phone')} value={phone ?? t('mobile.account.none')} />
        </ListSection>

        <ListSection>
          <ListRow icon={Heart} title={t('mobile.account.favorites')} subtitle={t('mobile.account.favorites_hint')} onPress={() => router.push('/favoris')} />
        </ListSection>

        {hasEmailLogin && (
          <ListSection title={t('mobile.account.security')}>
            <ListRow icon={KeyRound} title={t('mobile.account.password')} subtitle={t('mobile.account.password_hint')} onPress={() => router.push('/mot-de-passe')} />
          </ListSection>
        )}

        <ListSection title={t('mobile.account.danger')}>
          <ListRow icon={Trash2} title={t('mobile.account.delete')} subtitle={t('mobile.account.delete_hint')} onPress={requestDeletion} />
        </ListSection>

        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => { void signOut(); goBack() }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[6] },
  block: { gap: space[3] },
}))

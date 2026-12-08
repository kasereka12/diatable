import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { contactSchema, sendContactMessage } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Check } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { goBack } from '@/lib/navigation'

// Same subjects as the web form (minus "become a vendor", a web flow).
const REASONS = ['reason_general', 'reason_issue', 'reason_press', 'reason_other'] as const

/** "Contact us": same contact_messages table as the web form, prefilled from the account. */
export default function ContactScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { session, profile } = useSession()
  // From an order ("A problem"): the subject and the order number are prefilled.
  const { order } = useLocalSearchParams<{ order?: string }>()
  const [name, setName] = useState(profile?.full_name?.trim() ?? '')
  const [email, setEmail] = useState(session?.user.email ?? '')
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(order ? 'reason_issue' : null)
  const [message, setMessage] = useState(order ? t('mobile.contact.order_prefix', { id: order }) : '')
  const [invalid, setInvalid] = useState(false)

  const send = useMutation({
    mutationFn: () => sendContactMessage(supabase, { name, email, reason: reason ? t(`contact_page.${reason}`) : '', message }),
  })

  const onSubmit = () => {
    const input = { name, email, reason: reason ? t(`contact_page.${reason}`) : '', message }
    if (!contactSchema.safeParse(input).success) { setInvalid(true); return }
    setInvalid(false)
    send.mutate()
  }

  if (send.isSuccess) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <ScreenHeader title={t('mobile.contact.title')} />
        <View style={styles.done}>
          <View style={styles.badge}><Icon icon={Check} size="lg" color="success" /></View>
          <Text variant="title" align="center">{t('mobile.contact.sent_title')}</Text>
          <Text variant="body" color="inkMuted" align="center">{t('mobile.contact.sent_body')}</Text>
          <Button block={false} label={t('common.back')} onPress={() => goBack()} />
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.contact.title')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="body" color="inkSecondary">{t('mobile.contact.intro')}</Text>
          <TextField label={t('mobile.contact.name')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          <TextField
            label={t('mobile.contact.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <View style={styles.block}>
            <Text variant="meta" color="inkSecondary">{t('mobile.contact.reason')}</Text>
            <View style={styles.chips}>
              {REASONS.map(r => {
                const on = reason === r
                return (
                  <Pressable
                    key={r}
                    onPress={() => setReason(r)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text variant="meta" color={on ? 'onAccent' : 'ink'}>{t(`contact_page.${r}`)}</Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
          <TextField
            label={t('mobile.contact.message')}
            placeholder={t('mobile.contact.message_placeholder')}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={3000}
            textAlignVertical="top"
          />
          {invalid && <Text variant="meta" color="danger">{t('mobile.contact.invalid')}</Text>}
          {send.isError && <Text variant="meta" color="danger">{t('mobile.contact.error')}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={t('mobile.contact.send')} loading={send.isPending} onPress={onSubmit} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[2], paddingBottom: space[6], gap: space[5] },
  block: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: { paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radii.pill, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3] },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

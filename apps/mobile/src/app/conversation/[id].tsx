import { useState } from 'react'
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { MessageRow } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { formatClock } from '@/features/messaging/format'
import { useChat } from '@/features/messaging/useMessaging'
import { fonts, layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Send } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

const MAX_LENGTH = 2000

/**
 * Chat with a table: bubbles (mine on the right in the accent, theirs on the
 * left on the surface), newest at the bottom, live through Supabase realtime;
 * the other side's messages are marked read on open and as they arrive.
 */
export default function ConversationScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useSession()
  const { userId, conversation, messages, send } = useChat(id)
  const [draft, setDraft] = useState('')

  if (!session) return <Redirect href="/" />

  const c = conversation.data
  const name = (c ? (c.customer_id === userId ? c.restaurant?.name : c.customer?.full_name) : '')?.trim() || t('mobile.messages.title')
  // Inverted list: newest first in data, shown at the bottom.
  const data = [...(messages.data ?? [])].reverse()
  const canSend = draft.trim().length > 0 && !send.isPending

  const onSend = () => {
    const text = draft.trim()
    if (!text) return
    send.mutate(text, { onSuccess: () => setDraft('') })
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={name} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {messages.isPending ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (messages.isError && !messages.data) || (conversation.isSuccess && !c) ? (
          <View style={styles.center}>
            <Text variant="title" align="center">{c === null ? t('mobile.messages.not_found') : t('mobile.messages.error')}</Text>
            {c !== null && <Button block={false} label={t('mobile.messages.retry')} onPress={() => void messages.refetch()} />}
          </View>
        ) : (
          <FlatList
            inverted={data.length > 0}
            data={data}
            keyExtractor={m => m.id}
            renderItem={({ item }) => <Bubble message={item} mine={item.sender_id === userId} language={i18n.language} />}
            contentContainerStyle={styles.list}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.center}>
                <Text variant="body" color="inkMuted" align="center">{t('mobile.messages.chat_empty', { name })}</Text>
              </View>
            }
          />
        )}

        {send.isError && <Text variant="caption" color="danger" style={styles.sendError}>{t('mobile.messages.send_error')}</Text>}

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('mobile.messages.placeholder')}
            placeholderTextColor={colors.inkMuted}
            multiline
            maxLength={MAX_LENGTH}
            style={styles.input}
            accessibilityLabel={t('mobile.messages.placeholder')}
          />
          <Pressable
            onPress={onSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={t('mobile.messages.send')}
            accessibilityState={{ disabled: !canSend, busy: send.isPending }}
            hitSlop={6}
            style={[styles.send, !canSend && styles.sendOff]}
          >
            {send.isPending ? <ActivityIndicator color={colors.onAccent} size="small" /> : <Icon icon={Send} size="sm" color="onAccent" />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function Bubble({ message, mine, language }: { message: MessageRow; mine: boolean; language: string }) {
  const styles = useStyles()
  return (
    <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <Text variant="body" color={mine ? 'onAccent' : 'ink'} selectable>{message.content}</Text>
        <Text variant="caption" color={mine ? 'onAccent' : 'inkMuted'} style={[styles.time, mine && styles.timeMine]}>
          {formatClock(message.created_at, language)}
        </Text>
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  loading: { marginTop: space[10] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8], paddingTop: space[10] },
  list: { paddingHorizontal: layout.gutter, paddingVertical: space[3], flexGrow: 1 },
  bubbleRow: { flexDirection: 'row', marginVertical: 3 },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '80%', borderRadius: radii.lg, paddingHorizontal: space[3], paddingVertical: space[2], gap: 2 },
  mine: { backgroundColor: colors.accent, borderBottomRightRadius: radii.xs },
  theirs: { backgroundColor: colors.surface, borderBottomLeftRadius: radii.xs },
  time: { alignSelf: 'flex-end' },
  timeMine: { opacity: 0.8 },
  sendError: { paddingHorizontal: layout.gutter, paddingBottom: space[1] },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[2],
    paddingHorizontal: layout.gutter,
    paddingVertical: space[2],
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.background,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    backgroundColor: colors.surface,
    paddingHorizontal: space[4],
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
}))

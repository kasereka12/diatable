import { useState } from 'react'
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { conversationPartnerName } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { formatClock } from '@/features/messaging/format'
import { useChat, type ChatMessage } from '@/features/messaging/useMessaging'
import { cleanCuisineLabel } from '@/features/home/format'
import { stepKey } from '@/features/orders/orderEta'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { goBack } from '@/lib/navigation'
import { fonts, layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { ArrowLeft, ReceiptText, Send } from '@/ui/icons'
import { Text } from '@/ui/Text'

const MAX_LENGTH = 2000

/**
 * Chat with a table: a header with the table (photo, Home Chef, cuisine,
 * "See the menu"), the order it is about when there is one, bubbles (mine
 * dark on the right, theirs white on the left, "Read" under my last one),
 * quick replies while the field is empty. Newest at the bottom, live through
 * Supabase realtime; the other side's messages are marked read on open.
 */
export default function ConversationScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useSession()
  const { userId, conversation, messages, list, send, retry } = useChat(id)
  const [draft, setDraft] = useState('')
  const orders = useMyOrders()

  if (!session) return <Redirect href="/" />

  const c = conversation.data
  const name = (c ? conversationPartnerName(c, userId) : '') || t('mobile.messages.title')
  // Inverted list: newest first in data, shown at the bottom.
  const data = [...list].reverse()
  const lastMineId = data.find(m => m.sender_id === userId && !m.status)?.id
  const isCustomer = !!c && c.customer_id === userId
  const subtitle = isCustomer
    ? [c?.restaurant?.type === 'homecook' ? t('mobile.messages.home_chef') : null, cleanCuisineLabel(c?.restaurant?.cuisine_label)].filter(Boolean).join(' · ')
    : ''
  // The order this conversation is about: the one it was opened from, else the latest with this table.
  const order = isCustomer
    ? (orders.data ?? []).find(o => o.id === c?.order_id) ?? (orders.data ?? []).find(o => o.restaurant_id === c?.restaurant_id) ?? null
    : null
  const quick = [t('mobile.messages.quick_thanks'), t('mobile.messages.quick_eta'), t('mobile.messages.quick_allergy')]
  const canSend = draft.trim().length > 0

  const onSend = () => {
    const text = draft.trim()
    if (!text) return
    // Shown at once; a failed send stays in the list with a retry.
    send(text)
    setDraft('')
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.top}>
        <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={styles.back}>
          <Icon icon={ArrowLeft} size="md" color="ink" />
        </Pressable>
        {isCustomer && <RestaurantPhoto uri={c?.restaurant?.image_url ?? null} name={name} style={styles.topThumb} initialSize={16} />}
        <View style={styles.flex}>
          <Text variant="name" numberOfLines={1} accessibilityRole="header">{name}</Text>
          {subtitle ? <Text variant="caption" color="inkMuted" numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {isCustomer && c?.restaurant_id ? (
          <Pressable onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: c.restaurant_id as string } })} accessibilityRole="button" style={({ pressed }) => [styles.menuBtn, pressed && styles.menuPressed]}>
            <Text variant="label">{t('mobile.messages.see_menu')}</Text>
          </Pressable>
        ) : null}
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {messages.isPending ? (
          <ActivityIndicator color={colors.ink} style={styles.loading} />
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
            renderItem={({ item }) => <Bubble message={item} mine={item.sender_id === userId} read={item.id === lastMineId && !!item.is_read} language={i18n.language} onRetry={retry} />}
            ListFooterComponent={order ? (
              <Pressable onPress={() => router.push({ pathname: '/commande/[id]', params: { id: order.id } })} accessibilityRole="button" style={styles.orderChip}>
                <Icon icon={ReceiptText} size="sm" color="accent" />
                <Text variant="meta" numberOfLines={1} style={styles.shrink}>
                  {t('mobile.messages.about_order', { id: order.id.slice(0, 8).toUpperCase() })} · {t(stepKey(order))}
                </Text>
              </Pressable>
            ) : undefined}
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

        {isCustomer && !draft && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.quick}>
            {quick.map(q => (
              <Pressable key={q} onPress={() => setDraft(q)} accessibilityRole="button" style={({ pressed }) => [styles.quickChip, pressed && styles.menuPressed]}>
                <Text variant="meta">{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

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
            accessibilityState={{ disabled: !canSend }}
            hitSlop={6}
            style={[styles.send, !canSend && styles.sendOff]}
          >
            <Icon icon={Send} size="sm" color="onAction" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function Bubble({ message, mine, read, language, onRetry }: { message: ChatMessage; mine: boolean; read: boolean; language: string; onRetry: (id: string) => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  if (message.status === 'failed') {
    return (
      <Pressable onPress={() => onRetry(message.id)} accessibilityRole="button" accessibilityLabel={`${message.content}, ${t('mobile.messages.failed')}`} style={[styles.bubbleRow, styles.right]}>
        <View style={[styles.bubble, styles.mine, styles.failed]}>
          <Text variant="body" style={styles.mineText}>{message.content}</Text>
        </View>
        <Text variant="caption" color="danger" style={[styles.time, styles.timeMine]}>{t('mobile.messages.failed')}</Text>
      </Pressable>
    )
  }
  return (
    <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs, message.status === 'sending' && styles.sending]}>
        <Text variant="body" style={mine ? styles.mineText : undefined} selectable>{message.content}</Text>
      </View>
      <Text variant="caption" color="inkMuted" style={[styles.time, mine && styles.timeMine]}>
        {message.status === 'sending' ? t('mobile.messages.sending') : `${formatClock(message.created_at, language)}${mine && read ? ` · ${t('mobile.messages.read')}` : ''}`}
      </Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], paddingVertical: space[2], backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.line },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topThumb: { width: 40, height: 40, borderRadius: 20 },
  menuBtn: { height: 36, paddingHorizontal: space[3], borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  menuPressed: { backgroundColor: colors.surfacePressed },
  shrink: { flexShrink: 1 },
  orderChip: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space[2], maxWidth: '90%', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.line, borderRadius: radii.lg, paddingHorizontal: space[3], paddingVertical: space[2], marginBottom: space[3] },
  quick: { gap: space[2], paddingHorizontal: layout.gutter, paddingBottom: space[2] },
  quickChip: { height: 36, paddingHorizontal: space[3], borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.background, justifyContent: 'center' },
  mineText: { color: colors.background },
  sending: { opacity: 0.6 },
  failed: { opacity: 0.5 },
  flex: { flex: 1 },
  loading: { marginTop: space[10] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8], paddingTop: space[10] },
  list: { paddingHorizontal: layout.gutter, paddingVertical: space[3], flexGrow: 1 },
  bubbleRow: { marginVertical: 3 },
  left: { alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  bubble: { maxWidth: '80%', borderRadius: radii.lg, paddingHorizontal: space[3], paddingVertical: space[2], gap: 2 },
  mine: { backgroundColor: colors.ink, borderBottomRightRadius: radii.xs },
  theirs: { backgroundColor: colors.background, borderBottomLeftRadius: radii.xs },
  time: { marginTop: 2, marginHorizontal: 4 },
  timeMine: { textAlign: 'right' },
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
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
}))

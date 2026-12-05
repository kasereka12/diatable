import { memo } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { ConversationWithParties } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { formatMessageTime } from '@/features/messaging/format'
import { useConversations, useUnreadMessages } from '@/features/messaging/useMessaging'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { MessageCircle } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

/**
 * Inbox (signed-in only; the tab is hidden otherwise): one row per table the
 * customer talked to, most recent first, unread count on the right. Kept
 * live by the inbox listener mounted in the tabs layout.
 */
export default function MessagesScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const conversations = useConversations()
  const pull = usePullRefresh(conversations.refetch)
  const unread = useUnreadMessages()

  if (!session) return <Redirect href="/" />

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">{t('mobile.messages.title')}</Text>
      </View>

      {conversations.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : conversations.isError && !conversations.data ? (
        <View style={styles.empty}>
          <Text variant="title" align="center">{t('mobile.messages.error')}</Text>
          <Button block={false} label={t('mobile.messages.retry')} onPress={() => void conversations.refetch()} />
        </View>
      ) : (
        <FlatList
          data={conversations.data}
          keyExtractor={c => c.id}
          renderItem={({ item }) => <ConversationRow conversation={item} unread={unread.byConversation[item.id] ?? 0} userId={session.user.id} />}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.badge}><Icon icon={MessageCircle} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{t('mobile.messages.empty_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.messages.empty_body')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

const ConversationRow = memo(function ConversationRow({ conversation: c, unread, userId }: { conversation: ConversationWithParties; unread: number; userId: string }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  // The customer sees the table; the (rare) vendor on mobile sees the customer.
  const name = (c.customer_id === userId ? c.restaurant?.name : c.customer?.full_name)?.trim() || '—'
  const time = c.last_message ? formatMessageTime(c.last_message_at, i18n.language, t('mobile.messages.yesterday')) : ''

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: c.id } })}
      accessibilityRole="button"
      accessibilityLabel={unread ? `${name}, ${t('mobile.messages.unread_a11y', { count: unread })}` : name}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <RestaurantPhoto uri={c.restaurant?.image_url ?? null} name={name} style={styles.thumb} initialSize={20} />
      <View style={styles.flex}>
        <View style={styles.line}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>{name}</Text>
          {time ? <Text variant="caption" color={unread ? 'accent' : 'inkMuted'}>{time}</Text> : null}
        </View>
        <View style={styles.line}>
          <Text variant="meta" color={unread ? 'ink' : 'inkMuted'} numberOfLines={1} style={styles.flex}>
            {c.last_message ?? t('mobile.messages.chat_empty', { name })}
          </Text>
          {unread > 0 && (
            <View style={styles.count}>
              <Text variant="label" color="onAccent" tabular>{unread > 99 ? '99+' : unread}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  )
})

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[3] },
  loading: { marginTop: space[10] },
  content: { paddingBottom: space[10], flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: layout.gutter, paddingVertical: space[3] },
  pressed: { backgroundColor: colors.surfacePressed },
  thumb: { width: 52, height: 52, borderRadius: 26 },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: layout.gutter + 52 + space[3] },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

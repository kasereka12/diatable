import { memo, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, TextInput, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { ConversationWithParties, MyOrder } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { formatMessageTime } from '@/features/messaging/format'
import { useConversations, useUnreadMessages } from '@/features/messaging/useMessaging'
import { orderEta, stepKey } from '@/features/orders/orderEta'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { fonts, layout, makeStyles, MAX_FONT_SCALE, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { MessageCircle, Search, X } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

/**
 * Messages: a search over the tables, then the conversation tied to an
 * order in progress as a dark card on top (its step and time), then the
 * other conversations, most recent first. Unread ones stand out (bold,
 * orange time, count). Kept live by the inbox listener in the tabs layout.
 */
export default function MessagesScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const conversations = useConversations()
  const pull = usePullRefresh(conversations.refetch)
  const unread = useUnreadMessages()
  const orders = useMyOrders()
  const [query, setQuery] = useState('')

  const userId = session?.user.id
  const nameOf = (c: ConversationWithParties) => ((c.customer_id === userId ? c.restaurant?.name : c.customer?.full_name)?.trim() || '—')

  // The conversation with a table the customer is waiting for right now.
  const live = useMemo(() => {
    for (const o of orders.active) {
      const c = (conversations.data ?? []).find(x => x.restaurant_id === o.restaurant_id)
      if (c) return { conversation: c, order: o }
    }
    return null
  }, [orders.active, conversations.data])

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (conversations.data ?? [])
      .filter(c => c.id !== live?.conversation.id || !!q)
      .filter(c => !q || nameOf(c).toLowerCase().includes(q))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations.data, live, query, userId])

  if (!session) return <Redirect href="/" />

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">{t('mobile.messages.title')}</Text>
        {(conversations.data?.length ?? 0) > 3 && (
          <View style={styles.search}>
            <Icon icon={Search} size="sm" color="inkMuted" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('mobile.messages.search')}
              placeholderTextColor={colors.inkMuted}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel={t('mobile.messages.search')}
              style={styles.input}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel={t('mobile.home.clear_search')} hitSlop={8}>
                <Icon icon={X} size="sm" color="inkMuted" />
              </Pressable>
            ) : undefined}
          </View>
        )}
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
          data={list}
          keyExtractor={c => c.id}
          ListHeaderComponent={live && !query.trim() ? (
            <Reveal>
              <LiveConversation conversation={live.conversation} order={live.order} name={nameOf(live.conversation)} unread={unread.byConversation[live.conversation.id] ?? 0} />
            </Reveal>
          ) : undefined}
          renderItem={({ item, index }) => (
            <Reveal index={index}>
              <ConversationRow conversation={item} name={nameOf(item)} unread={unread.byConversation[item.id] ?? 0} />
            </Reveal>
          )}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={live ? undefined : (
            <Reveal style={styles.empty}>
              <View style={styles.badge}><Icon icon={MessageCircle} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{query.trim() ? t('mobile.messages.no_match') : t('mobile.messages.empty_title')}</Text>
              {!query.trim() && <Text variant="body" color="inkMuted" align="center">{t('mobile.messages.empty_body')}</Text>}
            </Reveal>
          )}
        />
      )}
    </SafeAreaView>
  )
}

/** The conversation with the table of an order in progress. */
function LiveConversation({ conversation: c, order, name, unread }: { conversation: ConversationWithParties; order: MyOrder; name: string; unread: number }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const eta = orderEta(order)
  const time = eta?.toLocaleTimeString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <Pressable onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: c.id } })} accessibilityRole="button" style={({ pressed }) => [styles.live, pressed && styles.livePressed]}>
      <RestaurantPhoto uri={c.restaurant?.image_url ?? null} name={name} style={styles.liveThumb} initialSize={18} />
      <View style={styles.flex}>
        <Text variant="label" style={styles.liveStep}>{t(stepKey(order))}{time ? ` · ${time}` : ''}</Text>
        <Text variant="bodyStrong" style={styles.white} numberOfLines={1}>{name}</Text>
        {c.last_message ? <Text variant="meta" style={styles.liveSoft} numberOfLines={1}>« {c.last_message} »</Text> : null}
      </View>
      {unread > 0 && <View style={styles.liveCount}><Text variant="label" style={styles.white} tabular>{unread > 99 ? '99+' : unread}</Text></View>}
    </Pressable>
  )
}

const ConversationRow = memo(function ConversationRow({ conversation: c, name, unread }: { conversation: ConversationWithParties; name: string; unread: number }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const time = c.last_message ? formatMessageTime(c.last_message_at, i18n.language, t('mobile.messages.yesterday')) : ''
  const homecook = c.restaurant?.type === 'homecook'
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
          <Text variant={unread ? 'bodyStrong' : 'body'} numberOfLines={1} style={styles.shrink}>{name}</Text>
          {homecook && <View style={styles.chef}><Text variant="caption" style={styles.chefText}>{t('mobile.messages.home_chef')}</Text></View>}
          <View style={styles.flex} />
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
  header: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[2], gap: space[3] },
  search: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 46, borderRadius: 23, backgroundColor: colors.surface, paddingHorizontal: space[4] },
  input: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.ink, paddingVertical: 0 },
  loading: { marginTop: space[10] },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10], flexGrow: 1 },
  live: { flexDirection: 'row', alignItems: 'center', gap: space[3], backgroundColor: '#121212', borderRadius: radii.lg + 4, padding: space[3] + 2, marginTop: space[2], marginBottom: space[2] },
  livePressed: { opacity: 0.9 },
  liveThumb: { width: 48, height: 48, borderRadius: 24 },
  liveStep: { color: '#f0a37e' },
  liveSoft: { color: '#c9c9ce' },
  liveCount: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: '#ea6d38', alignItems: 'center', justifyContent: 'center' },
  white: { color: '#ffffff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { opacity: 0.7 },
  thumb: { width: 52, height: 52, borderRadius: 26 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  chef: { backgroundColor: colors.accentSoft, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1 },
  chefText: { color: colors.accent },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { Notification } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { formatMessageTime } from '@/features/messaging/format'
import { notificationTarget, useNotifications } from '@/features/notifications/useNotifications'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bell, Bike, Info, MessageCircle, ReceiptText, Star, type LucideIcon } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

const TYPE_ICON: Record<Notification['type'], LucideIcon> = {
  order: ReceiptText,
  message: MessageCircle,
  review: Star,
  system: Info,
  info: Info,
}

/** Notifications: order updates, new messages, runs offered. Tapping one opens what it is about. */
export default function NotificationsScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const n = useNotifications()
  const pull = usePullRefresh(n.refetch)

  if (!session) return <Redirect href="/" />

  const open = (item: Notification) => {
    if (!item.is_read) n.markRead.mutate(item.id)
    const target = notificationTarget(item.link)
    if (target) router.push(target)
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.notifications.title')} />
      {n.unread > 0 && (
        <View style={styles.markAll}>
          <Button variant="quiet" block={false} label={t('mobile.notifications.mark_all')} onPress={() => n.markAll.mutate()} />
        </View>
      )}
      {n.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : n.isError && !n.data ? (
        <View style={styles.empty}>
          <Text variant="title" align="center">{t('mobile.notifications.error')}</Text>
          <Button block={false} label={t('mobile.home.retry')} onPress={() => void n.refetch()} />
        </View>
      ) : (
        <FlatList
          data={n.items}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <Row item={item} onPress={() => open(item)} />}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.badge}><Icon icon={Bell} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{t('mobile.notifications.empty_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.notifications.empty_body')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

function Row({ item, onPress }: { item: Notification; onPress: () => void }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const icon = item.link?.startsWith('/livreur') ? Bike : TYPE_ICON[item.type] ?? Info
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.icon, !item.is_read && styles.iconUnread]}>
        <Icon icon={icon} size="sm" color={item.is_read ? 'inkSecondary' : 'onAccent'} />
      </View>
      <View style={styles.flex}>
        <View style={styles.line}>
          <Text variant={item.is_read ? 'body' : 'bodyStrong'} numberOfLines={1} style={styles.flex}>{item.title}</Text>
          <Text variant="caption" color="inkMuted">{formatMessageTime(item.created_at, i18n.language, t('mobile.messages.yesterday'))}</Text>
        </View>
        {item.body ? <Text variant="meta" color="inkMuted" numberOfLines={2}>{item.body}</Text> : null}
      </View>
    </Pressable>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  markAll: { alignItems: 'flex-end', paddingHorizontal: layout.gutter - 8 },
  loading: { marginTop: space[10] },
  content: { paddingBottom: space[10], flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingHorizontal: layout.gutter, paddingVertical: space[3] },
  pressed: { backgroundColor: colors.surfacePressed },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  iconUnread: { backgroundColor: colors.accent },
  flex: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

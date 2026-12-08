import { useMemo } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, SectionList, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { Notification } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { formatMessageTime } from '@/features/messaging/format'
import { notificationTarget, useNotifications } from '@/features/notifications/useNotifications'
import { goBack } from '@/lib/navigation'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { ArrowLeft, Bell, Bike, Info, MessageCircle, ReceiptText, Star, type LucideIcon } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

const TYPE_ICON: Record<Notification['type'], LucideIcon> = {
  order: ReceiptText,
  message: MessageCircle,
  review: Star,
  system: Info,
  info: Info,
}

type Bucket = 'today' | 'yesterday' | 'week' | 'earlier'
const DAY = 24 * 60 * 60_000

/** Day group of a notification, relative to `now` (the time the list was loaded). */
function bucketOf(iso: string, now: number): Bucket {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const at = new Date(iso).getTime()
  if (at >= start.getTime()) return 'today'
  if (at >= start.getTime() - DAY) return 'yesterday'
  if (at >= start.getTime() - 6 * DAY) return 'week'
  return 'earlier'
}

/**
 * Notifications grouped by day (today, yesterday, this week, earlier).
 * Unread ones stand out (bold, tinted icon, orange dot); read ones step
 * back. Tapping one opens what it is about and marks it read.
 */
export default function NotificationsScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const n = useNotifications()
  const pull = usePullRefresh(n.refetch)

  const sections = useMemo(() => {
    const order: Bucket[] = ['today', 'yesterday', 'week', 'earlier']
    const groups = new Map<Bucket, Notification[]>()
    for (const item of n.items) {
      const b = bucketOf(item.created_at, n.dataUpdatedAt)
      groups.set(b, [...(groups.get(b) ?? []), item])
    }
    return order.filter(b => groups.has(b)).map(b => ({ key: b, title: t(`mobile.notifications.group_${b}`), data: groups.get(b) as Notification[] }))
  }, [n.items, n.dataUpdatedAt, t])

  if (!session) return <Redirect href="/" />

  const open = (item: Notification) => {
    if (!item.is_read) n.markRead.mutate(item.id)
    const target = notificationTarget(item.link)
    if (target) router.push(target)
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={styles.roundBtn}>
          <Icon icon={ArrowLeft} size="md" color="ink" />
        </Pressable>
        <View style={styles.flex} />
        {n.unread > 0 && (
          <Pressable onPress={() => n.markAll.mutate()} accessibilityRole="button" style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}>
            <Text variant="label">{t('mobile.notifications.mark_all')}</Text>
          </Pressable>
        )}
      </View>
      <Text variant="display" accessibilityRole="header" style={styles.title}>{t('mobile.notifications.title')}</Text>

      {n.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : n.isError && !n.data ? (
        <View style={styles.empty}>
          <Text variant="title" align="center">{t('mobile.notifications.error')}</Text>
          <Button block={false} label={t('mobile.home.retry')} onPress={() => void n.refetch()} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={item => item.id}
          renderSectionHeader={({ section }) => <Text variant="label" color="inkMuted" style={styles.group}>{section.title}</Text>}
          renderItem={({ item, index }) => <Reveal index={index}><Row item={item} onPress={() => open(item)} /></Reveal>}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <Reveal style={styles.empty}>
              <View style={styles.badge}><Icon icon={Bell} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{t('mobile.notifications.empty_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.notifications.empty_body')}</Text>
            </Reveal>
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
  const unread = !item.is_read
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={unread ? `${t('mobile.notifications.unread_a11y')}, ${item.title}` : item.title}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.icon, unread && styles.iconUnread]}>
        <Icon icon={icon} size="sm" color={unread ? 'accent' : 'inkSecondary'} />
      </View>
      <View style={styles.flex}>
        <Text variant={unread ? 'bodyStrong' : 'body'} color={unread ? 'ink' : 'inkSecondary'} numberOfLines={2}>{item.title}</Text>
        {item.body ? <Text variant="meta" color={unread ? 'inkSecondary' : 'inkMuted'} numberOfLines={2}>{item.body}</Text> : null}
        <Text variant="caption" color="inkMuted">{formatMessageTime(item.created_at, i18n.language, t('mobile.messages.yesterday'))}</Text>
      </View>
      {unread && <View style={styles.dot} />}
    </Pressable>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: layout.gutter, paddingTop: space[2] },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 40, paddingHorizontal: space[4], borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  pillPressed: { backgroundColor: colors.surfacePressed },
  title: { paddingHorizontal: layout.gutter, marginTop: space[3] },
  loading: { marginTop: space[10] },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10], flexGrow: 1 },
  group: { paddingTop: space[5], paddingBottom: space[1] },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { opacity: 0.7 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  iconUnread: { backgroundColor: colors.accentSoft },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, marginTop: 6 },
  flex: { flex: 1, gap: 2 },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))

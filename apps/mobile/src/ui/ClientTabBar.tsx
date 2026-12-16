import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs'
import { icons, radii, space, useColors, useTheme } from '@/theme'
import { CircleUserRound, House, MessageCircle, ReceiptText, Search } from './icons'
import type { LucideIcon } from './icons'
import { router } from 'expo-router'
import { tapFeedback } from '@/lib/haptics'
import { Text } from './Text'

const SIZE = 52

const GLYPHS: Record<string, LucideIcon> = {
  index: House,
  commandes: ReceiptText,
  messages: MessageCircle,
  profil: CircleUserRound,
}

/**
 * Client tab bar (direction validated 2026-12-16, after Uber Eats): round
 * floating buttons with a "Rechercher" pill in the middle. The active tab is
 * a filled black circle. Tabs hidden by the layout (href: null, e.g. Orders
 * without an account) are skipped. The search pill opens Home with its
 * search field focused.
 */
export function ClientTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const colors = useColors()
  const { scheme } = useTheme()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()

  const visible = state.routes.filter((r) => {
    const o = descriptors[r.key]?.options as { href?: unknown; tabBarItemStyle?: { display?: string } } | undefined
    return o?.href !== null && o?.tabBarItemStyle?.display !== 'none' && GLYPHS[r.name]
  })
  const left = visible.filter((r) => r.name === 'index' || r.name === 'commandes')
  const right = visible.filter((r) => r.name === 'messages' || r.name === 'profil')
  const activeName = state.routes[state.index]?.name

  const shadow = Platform.select({
    android: { elevation: 6 },
    default: { shadowColor: '#000', shadowOpacity: scheme === 'dark' ? 0.4 : 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  })
  const raised = scheme === 'dark' ? colors.surface : colors.background

  // Same contract as the default tab bar: emit tabPress, then switch tab.
  const go = (name: string) => {
    const route = state.routes.find((r) => r.name === name)
    if (!route) return
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
    if (activeName !== name && !event.defaultPrevented) navigateToTab(route.key)
  }

  const button = (name: string) => {
    const route = visible.find((r) => r.name === name)!
    const opts = descriptors[route.key].options
    const on = activeName === name
    const Glyph = GLYPHS[name]
    const badge = opts.tabBarBadge
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={opts.title}
        onPress={() => { tapFeedback(); go(name) }}
        hitSlop={4}
        style={[styles.round, shadow, { backgroundColor: on ? colors.action : raised }]}
      >
        <Glyph size={icons.lg} color={on ? colors.onAction : colors.ink} strokeWidth={on ? 2.4 : icons.strokeWidth} />
        {badge != null && (
          <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: raised }]}>
            <Text variant="caption" color="onAccent" style={styles.badgeText} allowFontScaling={false}>{String(badge)}</Text>
          </View>
        )}
      </Pressable>
    )
  }

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) + 6, backgroundColor: colors.background }]}>
      {left.map((r) => button(r.name))}
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t('mobile.home.search_placeholder')}
        onPress={() => { tapFeedback(); router.navigate({ pathname: '/', params: { focus: String(Date.now()) } }) }}
        style={[styles.search, shadow, { backgroundColor: raised }]}
      >
        <Search size={icons.md} color={colors.ink} strokeWidth={2.2} />
        <Text variant="bodyStrong" allowFontScaling={false}>{t('mobile.tabs.search')}</Text>
      </Pressable>
      {right.map((r) => button(r.name))}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], paddingTop: space[2] },
  round: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  search: { flex: 1, height: SIZE, borderRadius: radii.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 2, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 11, lineHeight: 14 },
})

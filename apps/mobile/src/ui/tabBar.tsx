import { StyleSheet, type ColorValue } from 'react-native'
import { colors, fonts, icons } from '@/theme'
import type { LucideIcon } from './icons'

/**
 * Tab bar look (§5): raised paper, sand hairline on top, active item in
 * terracottaDeep, inactive in inkMuted. No system blue, no shadow.
 */
export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.terracottaDeep,
  tabBarInactiveTintColor: colors.inkMuted,
  tabBarStyle: {
    backgroundColor: colors.paperRaised,
    borderTopColor: colors.rule,
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
    shadowOpacity: 0,
  },
  tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 0.2 },
  sceneStyle: { backgroundColor: colors.paper },
} as const

/** tabBarIcon factory: the Lucide glyph in the tint the navigator passes. */
export function tabIcon(Glyph: LucideIcon) {
  function TabIcon({ color }: { color: ColorValue }) {
    // The navigator passes the theme's hex tints (tabScreenOptions), always strings.
    return <Glyph size={icons.lg} color={color as string} strokeWidth={icons.strokeWidth} />
  }
  return TabIcon
}

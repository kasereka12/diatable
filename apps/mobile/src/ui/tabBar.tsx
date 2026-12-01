import { StyleSheet, type ColorValue } from 'react-native'
import { colors, fonts, icons } from '@/theme'
import type { LucideIcon } from './icons'

/**
 * Tab bar (Net): white, hairline on top, active item in ink, inactive in
 * muted grey. No system blue, no shadow.
 */
export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.ink,
  tabBarInactiveTintColor: colors.inkMuted,
  tabBarStyle: {
    backgroundColor: colors.background,
    borderTopColor: colors.line,
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
    shadowOpacity: 0,
  },
  tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
  sceneStyle: { backgroundColor: colors.background },
} as const

/** tabBarIcon factory: the Lucide glyph in the tint the navigator passes. */
export function tabIcon(Glyph: LucideIcon) {
  function TabIcon({ color }: { color: ColorValue }) {
    // The navigator passes the theme's hex tints (tabScreenOptions), always strings.
    return <Glyph size={icons.lg} color={color as string} strokeWidth={icons.strokeWidth} />
  }
  return TabIcon
}

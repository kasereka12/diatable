import { useMemo } from 'react'
import { StyleSheet, type ColorValue } from 'react-native'
import { fonts, icons, useColors } from '@/theme'
import type { LucideIcon } from './icons'

/**
 * Tab bar (Net): background colour, hairline on top, the active tab (icon
 * and label) in the DiaTable accent, inactive ones in muted grey. No system
 * blue, no shadow. Follows light / dark.
 */
export function useTabScreenOptions() {
  const colors = useColors()
  return useMemo(() => ({
    headerShown: false,
    tabBarActiveTintColor: colors.accent,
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
  }), [colors])
}

/** tabBarIcon factory: the Lucide glyph in the tint the navigator passes. */
export function tabIcon(Glyph: LucideIcon) {
  function TabIcon({ color }: { color: ColorValue }) {
    // The navigator passes the theme's hex tints (useTabScreenOptions), always strings.
    return <Glyph size={icons.lg} color={color as string} strokeWidth={icons.strokeWidth} />
  }
  return TabIcon
}

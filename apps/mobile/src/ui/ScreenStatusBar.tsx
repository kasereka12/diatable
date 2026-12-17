import { useCallback, useState } from 'react'
import { StatusBar, type StatusBarStyle } from 'expo-status-bar'
import { useFocusEffect } from 'expo-router'
import { useTheme } from '@/theme'

/**
 * Status bar style for one screen (light text over a dark header or a
 * photo). Mounted only while the screen is focused, so it sits on top of the
 * root layout's <StatusBar> and wins; an imperative setStatusBarStyle() is
 * overwritten as soon as the root re-renders. Unfocused tab screens stay
 * mounted, hence the focus check. "auto" follows the app's theme (which can
 * differ from the system's, e.g. the always-dark driver space).
 */
export function ScreenStatusBar({ style }: { style: StatusBarStyle }) {
  const { scheme } = useTheme()
  const [focused, setFocused] = useState(false)
  useFocusEffect(useCallback(() => {
    setFocused(true)
    return () => setFocused(false)
  }, []))
  return focused ? <StatusBar style={style === 'auto' ? (scheme === 'dark' ? 'light' : 'dark') : style} /> : null
}

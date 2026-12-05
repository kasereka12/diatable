import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, Vibration, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { layout, makeStyles, radii, shadowSoft, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Bell } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { notificationTarget } from './useNotifications'

export interface InAppNotice {
  title: string
  body: string | null
  link: string | null
}

// Tiny event hub: the realtime hook emits, the banner (mounted once at the
// root) listens. Used when push is not available on this device (Expo Go,
// no EAS project yet, permission refused) so the user still sees and feels
// new notifications while the app is open.
const listeners = new Set<(n: InAppNotice) => void>()
export function showInAppNotice(n: InAppNotice) {
  Vibration.vibrate([0, 300, 150, 300])
  listeners.forEach(l => l(n))
}

const VISIBLE_MS = 5000

export function InAppBanner() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const [notice, setNotice] = useState<InAppNotice | null>(null)
  const [y] = useState(() => new Animated.Value(-160))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const onNotice = (n: InAppNotice) => {
      setNotice(n)
      Animated.spring(y, { toValue: 0, useNativeDriver: true }).start()
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(hide, VISIBLE_MS)
    }
    const hide = () => Animated.timing(y, { toValue: -160, duration: 200, useNativeDriver: true }).start(() => setNotice(null))
    listeners.add(onNotice)
    return () => { listeners.delete(onNotice); if (timer.current) clearTimeout(timer.current) }
  }, [y])

  if (!notice) return null
  const open = () => {
    Animated.timing(y, { toValue: -160, duration: 150, useNativeDriver: true }).start(() => setNotice(null))
    router.push(notificationTarget(notice.link) ?? '/notifications')
  }

  return (
    <Animated.View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + space[2], transform: [{ translateY: y }] }]}>
      <Pressable onPress={open} accessibilityRole="alert" style={styles.card}>
        <View style={styles.icon}><Icon icon={Bell} size="sm" color="onAccent" /></View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1}>{notice.title}</Text>
          {notice.body ? <Text variant="meta" color="inkSecondary" numberOfLines={2}>{notice.body}</Text> : null}
        </View>
      </Pressable>
    </Animated.View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { position: 'absolute', left: layout.gutter, right: layout.gutter, zIndex: 1000 },
  card: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radii.lg, backgroundColor: colors.elevated, padding: space[3], ...shadowSoft },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
}))

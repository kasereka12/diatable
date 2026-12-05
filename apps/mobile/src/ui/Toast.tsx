import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { layout, makeStyles, radii, space } from '@/theme'
import { Icon } from './Icon'
import { Check } from './icons'
import { Text } from './Text'

export interface ToastMessage {
  text: string
  /** Optional action on the right (e.g. "Annuler"). */
  action?: { label: string; onPress: () => void }
}

// Event hub: any screen calls showToast(), the <Toast /> mounted once at the
// root shows it at the bottom for a few seconds. Replaces success alerts.
const listeners = new Set<(m: ToastMessage) => void>()
export function showToast(m: ToastMessage) {
  listeners.forEach(l => l(m))
}

const VISIBLE_MS = 2800

export function Toast() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const [msg, setMsg] = useState<ToastMessage | null>(null)
  const [opacity] = useState(() => new Animated.Value(0))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const hide = () => Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setMsg(null))
    const onMsg = (m: ToastMessage) => {
      setMsg(m)
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start()
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(hide, VISIBLE_MS)
    }
    listeners.add(onMsg)
    return () => { listeners.delete(onMsg); if (timer.current) clearTimeout(timer.current) }
  }, [opacity])

  if (!msg) return null
  return (
    <Animated.View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 90, opacity }]}>
      <View style={styles.toast} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <View style={styles.ok}><Icon icon={Check} size={13} color="onAccent" /></View>
        <Text variant="bodyStrong" color="onPhoto" style={styles.flex} numberOfLines={2}>{msg.text}</Text>
        {msg.action && (
          <Pressable
            onPress={() => { msg.action?.onPress(); setMsg(null) }}
            hitSlop={10}
            accessibilityRole="button"
          >
            <Text variant="bodyStrong" style={styles.action}>{msg.action.label}</Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { position: 'absolute', left: layout.gutter, right: layout.gutter, zIndex: 999 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radii.md, backgroundColor: '#121212', paddingHorizontal: space[3], paddingVertical: space[3] },
  ok: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  action: { color: '#fbbf9e' },
}))

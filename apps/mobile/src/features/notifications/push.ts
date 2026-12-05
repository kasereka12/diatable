import { useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import * as Device from 'expo-device'
import { router, useRootNavigationState } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { markNotificationRead, queryKeys, registerPushToken as saveToken, unregisterPushToken as removeToken } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'
import { notificationTarget } from './useNotifications'

// Push notifications: every row the server writes to `notifications` (order
// status, new message, run offered, driver assigned…) also reaches the
// phone when the app is closed, through the send-push edge function. The
// device registers its Expo push token once signed in, and forgets it on
// sign out.

type NotificationsModule = typeof import('expo-notifications')
type NotificationResponse = import('expo-notifications').NotificationResponse

/**
 * Expo Go on Android has no push since SDK 53 and warns as soon as
 * expo-notifications is imported, so the module is only loaded where push
 * can work (development or store builds, and Expo Go on iOS).
 */
const pushSupported = !(Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient)

let notificationsModule: NotificationsModule | null = null
function loadNotifications(): NotificationsModule | null {
  if (!pushSupported) return null
  if (!notificationsModule) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    notificationsModule = require('expo-notifications') as NotificationsModule
    // App open: still show the banner (the in-app bell updates on its own).
    notificationsModule.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    })
  }
  return notificationsModule
}

/** Token registered by this device for the signed-in user, removed on sign out. */
let registeredToken: string | null = null

/** True once this device receives push (then the system shows notifications itself). */
export function hasPushToken(): boolean {
  return registeredToken !== null
}

function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId
}

/**
 * Asks for permission (the system shows its prompt once) and registers the
 * Expo push token for the signed-in user. Silently does nothing on a
 * simulator, in Expo Go on Android, without permission, or before the app
 * is linked to an EAS project (the token needs its projectId).
 */
async function registerPushToken(): Promise<void> {
  const Notifications = loadNotifications()
  if (!Notifications || !Device.isDevice) return

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'DiaTable',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    })
  }

  let { status } = await Notifications.getPermissionsAsync()
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status
  if (status !== 'granted') return

  const projectId = easProjectId()
  if (!projectId) {
    if (__DEV__) console.info('Push: no EAS projectId in app config yet, token not registered (run `eas init`).')
    return
  }

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
  await saveToken(supabase, token, Platform.OS === 'ios' ? 'ios' : 'android')
  registeredToken = token
}

/** Called on sign out, while the session can still delete its own row. */
export async function unregisterPushToken(): Promise<void> {
  const token = registeredToken
  if (!token) return
  registeredToken = null
  await removeToken(supabase, token)
}

/** Last tapped push (also the one that launched the app), null until there is one. */
function useTappedPush(): NotificationResponse | null {
  const [response, setResponse] = useState<NotificationResponse | null>(null)
  useEffect(() => {
    const Notifications = loadNotifications()
    if (!Notifications) return
    let active = true
    void Notifications.getLastNotificationResponseAsync().then(r => { if (active && r) setResponse(r) })
    const sub = Notifications.addNotificationResponseReceivedListener(setResponse)
    return () => { active = false; sub.remove() }
  }, [])
  return response
}

/**
 * Mounted once at the root: registers the device for the signed-in user and
 * opens the right screen when a push is tapped, marking that notification read.
 */
export function usePushNotifications() {
  const { session } = useSession()
  const userId = session?.user.id
  const queryClient = useQueryClient()
  const navigationReady = !!useRootNavigationState()?.key
  const response = useTappedPush()
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!userId) return
    registerPushToken().catch(err => {
      // A failed registration must not break the app; it is retried at next sign-in.
      if (__DEV__) console.warn('Push registration failed', err)
    })
  }, [userId])

  useEffect(() => {
    if (!response || !navigationReady || !userId) return
    const id = response.notification.request.identifier
    if (handled.current === id) return
    handled.current = id

    const data = response.notification.request.content.data as { notificationId?: string; link?: string | null } | undefined
    if (data?.notificationId) {
      void markNotificationRead(supabase, data.notificationId)
        .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.notifications(userId) }))
        .catch(() => { /* best effort */ })
    }
    router.push(notificationTarget(data?.link ?? null) ?? '/notifications')
    void loadNotifications()?.clearLastNotificationResponseAsync()
  }, [response, navigationReady, userId, queryClient])
}

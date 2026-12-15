// First: crash reports cover everything that follows.
import { setSentryUser, wrapRoot } from '@/lib/sentry'
import { useScreenTracking } from '@/lib/analytics'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Stack, SplashScreen } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useIsRestoring } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { SessionProvider, useSession } from '@/auth/SessionProvider'
import { CartProvider } from '@/cart/CartProvider'
import { usePushNotifications } from '@/features/notifications/push'
// Defines the driver background location task at startup (the system may
// restart it without any screen mounted).
import '@/features/driver/backgroundLocation'
// Importing it initialises i18n (synchronously) before any screen renders.
import { useSavedLanguage } from '@/lib/i18n'
import { LocationProvider } from '@/location/LocationProvider'
import { persistOptions, queryClient, useAppStateFocus } from '@/lib/queryClient'
// Before the cache is restored: saved offline actions need their functions.
import { resumeOfflineActions } from '@/lib/offlineActions'
import { useLiveCatalog } from '@/lib/liveCatalog'
import { useSupabaseAutoRefresh } from '@/lib/supabase'
import { ThemeProvider, useTheme } from '@/theme'
import { useAppFonts } from '@/theme/useAppFonts'
import { LaunchScreen } from '@/ui/LaunchScreen'
import { InAppBanner } from '@/features/notifications/InAppBanner'
import { Toast } from '@/ui/Toast'
import { OfflineBanner } from '@/ui/OfflineBanner'

// The native splash stays until the theme is known, then the in-app
// LaunchScreen (DiaTable logo) takes over while fonts and session load.
void SplashScreen.preventAutoHideAsync()

// Modals (cart, sign-in) always open above the client tabs, even when the
// app is reloaded on one of them or reached by a deep link.
/** Longest the launch logo waits for saved data before showing the app anyway. */
const LAUNCH_MAX_MS = 4000

export const unstable_settings = { anchor: '(client)' }

function RootLayout() {
  useSupabaseAutoRefresh()
  useAppStateFocus()

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions} onSuccess={resumeOfflineActions}>
      <LiveCatalog />
      <SafeAreaProvider>
        <ThemeProvider>
          <SessionProvider>
            <LocationProvider>
              <CartProvider>
                <RootStack />
              </CartProvider>
            </LocationProvider>
          </SessionProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  )
}

export default wrapRoot(RootLayout)

/** Refreshes the public catalogue when a restaurant changes something. */
function LiveCatalog() {
  useLiveCatalog()
  return null
}

function RootStack() {
  const { colors, scheme, ready: themeReady } = useTheme()
  const fontsReady = useAppFonts()
  const languageReady = useSavedLanguage()
  const { ready: sessionReady, session, roleLoading } = useSession()
  const restoring = useIsRestoring()
  const userId = session?.user.id ?? null
  useEffect(() => { setSentryUser(userId) }, [userId])
  useScreenTracking()
  const ready = fontsReady && sessionReady && languageReady
  // The logo stays until the saved data is back on screen (cache restored,
  // role known), so the app opens on content, not on a blank page. A slow
  // network (no saved profile yet) does not hold it more than LAUNCH_MAX_MS.
  const [waitedEnough, setWaitedEnough] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setWaitedEnough(true), LAUNCH_MAX_MS)
    return () => clearTimeout(id)
  }, [])
  const contentReady = ready && ((!restoring && !roleLoading) || waitedEnough)
  const [launching, setLaunching] = useState(true)
  const onLaunchDone = useCallback(() => setLaunching(false), [])

  // Hand over from the native splash to the in-app launch screen as soon as
  // the background colour (light/dark) is known.
  useEffect(() => {
    if (themeReady) void SplashScreen.hideAsync()
  }, [themeReady])

  if (!themeReady) return null

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {ready && (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            // Pages slide in from the side (both platforms) and can be swiped back from anywhere on iOS.
            animation: 'slide_from_right',
            animationDuration: 280,
            fullScreenGestureEnabled: true,
          }}
        >
          <Stack.Screen name="(client)" />
          <Stack.Screen name="(driver)" />
          <Stack.Screen name="(vendor)" />
          <Stack.Screen name="(auth)" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="restaurant/[id]" />
          <Stack.Screen name="panier" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="commander" />
          <Stack.Screen name="parametres" />
          <Stack.Screen name="faq" />
          <Stack.Screen name="compte" />
          <Stack.Screen name="favoris" />
          <Stack.Screen name="adresses" />
          <Stack.Screen name="conversation/[id]" />
          <Stack.Screen name="commande/[id]" />
          <Stack.Screen name="commande-envoyee/[id]" options={{ gestureEnabled: false, animation: 'fade_from_bottom' }} />
          <Stack.Screen name="remise/[id]" />
          <Stack.Screen name="avis/[id]" />
          <Stack.Screen name="avis/ecrire" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="avis/livraison/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="contact" />
          <Stack.Screen name="devenir-livreur" />
          <Stack.Screen name="mot-de-passe" />
          <Stack.Screen name="email" />
          <Stack.Screen name="bienvenue" />
          <Stack.Screen name="origine" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="paiement/retour" />
          <Stack.Screen name="plat/[id]" />
        </Stack>
      )}
      {ready && <PushNotifications />}
      {ready && <InAppBanner />}
      {ready && <Toast />}
      {ready && <OfflineBanner />}
      {launching && <LaunchScreen ready={contentReady} onDone={onLaunchDone} />}
    </View>
  )
}

/** Push registration and tap handling, once the navigator exists. */
function PushNotifications() {
  usePushNotifications()
  return null
}

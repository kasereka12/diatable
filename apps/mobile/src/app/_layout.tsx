import '@/lib/i18n'
import { useEffect } from 'react'
import { Stack, SplashScreen } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClientProvider } from '@tanstack/react-query'
import { SessionProvider, useSession } from '@/auth/SessionProvider'
import { CartProvider } from '@/cart/CartProvider'
import { queryClient, useAppStateFocus } from '@/lib/queryClient'
import { useSupabaseAutoRefresh } from '@/lib/supabase'
import { colors } from '@/theme'
import { useAppFonts } from '@/theme/useAppFonts'

// Keep the native splash (logo on background) until fonts and the stored session are ready.
void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  useSupabaseAutoRefresh()
  useAppStateFocus()

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <SessionProvider>
          <CartProvider>
            <RootStack />
          </CartProvider>
        </SessionProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  )
}

function RootStack() {
  const fontsReady = useAppFonts()
  const { ready: sessionReady } = useSession()
  const ready = fontsReady && sessionReady

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(client)" />
        <Stack.Screen name="(driver)" />
        <Stack.Screen name="(auth)" options={{ presentation: 'modal' }} />
        <Stack.Screen name="restaurant/[id]" />
        <Stack.Screen name="panier" options={{ presentation: 'modal' }} />
        <Stack.Screen name="bienvenue" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="paiement/retour" />
      </Stack>
    </>
  )
}

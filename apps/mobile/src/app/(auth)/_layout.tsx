import { Redirect, Stack } from 'expo-router'
import { useSession } from '@/auth/SessionProvider'
import { useColors } from '@/theme'

/** Sign-in / sign-up. Already signed in: back to the app (the client layout redirects drivers). */
export default function AuthLayout() {
  const colors = useColors()
  const { session } = useSession()
  if (session) return <Redirect href="/" />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'slide_from_right', animationDuration: 280 }} />
}

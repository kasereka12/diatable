import { Redirect, Stack } from 'expo-router'
import { useSession } from '@/auth/SessionProvider'
import { colors } from '@/theme'

/** Sign-in / sign-up. Already signed in: back to the app (the client layout redirects drivers). */
export default function AuthLayout() {
  const { session } = useSession()
  if (session) return <Redirect href="/" />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
}

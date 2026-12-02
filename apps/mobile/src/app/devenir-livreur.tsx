import { Redirect } from 'expo-router'
import { useSession } from '@/auth/SessionProvider'
import { DriverApplication } from '@/features/driver/Onboarding'

/** "Become a driver" from the customer profile (signed in). Once sent, the role switch opens the driver space. */
export default function BecomeDriverScreen() {
  const { session, role } = useSession()
  if (!session) return <Redirect href="/connexion" />
  if (role === 'driver') return <Redirect href="/courses" />
  return <DriverApplication showBack />
}

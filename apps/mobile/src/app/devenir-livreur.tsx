import { useState } from 'react'
import { Redirect } from 'expo-router'
import { useSession } from '@/auth/SessionProvider'
import { DriverIntro } from '@/features/driver/DriverIntro'
import { DriverApplication } from '@/features/driver/Onboarding'

/**
 * "Become a driver" from the customer profile (signed in): the introduction
 * first, then the application form. Once sent, the role switch opens the
 * driver space.
 */
export default function BecomeDriverScreen() {
  const { session, role } = useSession()
  const [started, setStarted] = useState(false)
  if (!session) return <Redirect href="/connexion" />
  if (role === 'driver') return <Redirect href="/courses" />
  if (!started) return <DriverIntro onStart={() => setStarted(true)} />
  return <DriverApplication showBack />
}

import { View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { partnerRules } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { RulesView } from '@/features/trust/TrustViews'
import { roleParam, usePartnerStatus } from '@/features/trust/useTrust'
import { goBack } from '@/lib/navigation'
import { useColors } from '@/theme'
import { ScreenHeader } from '@/ui/ScreenHeader'

/** The rules of the role (driver rules, Home Chef quality rules), to accept. */
export default function RulesScreen() {
  const colors = useColors()
  const { i18n } = useTranslation()
  const { session } = useSession()
  const role = roleParam(useLocalSearchParams<{ role?: string }>().role)
  const status = usePartnerStatus(role)
  if (!session) return <Redirect href="/connexion" />
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={partnerRules(role, i18n.language).title} />
      <RulesView role={role} version={status.data?.terms_version ?? 1} onAccepted={goBack} />
    </View>
  )
}

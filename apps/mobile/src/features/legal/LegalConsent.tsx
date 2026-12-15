import { Linking } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SITE_URL } from '@/lib/env'
import { makeStyles } from '@/theme'
import { Text } from '@/ui/Text'

/**
 * "By creating an account / placing the order, you accept…" line with links
 * to the terms (app screens) and the privacy policy (website).
 */
export function LegalConsent({ kind }: { kind: 'signup' | 'order' }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const link = (label: string, onPress: () => void) => (
    <Text variant="caption" style={styles.link} accessibilityRole="link" onPress={onPress} suppressHighlighting>{label}</Text>
  )

  return (
    <Text variant="caption" color="inkMuted" align="center">
      {kind === 'order' ? (
        <>{t('legal.accept_order')} {link(t('legal.cgv_link'), () => router.push('/legal/cgv'))}.</>
      ) : (
        <>
          {t('legal.accept_signup')} {link(t('legal.cgu_link'), () => router.push('/legal/cgu'))}
          {SITE_URL ? <> {t('legal.and_the')} {link(t('legal.privacy_link'), () => void Linking.openURL(`${SITE_URL}/confidentialite`))}</> : null}.
        </>
      )}
    </Text>
  )
}

const useStyles = makeStyles(colors => ({
  link: { color: colors.accent, textDecorationLine: 'underline' },
}))

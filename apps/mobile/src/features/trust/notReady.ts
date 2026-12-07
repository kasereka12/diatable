import { Alert } from 'react-native'
import { router, type Href } from 'expo-router'
import type { TFunction } from 'i18next'
import type { PartnerRole } from '@diatable/core'

/** The database refused (available / open) because the partner file is not complete. */
export function isNotReady(error: unknown): boolean {
  const message = (error as { message?: string } | null)?.message ?? String(error ?? '')
  return message.includes('partner_not_ready')
}

/** Explains why and offers to open the checklist. Returns true when it handled the error. */
export function alertIfNotReady(error: unknown, role: PartnerRole, t: TFunction): boolean {
  if (!isNotReady(error)) return false
  Alert.alert(t('mobile.trust.not_ready_title'), t(`mobile.trust.not_ready_${role}`), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('mobile.trust.open_file'), onPress: () => router.push(`/activation?role=${role}` as Href) },
  ])
  return true
}

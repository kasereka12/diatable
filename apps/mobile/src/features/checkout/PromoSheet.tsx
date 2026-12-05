import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '@/ui/BottomSheet'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/**
 * "J'ai un code promo" in a sheet: type the code, Appliquer. The result
 * (applied or why not) comes back from the checkout's promo check; the sheet
 * closes by itself once the code is accepted. Mounted fresh on each opening
 * (key in the parent), so the field starts empty.
 */
export function PromoSheet({ visible, checking, error, applied, onClose, onApply }: {
  visible: boolean
  checking: boolean
  /** Why the last code was refused, already translated. */
  error: string | null
  applied: boolean
  onClose: () => void
  onApply: (code: string) => void
}) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')

  useEffect(() => { if (visible && applied) onClose() }, [visible, applied, onClose])

  return (
    <BottomSheet visible={visible} title={t('mobile.checkout.promo_title')} subtitle={t('mobile.checkout.promo_sheet_hint')} onClose={onClose}>
      <TextField
        label={t('mobile.checkout.promo_label')}
        placeholder={t('mobile.checkout.promo_placeholder')}
        value={code}
        onChangeText={v => setCode(v.toUpperCase())}
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus
        onSubmitEditing={() => code.trim() && onApply(code.trim())}
      />
      {error && <Text variant="meta" color="danger">{error}</Text>}
      <Button large label={t('mobile.checkout.promo_apply')} loading={checking} disabled={!code.trim()} onPress={() => onApply(code.trim())} />
    </BottomSheet>
  )
}

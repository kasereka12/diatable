import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { makeStyles, radii, space } from '@/theme'
import { BottomSheet } from '@/ui/BottomSheet'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Briefcase, Heart, House, MapPin } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

type Preset = 'home' | 'work' | 'family' | 'other'

/**
 * "Enregistrer cette adresse" in a sheet: the address, a name picked in one
 * tap (Maison, Travail, Famille) or typed (Autre), then Enregistrer.
 */
export function SaveAddressSheet({ visible, address, firstOne, saving, onClose, onSave }: {
  visible: boolean
  address: string
  /** No saved address yet: "Maison" is preselected. */
  firstOne: boolean
  saving: boolean
  onClose: () => void
  onSave: (label: string) => void
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  const [preset, setPreset] = useState<Preset>(firstOne ? 'home' : 'other')
  const [custom, setCustom] = useState('')

  const presets: { key: Preset; label: string; icon: typeof House }[] = [
    { key: 'home', label: t('mobile.addresses.home'), icon: House },
    { key: 'work', label: t('mobile.addresses.work'), icon: Briefcase },
    { key: 'family', label: t('mobile.addresses.family'), icon: Heart },
    { key: 'other', label: t('mobile.addresses.other'), icon: MapPin },
  ]
  const label = preset === 'other' ? custom.trim() : presets.find(p => p.key === preset)!.label

  return (
    <BottomSheet visible={visible} title={t('mobile.addresses.save_title')} subtitle={address} onClose={onClose}>
      <View style={styles.grid}>
        {presets.map(p => {
          const on = preset === p.key
          return (
            <Pressable key={p.key} onPress={() => setPreset(p.key)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.tile, on && styles.tileOn]}>
              <Icon icon={p.icon} size="md" color={on ? 'accent' : 'inkSecondary'} />
              <Text variant="label" color={on ? 'ink' : 'inkSecondary'}>{p.label}</Text>
            </Pressable>
          )
        })}
      </View>
      {preset === 'other' && (
        <TextField label={t('mobile.addresses.label')} placeholder={t('mobile.addresses.label_placeholder')} value={custom} onChangeText={setCustom} maxLength={40} autoFocus />
      )}
      <Button large label={t('mobile.addresses.save')} loading={saving} disabled={!label} onPress={() => onSave(label)} />
    </BottomSheet>
  )
}

const useStyles = makeStyles(colors => ({
  grid: { flexDirection: 'row', gap: space[2] },
  tile: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: space[3], borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 2, borderColor: 'transparent' },
  tileOn: { borderColor: colors.accent, backgroundColor: colors.background },
}))

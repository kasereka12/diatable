import { Pressable, Switch, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { OptionGroupDraft } from '@diatable/core'
import { makeStyles, radii, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Minus, Plus, X } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

const emptyOption = () => ({ name: '', price: '', is_available: true })
export const emptyOptionGroup = (): OptionGroupDraft => ({ name: '', required: false, max: '1', options: [emptyOption()] })

/**
 * The dish's choices (size, side, drink…): each group has a name, is
 * required or not, allows up to N picks, and lists options with an extra
 * price and an availability switch. Checked by core toOptionGroups on save.
 */
export function DishOptionsEditor({ value, onChange }: { value: OptionGroupDraft[]; onChange: (v: OptionGroupDraft[]) => void }) {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()

  const setGroup = (i: number, patch: Partial<OptionGroupDraft>) => onChange(value.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const setOption = (i: number, k: number, patch: Partial<OptionGroupDraft['options'][number]>) =>
    setGroup(i, { options: value[i].options.map((o, j) => (j === k ? { ...o, ...patch } : o)) })

  return (
    <View style={styles.wrap}>
      {value.map((g, i) => {
        const max = Math.max(1, parseInt(g.max) || 1)
        const count = Math.max(1, g.options.filter(o => o.name.trim()).length)
        return (
          <View key={i} style={styles.group}>
            <View style={styles.groupHead}>
              <View style={styles.flex}>
                <TextField label={t('vd.options_group_name')} value={g.name} onChangeText={v => setGroup(i, { name: v })} maxLength={60} placeholder={t('vd.options_group_placeholder')} />
              </View>
              <Pressable onPress={() => onChange(value.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={t('vd.options_remove_group')} hitSlop={8} style={styles.iconButton}>
                <Icon icon={X} size={18} color="inkSecondary" />
              </Pressable>
            </View>

            <View style={styles.settings}>
              <View style={styles.setting}>
                <Text variant="meta" color="inkSecondary" style={styles.flex}>{t('vd.options_required')}</Text>
                <Switch
                  value={g.required}
                  onValueChange={v => setGroup(i, { required: v })}
                  trackColor={{ true: colors.success, false: colors.surfacePressed }}
                  accessibilityLabel={t('vd.options_required')}
                />
              </View>
              <View style={styles.setting}>
                <Text variant="meta" color="inkSecondary" style={styles.flex}>{t('vd.options_max')}</Text>
                <View style={styles.stepper}>
                  <Pressable onPress={() => setGroup(i, { max: String(Math.max(1, max - 1)) })} disabled={max <= 1} accessibilityRole="button" accessibilityLabel={`${t('vd.options_max')} −`} hitSlop={6} style={[styles.step, max <= 1 && styles.dim]}>
                    <Icon icon={Minus} size={16} color="ink" />
                  </Pressable>
                  <Text variant="bodyStrong" tabular style={styles.stepValue}>{max}</Text>
                  <Pressable onPress={() => setGroup(i, { max: String(Math.min(count, max + 1)) })} disabled={max >= count} accessibilityRole="button" accessibilityLabel={`${t('vd.options_max')} +`} hitSlop={6} style={[styles.step, max >= count && styles.dim]}>
                    <Icon icon={Plus} size={16} color="ink" />
                  </Pressable>
                </View>
              </View>
            </View>

            {g.options.map((o, k) => (
              <View key={k} style={styles.option}>
                <View style={styles.optionName}>
                  <TextField label={t('vd.options_option_name')} value={o.name} onChangeText={v => setOption(i, k, { name: v })} maxLength={60} placeholder={t('vd.options_option_placeholder')} />
                </View>
                <View style={styles.optionPrice}>
                  <TextField label={t('vd.options_option_price')} value={o.price} onChangeText={v => setOption(i, k, { price: v })} keyboardType="decimal-pad" placeholder="0" />
                </View>
                <View style={styles.optionSide}>
                  <Text variant="caption" color="inkMuted">{t('vd.options_available_short')}</Text>
                  <Switch
                    value={o.is_available}
                    onValueChange={v => setOption(i, k, { is_available: v })}
                    trackColor={{ true: colors.success, false: colors.surfacePressed }}
                    accessibilityLabel={`${t('vd.options_available')} ${o.name}`}
                  />
                </View>
                {g.options.length > 1 && (
                  <Pressable onPress={() => setGroup(i, { options: g.options.filter((_, j) => j !== k) })} accessibilityRole="button" accessibilityLabel={t('vd.options_remove_option')} hitSlop={8} style={styles.removeOption}>
                    <Icon icon={X} size={16} color="inkMuted" />
                  </Pressable>
                )}
              </View>
            ))}

            <Pressable onPress={() => setGroup(i, { options: [...g.options, emptyOption()] })} accessibilityRole="button" hitSlop={4} style={styles.link}>
              <Icon icon={Plus} size={16} color="accent" />
              <Text variant="label" color="accent">{t('vd.options_add_option')}</Text>
            </Pressable>
          </View>
        )
      })}

      <Pressable onPress={() => onChange([...value, emptyOptionGroup()])} accessibilityRole="button" style={({ pressed }) => [styles.addGroup, pressed && styles.dim]}>
        <Icon icon={Plus} size={18} color="ink" />
        <Text variant="label">{t('vd.options_add_group')}</Text>
      </Pressable>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { gap: space[3] },
  group: { gap: space[3], padding: space[4], borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line },
  groupHead: { flexDirection: 'row', alignItems: 'flex-end', gap: space[2] },
  iconButton: { width: 44, height: 52, alignItems: 'center', justifyContent: 'center' },
  settings: { gap: space[2] },
  setting: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 40 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 20, textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'flex-end', gap: space[2], flexWrap: 'wrap' },
  optionName: { flex: 1, minWidth: 140 },
  optionPrice: { width: 96 },
  optionSide: { alignItems: 'center', gap: 2, paddingBottom: space[2] },
  removeOption: { height: 52, justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: space[1], paddingVertical: space[1] },
  addGroup: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], minHeight: 48,
    borderRadius: radii.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line,
  },
  flex: { flex: 1 },
  dim: { opacity: 0.4 },
}))

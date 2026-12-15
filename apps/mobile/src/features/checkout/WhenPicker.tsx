import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { DeliverySlot } from '@diatable/core'
import { makeStyles, radii, space } from '@/theme'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'

export type When = 'now' | 'later'

/**
 * "Quand ?": as soon as possible, or a 30-minute slot today or tomorrow.
 * When the table is closed right now, only "Programmer" is offered.
 */
export function WhenPicker({ when, onWhen, slots, day, onDay, slot, onSlot, closedNow, bare }: {
  when: When
  onWhen: (w: When) => void
  slots: DeliverySlot[]
  day: 0 | 1
  onDay: (d: 0 | 1) => void
  slot: string | null
  onSlot: (iso: string) => void
  closedNow: boolean
  /** Inside a card that already shows the title. */
  bare?: boolean
}) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'en' ? 'en-GB' : 'fr-FR'
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  const days = ([0, 1] as const).filter(d => slots.some(s => s.day === d))
  const shown = slots.filter(s => s.day === day)

  return (
    <View style={styles.block}>
      {!bare && <Text variant="title">{t('mobile.checkout.when_title')}</Text>}
      {closedNow ? (
        <Text variant="meta" color="accent">{t('mobile.checkout.when_closed')}</Text>
      ) : (
        <Segmented
          options={[{ value: 'now', label: t('mobile.checkout.when_now') }, { value: 'later', label: t('mobile.checkout.when_later') }]}
          value={when}
          onChange={onWhen}
        />
      )}
      {when === 'later' && (slots.length === 0 ? (
        <Text variant="meta" color="inkMuted">{t('mobile.checkout.when_none')}</Text>
      ) : (
        <>
          <View style={styles.row}>
            {days.map(d => (
              <Pressable key={d} onPress={() => onDay(d)} accessibilityRole="radio" accessibilityState={{ checked: day === d }} style={[styles.chip, day === d && styles.chipOn]}>
                <Text variant="label" color={day === d ? 'onAccent' : 'ink'}>{d === 0 ? t('mobile.checkout.when_today') : t('mobile.checkout.when_tomorrow')}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slots}>
            {shown.map(s => {
              const iso = s.start.toISOString()
              const on = slot === iso
              return (
                <Pressable key={iso} onPress={() => onSlot(iso)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.chip, on && styles.chipOn]}>
                  <Text variant="label" color={on ? 'onAccent' : 'ink'} tabular>{time(s.start)}–{time(s.end)}</Text>
                </Pressable>
              )
            })}
          </ScrollView>
          {slot && (() => {
            const s = slots.find(x => x.start.toISOString() === slot)
            return s ? (
              <Text variant="meta" color="inkSecondary">
                {t('mobile.checkout.when_summary', { day: s.day === 0 ? t('mobile.checkout.when_today') : t('mobile.checkout.when_tomorrow'), from: time(s.start), to: time(s.end) })}
              </Text>
            ) : null
          })()}
        </>
      ))}
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  block: { gap: space[3] },
  row: { flexDirection: 'row', gap: space[2] },
  slots: { gap: space[2], paddingVertical: 2 },
  chip: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[3], height: 36, borderRadius: radii.pill, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
}))

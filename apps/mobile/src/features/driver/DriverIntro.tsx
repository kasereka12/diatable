import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { goBack } from '@/lib/navigation'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Icon } from '@/ui/Icon'
import { ArrowLeft, Bike, Check } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

// Flat black band: the driver space is dark, like the Uber Driver app.
const HEADER = '#000000'

/**
 * "Become a driver", before the form: what it is (free hours, up to 3 runs at
 * once, the full price of each run), the four steps (profile, file, deposit,
 * first run) and what is needed. "Start" opens the application form.
 */
export function DriverIntro({ onStart }: { onStart: () => void }) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  const steps = ['profile', 'file', 'deposit', 'first'] as const
  const needs = ['moto', 'licence', 'id', 'phone'] as const

  return (
    <View style={styles.screen}>
      {/* Light status bar text over the dark band. */}
      <ScreenStatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <View style={[styles.header, { paddingTop: insets.top + space[3] }]}>
          <View style={styles.overscroll} />
          <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={styles.back}>
            <Icon icon={ArrowLeft} size="md" color="onPhoto" />
          </Pressable>
          <View style={styles.badge}><Icon icon={Bike} size="lg" color="onAction" /></View>
          <Reveal>
            <Text variant="display" style={[styles.white, styles.title]} accessibilityRole="header">{t('mobile.driver_intro.title')}</Text>
            <Text variant="body" style={styles.soft}>{t('mobile.driver_intro.body')}</Text>
          </Reveal>
          <View style={styles.perks}>
            {(['hours', 'runs', 'price'] as const).map((p, i) => (
              <Reveal key={p} index={i} style={styles.perk}>
                <Text variant="name" style={styles.white}>{t(`mobile.driver_intro.perk_${p}`)}</Text>
                <Text variant="caption" style={styles.soft}>{t(`mobile.driver_intro.perk_${p}_sub`)}</Text>
              </Reveal>
            ))}
          </View>
        </View>

        <View style={styles.body}>
          <Text variant="title">{t('mobile.driver_intro.how')}</Text>
          <View>
            {steps.map((s, i) => {
              const last = i === steps.length - 1
              return (
                <Reveal key={s} index={i} style={styles.step}>
                  <View style={styles.rail}>
                    <View style={[styles.dot, last && styles.dotLast]}>
                      {last ? <Icon icon={Check} size="sm" color="onPhoto" /> : <Text variant="label" style={styles.white}>{i + 1}</Text>}
                    </View>
                    {!last && <View style={styles.line} />}
                  </View>
                  <View style={styles.stepText}>
                    <Text variant="bodyStrong">{t(`mobile.driver_intro.step_${s}`)}</Text>
                    <Text variant="meta" color="inkMuted">{t(`mobile.driver_intro.step_${s}_sub`)}</Text>
                  </View>
                </Reveal>
              )
            })}
          </View>

          <View style={styles.needs}>
            <Text variant="bodyStrong">{t('mobile.driver_intro.needs')}</Text>
            <View style={styles.needGrid}>
              {needs.map(n => (
                <View key={n} style={styles.need}>
                  <View style={styles.needDot} />
                  <Text variant="bodyStrong">{t(`mobile.driver_intro.need_${n}`)}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space[3] }]}>
        <Button large label={t('mobile.driver_intro.start')} onPress={onStart} />
        <Text variant="caption" color="inkMuted" align="center">{t('mobile.driver_intro.later')}</Text>
      </View>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  white: { color: '#ffffff' },
  soft: { color: '#9d9da4' },
  header: { backgroundColor: HEADER, paddingHorizontal: layout.gutter, paddingBottom: space[6], gap: space[4], borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet },
  overscroll: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000, backgroundColor: HEADER },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  badge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, lineHeight: 35, marginBottom: space[2] },
  perks: { flexDirection: 'row', gap: space[2] },
  perk: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radii.lg, padding: space[3], gap: 2 },
  body: { paddingHorizontal: layout.gutter, paddingTop: space[6], gap: space[5] },
  step: { flexDirection: 'row', gap: space[3] },
  rail: { alignItems: 'center', width: 32 },
  dot: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center' },
  dotLast: { backgroundColor: colors.action },
  line: { width: 2, flex: 1, backgroundColor: colors.line, marginVertical: 4 },
  stepText: { flex: 1, paddingBottom: space[4], gap: 2 },
  needs: { backgroundColor: colors.surface, borderRadius: radii.lg + 4, padding: space[4], gap: space[3] },
  needGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[3] },
  need: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  needDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.action },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: layout.gutter, paddingTop: space[3], gap: space[2], backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.line },
}))

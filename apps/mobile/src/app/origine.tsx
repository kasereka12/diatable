import { Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { ORIGINS } from '@diatable/core'
import { setOrigin, useOrigin } from '@/features/origin/useOrigin'
import { tapFeedback } from '@/lib/haptics'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

/**
 * "Vous venez d'où ?": asked once at first launch (and from the profile).
 * Home then puts the tables of that cuisine first ("Ce soir, comme à Dakar").
 */
export default function OriginScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { origin } = useOrigin()

  const choose = (code: string | 'none') => {
    tapFeedback()
    void setOrigin(code)
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="display">{t('mobile.origin.title')}</Text>
        <Text variant="body" color="inkSecondary">{t('mobile.origin.body')}</Text>
        <View style={styles.grid}>
          {ORIGINS.map(o => {
            const on = origin?.code === o.code
            return (
              <Pressable key={o.code} onPress={() => choose(o.code)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.cell, on && styles.cellOn]}>
                <Text style={styles.flag}>{o.flag}</Text>
                <Text variant="meta" align="center" numberOfLines={1}>{t(`mobile.origin.country_${o.code}`)}</Text>
              </Pressable>
            )
          })}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button variant="secondary" label={t('mobile.origin.discover')} onPress={() => choose('none')} />
      </View>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[6], paddingBottom: space[6], gap: space[3] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[3] },
  cell: { width: '31.5%', alignItems: 'center', gap: 4, paddingVertical: space[3], borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 2, borderColor: 'transparent' },
  cellOn: { borderColor: colors.accent, backgroundColor: colors.background },
  flag: { fontSize: 30, lineHeight: 38 },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3] },
}))

import { useState } from 'react'
import { LayoutAnimation, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { FAQ_CATEGORIES, FAQS } from '@diatable/core'
import { layout, makeStyles, radii, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { ChevronDown } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

/** Client-facing categories: the vendor questions stay on the website. */
const MOBILE_CATEGORIES = FAQ_CATEGORIES.filter(c => c.id !== 'vendeurs')

/**
 * FAQ from @diatable/core (same content as the website's help page and chat),
 * grouped by category, one answer open at a time.
 */
export default function FaqScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | null>(null)

  const toggle = (key: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
    setOpen(current => (current === key ? null : key))
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.faq.title')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="body" color="inkSecondary">{t('mobile.faq.intro')}</Text>
        {MOBILE_CATEGORIES.map(category => (
          <View key={category.id} style={styles.section}>
            <Text variant="title" accessibilityRole="header">{category.label}</Text>
            <View style={styles.card}>
              {(FAQS[category.id] ?? []).map((entry, i) => {
                const key = `${category.id}-${i}`
                const expanded = open === key
                return (
                  <View key={key} style={i > 0 ? styles.divided : undefined}>
                    <Pressable
                      onPress={() => toggle(key)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      style={({ pressed }) => [styles.question, pressed && styles.pressed]}
                    >
                      <Text variant="bodyStrong" style={styles.flex}>{entry.q}</Text>
                      <View style={expanded ? styles.chevronOpen : undefined}>
                        <Icon icon={ChevronDown} size="md" color="inkMuted" />
                      </View>
                    </Pressable>
                    {expanded && (
                      <Text variant="body" color="inkSecondary" style={styles.answer}>{entry.a}</Text>
                    )}
                  </View>
                )
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[6] },
  section: { gap: space[3] },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, overflow: 'hidden' },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  question: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[4] },
  pressed: { backgroundColor: colors.surfacePressed },
  flex: { flex: 1 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  answer: { paddingHorizontal: space[4], paddingBottom: space[4] },
}))

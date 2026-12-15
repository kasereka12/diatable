import { ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { getLegalDoc, isLegalDocId, LEGAL_DOC_IDS } from '@diatable/core'
import { layout, makeStyles, radii, space } from '@/theme'
import { FileText } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

/**
 * Terms of use, terms of sale and legal notice (@diatable/core, same text as
 * the website), shown in the app so they open offline too.
 */
export default function LegalScreen() {
  const styles = useStyles()
  const { i18n, t } = useTranslation()
  const { doc: param } = useLocalSearchParams<{ doc?: string }>()
  if (!isLegalDocId(param)) return <Redirect href="/parametres" />

  const doc = getLegalDoc(param, i18n.language)
  const others = LEGAL_DOC_IDS.filter(id => id !== param)

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={doc.title} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Text variant="meta" color="inkMuted">{t('legal.updated', { date: doc.updated })}</Text>
          <Text variant="body" color="inkSecondary">{doc.intro}</Text>
        </View>

        {doc.sections.map(section => (
          <View key={section.title} style={styles.section}>
            <Text variant="title" accessibilityRole="header">{section.title}</Text>
            <View style={styles.card}>
              {section.body.map((paragraph, i) => paragraph.startsWith('- ') ? (
                <View key={i} style={styles.bullet}>
                  <Text variant="body" color="inkSecondary">{'•'}</Text>
                  <Text variant="body" color="inkSecondary" style={styles.flex}>{paragraph.slice(2)}</Text>
                </View>
              ) : (
                <Text key={i} variant="body" color="inkSecondary">{paragraph}</Text>
              ))}
            </View>
          </View>
        ))}

        <ListSection title={t('legal.other_docs')}>
          {others.map((id, i) => (
            <View key={id}>
              {i > 0 && <ListDivider />}
              <ListRow icon={FileText} title={getLegalDoc(id, i18n.language).title} onPress={() => router.replace(`/legal/${id}`)} />
            </View>
          ))}
        </ListSection>
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[6] },
  head: { gap: space[2] },
  section: { gap: space[3] },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: space[4], gap: space[3] },
  bullet: { flexDirection: 'row', gap: space[2], paddingLeft: space[1] },
  flex: { flex: 1 },
}))

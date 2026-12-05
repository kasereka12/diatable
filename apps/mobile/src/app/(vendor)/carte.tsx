import { useMemo } from 'react'
import { RefreshControl, SectionList, Switch, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { VendorDish } from '@diatable/core'
import { useVendorMenu, useVendorTable } from '@/features/vendor/useVendor'
import { layout, makeStyles, space, useColors } from '@/theme'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

/**
 * Vendor menu: each dish with a switch to make it unavailable for the day
 * (sold out) in one gesture. Editing dishes stays on the web dashboard.
 */
export default function VendorMenuScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { restaurant } = useVendorTable()
  const { menu, toggle } = useVendorMenu(restaurant.id)
  const pull = usePullRefresh(menu.refetch)

  const sections = useMemo(() => {
    const map = new Map<string, VendorDish[]>()
    for (const d of menu.data ?? []) map.set(d.category || '—', [...(map.get(d.category || '—') ?? []), d])
    return [...map.entries()].map(([title, data]) => ({ title, data }))
  }, [menu.data])
  const off = (menu.data ?? []).filter(d => !d.is_available).length

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <SectionList
        sections={sections}
        keyExtractor={d => d.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display" accessibilityRole="header">{t('mobile.vendor.menu_title')}</Text>
            <Text variant="meta" color="inkMuted">{off > 0 ? t('mobile.vendor.menu_off', { count: off }) : t('mobile.vendor.menu_hint')}</Text>
          </View>
        }
        renderSectionHeader={({ section }) => <Text variant="label" color="inkMuted" style={styles.section}>{section.title}</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text variant="bodyStrong" color={item.is_available ? 'ink' : 'inkMuted'} numberOfLines={1}>{item.name}</Text>
              <Text variant="meta" color="inkMuted">
                {`${Number(item.price).toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD`}{item.is_available ? '' : ` · ${t('mobile.vendor.sold_out')}`}
              </Text>
            </View>
            <Switch
              value={item.is_available}
              onValueChange={v => toggle.mutate({ dish: item, available: v })}
              trackColor={{ true: colors.success, false: colors.surfacePressed }}
              accessibilityLabel={t('mobile.vendor.available_a11y', { name: item.name })}
            />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListEmptyComponent={!menu.isPending ? <Text variant="body" color="inkMuted" align="center">{t('mobile.vendor.menu_empty')}</Text> : undefined}
        stickySectionHeadersEnabled={false}
      />
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10] },
  header: { paddingTop: space[5], paddingBottom: space[2], gap: space[1] },
  section: { paddingTop: space[5], paddingBottom: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  flex: { flex: 1 },
  divider: { height: 1, backgroundColor: colors.line },
}))

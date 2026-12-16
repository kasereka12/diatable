import { useMemo } from 'react'
import { Alert, Linking, Pressable, RefreshControl, SectionList, Switch, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { FREE_PLAN_DISH_LIMIT, prepWindow, type VendorDish } from '@diatable/core'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { useVendorMenu, useVendorPlan, useVendorTable } from '@/features/vendor/useVendor'
import { SITE_URL } from '@/lib/env'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Plus } from '@/ui/icons'
import { LoadError } from '@/ui/LoadError'
import { Text } from '@/ui/Text'

const money = (n: number, lang: string) => `${Number(n).toFixed(2).replace('.', lang === 'fr' ? ',' : '.')} MAD`

/**
 * Vendor menu: dishes by category. A tap opens the dish editor
 * (/plat/<id>), the switch makes a dish unavailable for the day (sold out)
 * in one gesture, "+" adds a dish (free plan: FREE_PLAN_DISH_LIMIT dishes).
 */
export default function VendorMenuScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { restaurant } = useVendorTable()
  const { menu, toggle } = useVendorMenu(restaurant.id)
  const plan = useVendorPlan()
  const pull = usePullRefresh(menu.refetch)

  const dishes = useMemo(() => menu.data ?? [], [menu.data])
  const sections = useMemo(() => {
    const map = new Map<string, VendorDish[]>()
    for (const d of dishes) map.set(d.category || '—', [...(map.get(d.category || '—') ?? []), d])
    return [...map.entries()].map(([title, data]) => ({ title, data }))
  }, [dishes])
  const off = dishes.filter(d => !d.is_available).length
  const noPrep = dishes.filter(d => !prepWindow(d.prep_time_min, d.prep_time_max)).length
  const isFree = (plan.data ?? 'free') === 'free'
  const atLimit = isFree && dishes.length >= FREE_PLAN_DISH_LIMIT

  const open = (id: string, category?: string) =>
    router.push({ pathname: '/plat/[id]', params: { id, table: restaurant.id, ...(category ? { category } : {}) } })

  const add = (category?: string) => {
    if (atLimit) {
      Alert.alert(t('mobile.vendor_menu.limit_title'), t('mobile.vendor_menu.limit_body', { count: FREE_PLAN_DISH_LIMIT }), [
        { text: t('common.close'), style: 'cancel' },
        ...(SITE_URL ? [{ text: t('mobile.vendor_menu.limit_cta'), onPress: () => void Linking.openURL(`${SITE_URL}/tableau-de-bord`) }] : []),
      ])
      return
    }
    open('nouveau', category)
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <SectionList
        sections={sections}
        keyExtractor={d => d.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text variant="display" accessibilityRole="header" style={styles.flex}>{t('mobile.vendor.menu_title')}</Text>
              <Pressable
                onPress={() => add()}
                accessibilityRole="button"
                accessibilityLabel={t('vd.add_dish')}
                hitSlop={6}
                style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
              >
                <Icon icon={Plus} size="md" color="onAccent" />
              </Pressable>
            </View>
            <Text variant="meta" color="inkMuted">
              {off > 0 ? t('mobile.vendor.menu_off', { count: off }) : t('mobile.vendor_menu.hint')}
            </Text>
            {isFree && dishes.length > 0 && (
              <Text variant="caption" color={atLimit ? 'accent' : 'inkMuted'}>
                {t('mobile.vendor_menu.plan_count', { count: dishes.length, max: FREE_PLAN_DISH_LIMIT })}
              </Text>
            )}
            {noPrep > 0 && (
              <View style={styles.banner}>
                <Text variant="meta" color="inkSecondary">{t('vd.prep_missing_banner', { count: noPrep })}</Text>
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => <Text variant="label" color="inkMuted" style={styles.section}>{section.title}</Text>}
        renderItem={({ item }) => {
          const missingPrep = !prepWindow(item.prep_time_min, item.prep_time_max)
          const price = item.promo_price != null
            ? `${money(item.promo_price, i18n.language)} · ${t('mobile.vendor_menu.promo_short')}`
            : money(item.price, i18n.language)
          return (
            <View style={styles.row}>
              <Pressable
                onPress={() => open(item.id)}
                accessibilityRole="button"
                accessibilityLabel={t('mobile.vendor_menu.edit_a11y', { name: item.name })}
                style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
              >
                <RestaurantPhoto uri={item.image_url} name={item.name} style={item.is_available ? styles.thumb : styles.thumbOff} initialSize={18} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong" color={item.is_available ? 'ink' : 'inkMuted'} numberOfLines={1}>{item.name}</Text>
                  <Text variant="meta" color="inkMuted" numberOfLines={1}>
                    {price}{item.is_available ? '' : ` · ${t('mobile.vendor.sold_out')}`}
                  </Text>
                  {missingPrep && <Text variant="caption" color="accent">{t('vd.prep_missing')}</Text>}
                </View>
              </Pressable>
              <Switch
                value={item.is_available}
                onValueChange={v => toggle.mutate({ dishId: item.id, available: v })}
                trackColor={{ true: colors.success, false: colors.surfacePressed }}
                accessibilityLabel={t('mobile.vendor.available_a11y', { name: item.name })}
              />
            </View>
          )
        }}
        renderSectionFooter={({ section }) => (
          <Pressable
            onPress={() => add(section.title === '—' ? undefined : section.title)}
            accessibilityRole="button"
            hitSlop={4}
            style={({ pressed }) => [styles.addInSection, pressed && styles.pressed]}
          >
            <Icon icon={Plus} size={16} color="accent" />
            <Text variant="label" color="accent">{t('mobile.vendor_menu.add_in', { category: section.title })}</Text>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListEmptyComponent={menu.isError && !menu.data ? <LoadError onRetry={() => void menu.refetch()} retrying={menu.isRefetching} /> : !menu.isPending ? (
          <View style={styles.empty}>
            <Text variant="title" align="center">{t('vd.no_dishes_menu')}</Text>
            <Text variant="body" color="inkMuted" align="center">{t('mobile.vendor_menu.empty_body')}</Text>
            <Pressable onPress={() => add()} accessibilityRole="button" style={({ pressed }) => [styles.emptyButton, pressed && styles.pressed]}>
              <Icon icon={Plus} size={18} color="onAccent" />
              <Text variant="button" color="onAccent">{t('vd.add_first_dish')}</Text>
            </Pressable>
          </View>
        ) : undefined}
        stickySectionHeadersEnabled={false}
      />
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10] },
  header: { paddingTop: space[5], paddingBottom: space[2], gap: space[1] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  addButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  banner: { marginTop: space[3], padding: space[3], borderRadius: radii.md, backgroundColor: colors.surface },
  section: { paddingTop: space[5], paddingBottom: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  thumb: { width: 56, height: 56, borderRadius: radii.md },
  thumbOff: { width: 56, height: 56, borderRadius: radii.md, opacity: 0.45 },
  flex: { flex: 1 },
  divider: { height: 1, backgroundColor: colors.line },
  addInSection: { flexDirection: 'row', alignItems: 'center', gap: space[1], paddingVertical: space[3] },
  empty: { alignItems: 'center', gap: space[3], paddingTop: space[8] },
  emptyButton: {
    flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[2],
    paddingHorizontal: space[5], minHeight: 48, borderRadius: radii.pill, backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.7 },
}))

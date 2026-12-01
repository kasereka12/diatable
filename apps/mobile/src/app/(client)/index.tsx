import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { useTranslation } from 'react-i18next'
import type { RestaurantWithPlan } from '@diatable/core'
import { EmptyState, ErrorState, FeaturedSkeleton, ListCardSkeleton, LoadMoreError, StaleBanner } from '@/features/home/FeedStates'
import { CuisineChips, TypeSegment } from '@/features/home/Filters'
import { HomeHeader } from '@/features/home/HomeHeader'
import { FEATURED_CARD_WIDTH, RestaurantCard } from '@/features/home/RestaurantCard'
import { useRestaurantFeed, type TypeFilter } from '@/features/home/useRestaurantFeed'
import { useOnline } from '@/lib/useOnline'
import { colors, layout, space } from '@/theme'
import { Rule } from '@/ui/Screen'
import { useDelayedFlag } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'

const SEARCH_DEBOUNCE_MS = 300

/**
 * Home (docs/mobile-design-direction.md §5). The only screen with data at
 * this step: public restaurant listings through core's
 * fetchRestaurantListings, no account needed.
 */
export default function HomeScreen() {
  const { t } = useTranslation()
  const online = useOnline()

  const [type, setType] = useState<TypeFilter>('all')
  const [cuisine, setCuisine] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  // Search is sent to the server 300 ms after the last keystroke.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [searchInput])

  const feed = useRestaurantFeed({ type, cuisine, search })
  const showSkeleton = useDelayedFlag(feed.isPending)

  // Wood header under the status bar: light status text while Home is focused.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light')
      return () => setStatusBarStyle('dark')
    }, []),
  )

  const clearFilters = () => {
    setCuisine(null)
    setSearchInput('')
    setSearch('')
  }

  const header = (
    <View style={styles.header}>
      <HomeHeader search={searchInput} onSearchChange={setSearchInput} />
      <View style={styles.filters}>
        <TypeSegment value={type} onChange={v => { setType(v); setCuisine(null) }} />
        <CuisineChips options={feed.cuisines} value={cuisine} onChange={setCuisine} />
      </View>

      {feed.isStale && <StaleBanner />}

      {showSkeleton && !feed.isFiltered && (
        <View style={styles.section}>
          <SectionTitle title={t('mobile.home.featured')} />
          <FeaturedSkeleton />
        </View>
      )}

      {feed.featured.length > 0 && (
        <View style={styles.section}>
          <SectionTitle title={t('mobile.home.featured')} />
          <FlatList
            horizontal
            data={feed.featured}
            keyExtractor={r => r.id}
            renderItem={({ item }) => <RestaurantCard restaurant={item} variant="featured" />}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rail}
            snapToInterval={FEATURED_CARD_WIDTH + space[4]}
            decelerationRate="fast"
          />
        </View>
      )}

      {!feed.isError && (feed.items.length > 0 || showSkeleton) && (
        <SectionTitle title={t('mobile.home.all_tables')} />
      )}
    </View>
  )

  return (
    <View style={styles.screen}>
      <FlatList<RestaurantWithPlan>
        data={feed.items}
        keyExtractor={r => r.id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <RestaurantCard restaurant={item} />
          </View>
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListEmptyComponent={
          feed.isPending ? (
            showSkeleton ? (
              <View>
                <ListCardSkeleton />
                <Separator />
                <ListCardSkeleton />
              </View>
            ) : undefined
          ) : feed.isError ? (
            <ErrorState online={online} onRetry={() => void feed.refetch()} retrying={feed.isRefetching} />
          ) : (
            <EmptyState filtered={feed.isFiltered} onClear={clearFilters} />
          )
        }
        ListFooterComponent={
          feed.isFetchingNextPage ? (
            <ActivityIndicator color={colors.terracotta} style={styles.footerSpinner} />
          ) : feed.nextPageError ? (
            <LoadMoreError onRetry={feed.fetchNextPage} />
          ) : undefined
        }
        onEndReached={feed.fetchNextPage}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching}
            onRefresh={() => void feed.refetch()}
            tintColor={colors.onDark}
            colors={[colors.terracotta]}
            progressBackgroundColor={colors.paperRaised}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
      />
    </View>
  )
}

function SectionTitle({ title }: { title: string }) {
  return (
    <Text variant="title" accessibilityRole="header" style={styles.sectionTitle}>
      {title}
    </Text>
  )
}

/** Hairline between tables, like the lines of a menu (§3.3: 24 pt, rule at half opacity). */
function Separator() {
  return (
    <View style={styles.separator}>
      <View style={styles.separatorLine}><Rule /></View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingBottom: space[10] },
  header: { gap: space[6], paddingBottom: space[4] },
  filters: { gap: space[4] },
  section: { gap: space[4] },
  sectionTitle: { paddingHorizontal: layout.gutter },
  rail: { paddingHorizontal: layout.gutter, gap: space[4] },
  item: { paddingHorizontal: layout.gutter },
  separator: { paddingVertical: space[3], paddingHorizontal: layout.gutter },
  separatorLine: { opacity: 0.5 },
  footerSpinner: { paddingVertical: space[6] },
})

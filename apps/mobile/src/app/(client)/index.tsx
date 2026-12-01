import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { RestaurantWithPlan } from '@diatable/core'
import { CartBar } from '@/cart/CartBar'
import { CuisineBubbles, type BubbleSelection } from '@/features/home/CuisineBubbles'
import { EmptyState, ErrorState, ListCardSkeleton, LoadMoreError, StaleBanner, TopSkeleton } from '@/features/home/FeedStates'
import { HomeTop } from '@/features/home/HomeTop'
import { useRestaurantFeed } from '@/features/home/useRestaurantFeed'
import { POPULAR_CARD_WIDTH, RestaurantCard } from '@/features/restaurants/RestaurantCard'
import { useOnline } from '@/lib/useOnline'
import { colors, layout, space } from '@/theme'
import { useDelayedFlag } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'

const SEARCH_DEBOUNCE_MS = 300

/**
 * Home (Net direction). Public restaurant listings through core's
 * fetchRestaurantListings, no account needed. Every card opens its table.
 */
export default function HomeScreen() {
  const { t } = useTranslation()
  const online = useOnline()

  const [selection, setSelection] = useState<BubbleSelection>({ type: 'all', cuisine: null })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  // Search is sent to the server 300 ms after the last keystroke.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [searchInput])

  const feed = useRestaurantFeed({ type: selection.type, cuisine: selection.cuisine, search })
  const showSkeleton = useDelayedFlag(feed.isPending)
  const showTop = !search.trim()

  const clearFilters = () => {
    setSelection({ type: 'all', cuisine: null })
    setSearchInput('')
    setSearch('')
  }

  const header = (
    <View style={styles.header}>
      <HomeTop search={searchInput} onSearchChange={setSearchInput} />
      {feed.isStale && <StaleBanner />}

      {showTop && showSkeleton && feed.cuisines.length === 0 ? (
        <TopSkeleton />
      ) : showTop ? (
        <>
          <CuisineBubbles options={feed.cuisines} value={selection} onChange={setSelection} />
          {feed.featured.length > 0 && (
            <View style={styles.section}>
              <SectionTitle title={t('mobile.home.popular')} />
              <FlatList
                horizontal
                data={feed.featured}
                keyExtractor={r => r.id}
                renderItem={({ item }) => <RestaurantCard restaurant={item} variant="popular" />}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rail}
                snapToInterval={POPULAR_CARD_WIDTH + space[3]}
                decelerationRate="fast"
              />
            </View>
          )}
        </>
      ) : null}

      {!feed.isError && (feed.items.length > 0 || showSkeleton) && <SectionTitle title={t('mobile.home.all_tables')} />}
    </View>
  )

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList<RestaurantWithPlan>
        data={feed.items}
        keyExtractor={r => r.id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <RestaurantCard restaurant={item} />
          </View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          feed.isPending ? (
            showSkeleton ? (
              <View>
                <ListCardSkeleton />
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
            <ActivityIndicator color={colors.accent} style={styles.footerSpinner} />
          ) : feed.nextPageError ? (
            <LoadMoreError onRetry={feed.fetchNextPage} />
          ) : undefined
        }
        onEndReached={feed.fetchNextPage}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl refreshing={feed.isRefetching} onRefresh={() => void feed.refetch()} tintColor={colors.accent} colors={[colors.accent]} />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
      />
      <CartBar bottom={space[3]} />
    </SafeAreaView>
  )
}

function SectionTitle({ title }: { title: string }) {
  return (
    <Text variant="title" accessibilityRole="header" style={styles.sectionTitle}>
      {title}
    </Text>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Room at the bottom so the floating cart never hides the last card.
  content: { paddingTop: space[3], paddingBottom: 96 },
  header: { gap: space[5], paddingBottom: space[3] },
  section: { gap: space[3] },
  sectionTitle: { paddingHorizontal: layout.gutter },
  rail: { paddingHorizontal: layout.gutter, gap: space[3] },
  item: { paddingHorizontal: layout.gutter, marginBottom: space[6] },
  footerSpinner: { paddingVertical: space[6] },
})

import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { getEffectivelyOpen, type RestaurantWithPlan } from '@diatable/core'
import { Text } from '@/ui/Text'
import { CartBar } from '@/cart/CartBar'
import { CuisineBubbles, type BubbleSelection } from '@/features/home/CuisineBubbles'
import { BubblesSkeleton, EmptyState, ErrorState, ListCardSkeleton, LoadMoreError, StaleBanner } from '@/features/home/FeedStates'
import { DEFAULT_LIST_FILTERS, FilterChips, type ListFilters } from '@/features/home/FilterChips'
import { HomeTop } from '@/features/home/HomeTop'
import { LocationCard } from '@/features/home/LocationCard'
import { useRestaurantFeed } from '@/features/home/useRestaurantFeed'
import { RestaurantCard } from '@/features/restaurants/RestaurantCard'
import { useOnline } from '@/lib/useOnline'
import { makeStyles, layout, space, useColors } from '@/theme'
import { useDelayedFlag } from '@/ui/Skeleton'
import { LiveOrderBar } from '@/features/orders/LiveOrderBar'
import { useCart } from '@/cart/CartProvider'
import { TasteOfHome } from '@/features/home/TasteOfHome'
import { ReorderStrip } from '@/features/home/ReorderStrip'
import { usePullRefresh } from '@/lib/usePullRefresh'

const SEARCH_DEBOUNCE_MS = 300

type Row = { kind: 'filters' } | { kind: 'state' } | { kind: 'heading'; open: boolean; count: number } | { kind: 'table'; restaurant: RestaurantWithPlan }

/**
 * Home (Net direction): place + search, then one list of tables under a
 * filter bar that stays pinned to the top while scrolling. Public listings
 * through core's fetchRestaurantListings, no account needed. Every card
 * opens its table.
 */
export default function HomeScreen() {
  const cart = useCart()
  const styles = useStyles()
  const colors = useColors()
  const online = useOnline()

  const { t } = useTranslation()
  // Set by the tab bar's search pill: focuses the search field.
  const { focus } = useLocalSearchParams<{ focus?: string }>()

  const [selection, setSelection] = useState<BubbleSelection>({ type: 'all', cuisine: null })
  const [listFilters, setListFilters] = useState<ListFilters>(DEFAULT_LIST_FILTERS)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  // Search is sent to the server 300 ms after the last keystroke.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [searchInput])

  const feed = useRestaurantFeed({ type: selection.type, cuisine: selection.cuisine, search, ...listFilters })
  const pull = usePullRefresh(feed.refetch)
  const showSkeleton = useDelayedFlag(feed.isPending)

  const clearFilters = () => {
    setSelection({ type: 'all', cuisine: null })
    setListFilters(DEFAULT_LIST_FILTERS)
    setSearchInput('')
    setSearch('')
  }

  // Row 0 is the list header (place + search); row 1, the filter bar, is
  // the sticky one. States (skeleton, empty, error) take the place of the
  // tables so the filter bar stays usable.
  // Open tables first, then the closed ones (each group keeps the feed's order).
  const openTables = feed.items.filter(r => getEffectivelyOpen(r) !== false)
  const closedTables = feed.items.filter(r => getEffectivelyOpen(r) === false)
  const rows: Row[] = [
    { kind: 'filters' },
    ...(feed.items.length > 0
      ? [
          ...(openTables.length ? [{ kind: 'heading' as const, open: true, count: openTables.length }] : []),
          ...openTables.map(r => ({ kind: 'table' as const, restaurant: r })),
          ...(closedTables.length ? [{ kind: 'heading' as const, open: false, count: closedTables.length }] : []),
          ...closedTables.map(r => ({ kind: 'table' as const, restaurant: r })),
        ]
      : [{ kind: 'state' as const }]),
  ]

  const renderRow = ({ item }: { item: Row }) => {
    if (item.kind === 'heading') {
      return (
        <Text variant="title" style={styles.heading}>
          {item.open ? t('mobile.home.open_now', { count: item.count }) : t('mobile.home.closed_now', { count: item.count })}
        </Text>
      )
    }
    if (item.kind === 'filters') {
      return (
        <View style={styles.filterBar}>
          {feed.cuisines.length === 0 && feed.isPending ? (
            showSkeleton ? <BubblesSkeleton /> : <View style={styles.filterPlaceholder} />
          ) : (
            <CuisineBubbles options={feed.cuisines} value={selection} onChange={setSelection} />
          )}
          <FilterChips value={listFilters} onChange={setListFilters} />
        </View>
      )
    }
    if (item.kind === 'state') {
      if (feed.isPending) return showSkeleton ? <View style={styles.list}><ListCardSkeleton /><ListCardSkeleton /></View> : null
      if (feed.isError) return <ErrorState online={online} onRetry={() => void feed.refetch()} retrying={feed.isRefetching} />
      return <EmptyState filtered={feed.isFiltered} onClear={clearFilters} />
    }
    return (
      <View style={styles.item}>
        <RestaurantCard restaurant={item.restaurant} />
      </View>
    )
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList<Row>
        data={rows}
        keyExtractor={row => (row.kind === 'table' ? row.restaurant.id : row.kind === 'heading' ? `heading-${row.open}` : row.kind)}
        renderItem={renderRow}
        stickyHeaderIndices={[1]}
        ListHeaderComponent={
          <View style={styles.header}>
            <HomeTop search={searchInput} onSearchChange={setSearchInput} focusKey={focus} />
            <LocationCard />
            {!searchInput.trim() && <ReorderStrip />}
            {!searchInput.trim() && <TasteOfHome />}
            {feed.isStale && <StaleBanner />}
          </View>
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
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
      />
      <LiveOrderBar bottom={cart.totals.itemCount > 0 ? space[3] + 68 : space[3]} />
      <CartBar bottom={space[3]} />
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  heading: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[1] },
  screen: { flex: 1, backgroundColor: colors.background },
  // Room at the bottom so the floating cart never hides the last card.
  content: { paddingTop: space[3], paddingBottom: 96 },
  header: { gap: space[3], paddingBottom: space[2] },
  // Pinned bar: white, hairline underneath so the list slides under it cleanly.
  filterBar: {
    backgroundColor: colors.background,
    paddingVertical: space[3],
    gap: space[3],
    marginBottom: space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  filterPlaceholder: { height: 90 },
  list: { paddingTop: space[1] },
  item: { paddingHorizontal: layout.gutter, marginBottom: space[6] },
  footerSpinner: { paddingVertical: space[6] },
}))
